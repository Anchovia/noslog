import { randomBytes } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    env: {} as Record<string, string | undefined>,
    row: null as null | Record<string, unknown>,
    update: vi.fn(),
    upsert: vi.fn(),
    log: vi.fn(),
}));

vi.mock("@/lib/env/server", () => ({
    get serverEnv() {
        return mocks.env;
    },
}));
vi.mock("@/lib/observability/server", () => ({ logServerError: mocks.log }));
vi.mock("@/lib/db", () => {
    const client = {
        socialXToken: {
            findUnique: vi.fn(async () => mocks.row),
            update: mocks.update,
            upsert: mocks.upsert,
        },
        $queryRaw: vi.fn(async () => []),
        $transaction: (run: (tx: unknown) => unknown) => run(client),
    };
    return { default: client };
});

import {
    decryptSocialToken,
    encryptSocialToken,
} from "@/features/social/server/social-token-crypto";
import {
    completeXConnect,
    createXAuthorization,
    getXAccess,
} from "@/features/social/server/x-token-store";

mocks.env = {
    X_CLIENT_ID: "client-id",
    X_CLIENT_SECRET: "client-secret",
    X_TOKEN_KEY: randomBytes(32).toString("base64"),
};
const aad = (column: string) => `social_x|${column}`;
const stored = (expiresInMs: number) => ({
    id: 1,
    xUserId: "77",
    accessToken: encryptSocialToken("old-access", aad("access")),
    refreshToken: encryptSocialToken("old-refresh", aad("refresh")),
    expiresAt: new Date(Date.now() + expiresInMs),
    scope: "tweet.write",
});

afterEach(() => vi.unstubAllGlobals());

describe("X 토큰 보관", () => {
    it("암호문은 칸(AAD)이 다르면 풀리지 않고 평문이 보이지 않는다", () => {
        const cipher = encryptSocialToken("secret-token", aad("access"));
        expect(cipher).not.toContain("secret-token");
        expect(decryptSocialToken(cipher, aad("access"))).toBe("secret-token");
        expect(() => decryptSocialToken(cipher, aad("refresh"))).toThrow();
    });

    it("연결 주소는 PKCE S256 · state · 필요한 스코프를 담는다", () => {
        const { url, state, verifier } = createXAuthorization(
            "https://noslog.app/admin/social/x/callback"
        );
        const params = new URL(url).searchParams;
        expect(new URL(url).origin + new URL(url).pathname).toBe(
            "https://x.com/i/oauth2/authorize"
        );
        expect(params.get("code_challenge_method")).toBe("S256");
        expect(params.get("state")).toBe(state);
        expect(params.get("scope")).toBe(
            "tweet.read tweet.write users.read media.write offline.access"
        );
        expect(verifier.length).toBeGreaterThan(43);
    });

    it("만료가 멀면 갱신하지 않고 그대로 쓴다", async () => {
        mocks.row = stored(60 * 60 * 1000);
        const fetch = vi.fn();
        vi.stubGlobal("fetch", fetch);
        expect(await getXAccess()).toEqual({
            ok: true,
            accessToken: "old-access",
            xUserId: "77",
        });
        expect(fetch).not.toHaveBeenCalled();
    });

    it("만료 5분 안이면 refresh 하고 새 토큰 한 벌을 암호화해 통째로 저장한다", async () => {
        mocks.row = stored(2 * 60 * 1000);
        const fetch = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    access_token: "new-access",
                    refresh_token: "new-refresh",
                    expires_in: 7200,
                }),
                { status: 200 }
            )
        );
        vi.stubGlobal("fetch", fetch);
        expect(await getXAccess()).toEqual({
            ok: true,
            accessToken: "new-access",
            xUserId: "77",
        });
        const body = new URLSearchParams(fetch.mock.calls[0]![1].body);
        expect(body.get("grant_type")).toBe("refresh_token");
        expect(body.get("refresh_token")).toBe("old-refresh");
        const saved = mocks.update.mock.calls[0]![0].data;
        expect(decryptSocialToken(saved.accessToken, aad("access"))).toBe(
            "new-access"
        );
        expect(decryptSocialToken(saved.refreshToken, aad("refresh"))).toBe(
            "new-refresh"
        );
        expect(saved.expiresAt.getTime()).toBeGreaterThan(
            Date.now() + 7000 * 1000
        );
    });

    it("refresh 가 거절되면 저장을 바꾸지 않고 연결 다시 하기를 알린다", async () => {
        mocks.row = stored(1000);
        mocks.update.mockClear();
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(new Response("{}", { status: 400 }))
        );
        expect(await getXAccess()).toEqual({
            ok: false,
            error: "x_refresh_failed",
        });
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it("갱신 응답은 받았는데 저장이 실패하면 원인을 남기고 다시 연결하라고 알린다", async () => {
        mocks.row = stored(1000);
        mocks.log.mockClear();
        mocks.update.mockRejectedValueOnce(new Error("rollback"));
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(
                new Response(
                    JSON.stringify({
                        access_token: "a",
                        refresh_token: "r",
                    }),
                    { status: 200 }
                )
            )
        );
        expect(await getXAccess()).toEqual({
            ok: false,
            error: "x_refresh_failed",
        });
        expect(mocks.log).toHaveBeenCalledWith(expect.any(Error), {
            event: "social.x.refresh.save_failed",
        });
    });

    it("연결하지 않았거나 앱 값이 없으면 쓸 수 없다고 알린다", async () => {
        mocks.row = null;
        expect(await getXAccess()).toEqual({
            ok: false,
            error: "x_not_connected",
        });
        const env = mocks.env;
        mocks.env = {};
        expect(await getXAccess()).toEqual({
            ok: false,
            error: "x_not_configured",
        });
        mocks.env = env;
    });

    it("code 를 교환해 계정 id 를 확인하고 암호화해 저장한다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        access_token: "a1",
                        refresh_token: "r1",
                        expires_in: 7200,
                        scope: "tweet.write offline.access",
                    }),
                    { status: 200 }
                )
            )
            .mockResolvedValueOnce(
                new Response(JSON.stringify({ data: { id: "4242" } }), {
                    status: 200,
                })
            );
        vi.stubGlobal("fetch", fetch);
        expect(
            await completeXConnect({
                code: "c",
                verifier: "v",
                redirectUri: "https://noslog.app/admin/social/x/callback",
            })
        ).toEqual({ ok: true });
        const saved = mocks.upsert.mock.calls[0]![0].create;
        expect(saved.xUserId).toBe("4242");
        expect(decryptSocialToken(saved.refreshToken, aad("refresh"))).toBe(
            "r1"
        );
        const body = new URLSearchParams(fetch.mock.calls[0]![1].body);
        expect(body.get("code_verifier")).toBe("v");
    });
});
