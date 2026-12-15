import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    bindMockDiscordSuccess,
    request,
    resetDiscordMocks,
} from "./helpers/discord-oauth";

const mocks = await vi.hoisted(async () => {
    const { createDiscordMocks } = await import("./helpers/discord-oauth");
    return createDiscordMocks();
});

vi.mock("@/lib/session", () => ({ default: mocks.getSession }));

vi.mock("@/lib/env/server", () => ({
    serverEnv: {
        get DISCORD_CLIENT_ID() {
            return process.env.DISCORD_CLIENT_ID;
        },
        get DISCORD_CLIENT_SECRET() {
            return process.env.DISCORD_CLIENT_SECRET;
        },
        get DISCORD_REDIRECT_URI() {
            return process.env.DISCORD_REDIRECT_URI;
        },
        get COOKIE_PASSWORD() {
            return process.env.COOKIE_PASSWORD;
        },
        BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_store_secret",
    },
}));

vi.mock("@vercel/blob", () => ({
    put: mocks.blobPut,
    del: mocks.blobDel,
    get: vi.fn(),
    head: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
    default: {
        user: {
            findUnique: mocks.userFindUnique,
            update: mocks.userUpdate,
            create: mocks.userCreate,
        },
    },
}));

vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }));

import { GET as completeDiscordOAuth } from "@/app/(auth)/discord/complete/route";
import { GET as startDiscordOAuth } from "@/app/(auth)/discord/start/route";

const mockDiscordSuccess = bindMockDiscordSuccess(mocks);

describe("Discord OAuth", () => {
    beforeEach(() => {
        resetDiscordMocks(mocks);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it("2단계 인증이 꺼진 관리자는 로그인만 되고 연결 설정에서 안내를 본다", async () => {
        const log = vi.spyOn(console, "warn").mockImplementation(() => {});
        mocks.session.discordOAuthState = "state";
        mockDiscordSuccess({ mfa: false });
        mocks.userFindUnique.mockResolvedValueOnce({
            id: 3,
            avatar: null,
            role: "admin",
            sessionVersion: 2,
            profileCompletedAt: new Date("2026-07-19"),
        });
        mocks.userUpdate.mockResolvedValueOnce({
            id: 3,
            role: "admin",
            sessionVersion: 2,
        });
        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        const target = new URL(response.headers.get("location")!);
        expect(mocks.session.id).toBe(3);
        expect(mocks.session.sessionVersion).toBe(2);
        expect(mocks.session.discordMfaEnabled).toBe(false);
        expect(target.pathname).toBe("/profile/settings");
        expect(target.searchParams.get("discordError")).toBe(
            "admin_mfa_required"
        );
        expect(log.mock.calls.map(([line]) => JSON.parse(line).event)).toEqual([
            "auth.discord.succeeded",
            "auth.discord.admin-mfa-denied",
        ]);
        log.mockRestore();
    });

    function startAdminReauth() {
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthMode = "admin";
        mocks.session.discordOAuthUserId = 1;
        mocks.userFindUnique.mockResolvedValueOnce({
            id: 1,
            discordId: "discord-1",
            avatar: null,
            role: "admin",
            sessionVersion: 0,
        });
    }

    it("관리자 재확인은 2단계 인증이 켜진 같은 Discord 만 통과한다", async () => {
        startAdminReauth();
        mockDiscordSuccess({ mfa: true });
        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        expect(mocks.session.adminVerification).toEqual({
            userId: 1,
            discordId: "discord-1",
            verifiedAt: expect.any(Number),
        });
        expect(mocks.session.deletionVerification).toBeUndefined();
        expect(new URL(response.headers.get("location")!).pathname).toBe(
            "/admin/users"
        );
    });

    it("관리자 재확인에서 2단계 인증이 꺼져 있으면 통과시키지 않는다", async () => {
        startAdminReauth();
        mockDiscordSuccess({ mfa: false });
        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        const target = new URL(response.headers.get("location")!);
        expect(mocks.session.adminVerification).toBeUndefined();
        expect(mocks.session.discordMfaEnabled).toBe(false);
        expect(target.pathname).toBe("/profile/settings");
        expect(target.searchParams.get("discordError")).toBe(
            "admin_mfa_required"
        );
    });

    it("관리자 재확인에서 다른 Discord 계정이면 통과시키지 않는다", async () => {
        startAdminReauth();
        mockDiscordSuccess({ id: "other", mfa: true });
        await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        expect(mocks.session.adminVerification).toBeUndefined();
    });

    it("관리자 계정은 연결된 Discord 계정을 바꾸지 못한다", async () => {
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthMode = "change";
        mocks.session.discordOAuthUserId = 1;
        mockDiscordSuccess({ id: "attacker", mfa: true });
        mocks.userFindUnique
            .mockResolvedValueOnce({
                id: 1,
                discordId: "discord-1",
                avatar: null,
                role: "admin",
                sessionVersion: 0,
            })
            .mockResolvedValueOnce(null);
        await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });

    it("로그인 계정 변경은 지금 연결된 Discord 로 재확인한 뒤에만 된다", async () => {
        const user = {
            id: 1,
            discordId: "discord-1",
            avatar: null,
            role: "user",
            sessionVersion: 0,
        };
        const complete = async (discordId: string) => {
            mocks.session.id = 1;
            mocks.session.discordOAuthState = "state";
            mocks.session.discordOAuthReturnTo = "/profile/settings";
            mocks.session.discordOAuthMode = "change";
            mocks.session.discordOAuthUserId = 1;
            mockDiscordSuccess({ id: discordId });
            mocks.userFindUnique
                .mockResolvedValueOnce(user)
                .mockResolvedValueOnce(
                    discordId === user.discordId ? user : null
                );
            const response = await completeDiscordOAuth(
                request("/discord/complete?code=code&state=state")
            );
            return new URL(response.headers.get("location")!).searchParams;
        };

        // 훔친 쿠키만으로는 다른 계정을 연결하지 못합니다.
        expect((await complete("other")).get("discordError")).toBe(
            "change_verification_required"
        );
        expect(mocks.userUpdate).not.toHaveBeenCalled();

        expect((await complete("discord-1")).get("discordResult")).toBe(
            "change_verified"
        );
        expect(mocks.session.discordChangeVerification).toMatchObject({
            userId: 1,
            discordId: "discord-1",
        });

        // 변경을 다시 시작해도 재확인은 남고 다른 인증을 시작하면 지워집니다.
        mocks.session.profileCompleted = true;
        await startDiscordOAuth(request("/discord/start?mode=change"));
        expect(mocks.session.discordChangeVerification).toBeDefined();

        expect((await complete("other")).get("discordResult")).toBe("change");
        expect(mocks.userUpdate).toHaveBeenLastCalledWith(
            expect.objectContaining({
                where: { id: 1 },
                data: expect.objectContaining({ discordId: "other" }),
            })
        );
        expect(mocks.session.discordChangeVerification).toBeUndefined();

        mocks.session.discordChangeVerification = {
            userId: 1,
            discordId: "discord-1",
            verifiedAt: Date.now(),
        };
        await startDiscordOAuth(request("/discord/start?mode=refresh"));
        expect(mocks.session.discordChangeVerification).toBeUndefined();
    });

    it("연결을 거절한 다른 Discord 계정의 2단계 값은 세션에 남기지 않는다", async () => {
        const user = {
            id: 1,
            discordId: "discord-1",
            avatar: null,
            role: "user",
            sessionVersion: 0,
        };
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthReturnTo = "/profile/settings";
        mockDiscordSuccess({ id: "other", mfa: true });
        mocks.userFindUnique
            .mockResolvedValueOnce(user)
            .mockResolvedValueOnce(null);

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(
            new URL(response.headers.get("location")!).searchParams.get(
                "discordError"
            )
        ).toBe("change_verification_required");
        expect(mocks.session.discordMfaEnabled).toBeUndefined();
    });
});
