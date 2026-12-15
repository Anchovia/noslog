import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    bindMockDiscordSuccess,
    jsonResponse,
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

    it("탈퇴 재인증은 같은 로그인 사용자와 Discord 신원만 허용한다", async () => {
        mocks.session.id = 7;
        mocks.session.profileCompleted = true;
        await startDiscordOAuth(
            request(
                "/discord/start?mode=delete&returnTo=%2Fko%2Fsettings%3Fcategory%3Daccount"
            )
        );
        const state = mocks.session.discordOAuthState;
        expect(mocks.session.discordOAuthUserId).toBe(7);
        mocks.userFindUnique.mockResolvedValue({
            id: 7,
            discordId: "discord-1",
            avatar: null,
            sessionVersion: 0,
        });
        mockDiscordSuccess();
        const response = await completeDiscordOAuth(
            request(`/discord/complete?code=code&state=${state}`)
        );
        expect(mocks.session.deletionVerification).toEqual({
            userId: 7,
            discordId: "discord-1",
            verifiedAt: expect.any(Number),
        });
        expect(
            new URL(response.headers.get("location")!).searchParams.get(
                "discordResult"
            )
        ).toBe("delete");
        expect(mocks.userUpdate).not.toHaveBeenCalled();
        expect(mocks.userCreate).not.toHaveBeenCalled();
    });

    it.each(["identity", "session", "state"])(
        "탈퇴 재인증 %s 불일치는 인증 권한을 부여하지 않는다",
        async (mismatch) => {
            mocks.session.id = 7;
            mocks.session.profileCompleted = true;
            await startDiscordOAuth(
                request(
                    "/discord/start?mode=delete&returnTo=%2Fko%2Fsettings%3Fcategory%3Daccount"
                )
            );
            const state = mocks.session.discordOAuthState;
            mocks.userFindUnique.mockResolvedValue({
                id: mismatch === "session" ? 8 : 7,
                discordId: "discord-1",
                avatar: null,
                sessionVersion: 0,
            });
            mockDiscordSuccess({
                id: mismatch === "identity" ? "other" : "discord-1",
            });
            await completeDiscordOAuth(
                request(
                    `/discord/complete?code=code&state=${mismatch === "state" ? "bad" : state}`
                )
            );
            expect(mocks.session.deletionVerification).toBeUndefined();
            expect(mocks.userUpdate).not.toHaveBeenCalled();
        }
    );

    it.each(["cross-site", "same-site"])(
        "%s 요청으로는 인증을 시작하지 않는다",
        async (fetchSite) => {
            const response = await startDiscordOAuth(
                new NextRequest("http://localhost:3000/discord/start", {
                    headers: { "sec-fetch-site": fetchSite },
                })
            );
            expect(new URL(response.headers.get("location")!).origin).toBe(
                "http://localhost:3000"
            );
            expect(mocks.session.discordOAuthState).toBeUndefined();
        }
    );

    it("로그인 시작 시 안전한 복귀 주소와 state를 세션에 저장한다", async () => {
        const response = await startDiscordOAuth(
            request("/discord/start?returnTo=%2Fprofile%2F1")
        );
        const location = new URL(response.headers.get("location")!);

        expect(location.origin).toBe("https://discord.com");
        expect(location.pathname).toBe("/oauth2/authorize");
        expect(location.searchParams.get("state")).toBe(
            mocks.session.discordOAuthState
        );
        expect(mocks.session.discordOAuthState).toHaveLength(64);
        expect(mocks.session.discordOAuthReturnTo).toBe("/profile/1");
        expect(mocks.session.save).toHaveBeenCalledOnce();
    });

    it("외부 복귀 주소는 루트 경로로 대체한다", async () => {
        await startDiscordOAuth(
            request("/discord/start?returnTo=%2F%2Fevil.example")
        );

        expect(mocks.session.discordOAuthReturnTo).toBe("/");
    });

    it("OAuth 설정이 없으면 로그인 화면에 오류를 전달한다", async () => {
        vi.stubEnv("DISCORD_CLIENT_ID", "");

        const response = await startDiscordOAuth(request("/discord/start"));
        const location = new URL(response.headers.get("location")!);

        expect(location.pathname).toBe("/en/login");
        expect(location.searchParams.get("error")).toBe("oauth_config");
        expect(mocks.session.save).not.toHaveBeenCalled();
    });

    it("state가 다르면 Discord API를 호출하지 않고 거부한다", async () => {
        mocks.session.discordOAuthState = "expected-state";

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=wrong-state")
        );
        const location = new URL(response.headers.get("location")!);

        expect(location.pathname).toBe("/login");
        expect(location.searchParams.get("error")).toBe("invalid_state");
        expect(mocks.fetch).not.toHaveBeenCalled();
        // 다른 사이트가 틀린 state로 이 주소를 열어도 진행 중인 인증은 남습니다.
        expect(mocks.session.discordOAuthState).toBe("expected-state");
        expect(mocks.session.save).not.toHaveBeenCalled();
    });

    it("유효한 state의 사용자 취소는 만료와 구분하고 복귀 주소를 유지한다", async () => {
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthReturnTo = "/ja/bookmarklet";
        mocks.session.locale = "ja";
        const response = await completeDiscordOAuth(
            request("/discord/complete?error=access_denied&state=state")
        );
        const url = new URL(response.headers.get("location")!);
        expect(url.pathname).toBe("/ja/login");
        expect(url.searchParams.get("error")).toBe("cancelled");
        expect(url.searchParams.get("returnTo")).toBe("/ja/bookmarklet");
        expect(mocks.fetch).not.toHaveBeenCalled();
        expect(mocks.session.discordOAuthState).toBeUndefined();
    });

    it("신규 계정의 원래 목적지를 온보딩까지 보존한다", async () => {
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthReturnTo = "/en/bookmarklet";
        mocks.session.locale = "en";
        mockDiscordSuccess({ id: "new-discord" });
        mocks.userFindUnique.mockResolvedValueOnce(null);
        mocks.userCreate.mockResolvedValueOnce({ id: 7 });
        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        expect(mocks.session.onboardingReturnTo).toBe("/en/bookmarklet");
        expect(new URL(response.headers.get("location")!).pathname).toBe(
            "/en/onboarding"
        );
    });

    it("Discord 토큰 교환 실패를 로그인 오류로 변환한다", async () => {
        mocks.session.discordOAuthState = "state";
        mocks.fetch.mockResolvedValueOnce(jsonResponse({}, 401));

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        const location = new URL(response.headers.get("location")!);

        expect(location.pathname).toBe("/login");
        expect(location.searchParams.get("error")).toBe("token_exchange");
    });

    it("다른 사용자에게 연결된 Discord 계정은 재연결하지 않는다", async () => {
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mockDiscordSuccess();
        mocks.userFindUnique
            .mockResolvedValueOnce({ id: 1, avatar: null, sessionVersion: 0 })
            .mockResolvedValueOnce({
                id: 2,
                avatar: null,
                profileCompletedAt: new Date(),
            });

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        const location = new URL(response.headers.get("location")!);

        expect(location.pathname).toBe("/profile/settings");
        expect(location.searchParams.get("discordError")).toBe(
            "already_linked"
        );
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });

    it("Discord 재연결 시 사용자가 올린 Blob 아바타를 유지한다", async () => {
        const customAvatar =
            "https://store.public.blob.vercel-storage.com/avatar.png";
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthReturnTo = "/profile/settings";
        mockDiscordSuccess();
        mocks.userFindUnique
            .mockResolvedValueOnce({
                id: 1,
                avatar: customAvatar,
                sessionVersion: 0,
            })
            .mockResolvedValueOnce(null);

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(mocks.userUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 1 },
                data: expect.objectContaining({ avatar: customAvatar }),
            })
        );
        expect(new URL(response.headers.get("location")!).pathname).toBe(
            "/profile/settings"
        );
    });

    it("사용자가 제거한 사진을 Discord 로그인으로 되살리지 않는다", async () => {
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthReturnTo = "/profile/settings";
        mockDiscordSuccess();
        mocks.userFindUnique
            .mockResolvedValueOnce({
                id: 1,
                avatar: null,
                avatarUserManaged: true,
                sessionVersion: 0,
            })
            .mockResolvedValueOnce(null);
        await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        expect(mocks.userUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 1 },
                data: expect.objectContaining({ avatar: null }),
            })
        );
    });

    it("정보 새로고침은 현재 연결된 Discord 표시 정보만 갱신한다", async () => {
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthMode = "refresh";
        mocks.session.discordOAuthUserId = 1;
        mocks.session.discordOAuthReturnTo =
            "/ko/settings?category=connections";
        mockDiscordSuccess({ id: "same-discord" });
        mocks.userFindUnique
            .mockResolvedValueOnce({
                id: 1,
                discordId: "same-discord",
                avatar: null,
                sessionVersion: 0,
            })
            .mockResolvedValueOnce({ id: 1 });
        await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        expect(mocks.userUpdate.mock.calls[0][0].data).toEqual({
            discordName: expect.any(String),
            discordUsername: expect.any(String),
        });
        expect(mocks.session.discordOAuthMode).toBeUndefined();
        expect(mocks.session.discordOAuthUserId).toBeUndefined();
    });

    it("정보 새로고침 도중 다른 Discord 계정으로 인증하면 연결을 바꾸지 않는다", async () => {
        mocks.session.id = 1;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthMode = "refresh";
        mocks.session.discordOAuthUserId = 1;
        mocks.session.discordOAuthReturnTo =
            "/ja/settings?category=connections";
        mockDiscordSuccess({ id: "another-discord" });
        mocks.userFindUnique.mockResolvedValueOnce({
            id: 1,
            discordId: "original-discord",
            avatar: null,
            sessionVersion: 0,
        });
        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        const target = new URL(response.headers.get("location")!);
        expect(target.pathname).toBe("/ja/settings");
        expect(target.searchParams.get("category")).toBe("connections");
        expect(target.searchParams.get("discordError")).toBe(
            "identity_mismatch"
        );
        expect(mocks.userUpdate).not.toHaveBeenCalled();
        expect(mocks.userCreate).not.toHaveBeenCalled();
    });

    it("OAuth 시작 후 NosLog 세션이 달라지면 민감한 계정 변경을 거부한다", async () => {
        mocks.session.id = 2;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthMode = "change";
        mocks.session.discordOAuthUserId = 1;
        mocks.session.discordOAuthReturnTo =
            "/en/settings?category=connections";
        mocks.userFindUnique.mockResolvedValueOnce({
            id: 2,
            avatar: null,
            sessionVersion: 0,
        });
        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );
        expect(
            new URL(response.headers.get("location")!).searchParams.get(
                "discordError"
            )
        ).toBe("session_expired");
        expect(mocks.fetch).not.toHaveBeenCalled();
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });

    it("게스트의 계정 변경 OAuth 요청은 로그인으로 돌려보낸다", async () => {
        const response = await startDiscordOAuth(
            request(
                "/discord/start?mode=change&returnTo=%2Fko%2Fsettings%3Fcategory%3Dconnections"
            )
        );
        expect(new URL(response.headers.get("location")!).pathname).toBe(
            "/ko/login"
        );
        expect(mocks.session.discordOAuthMode).toBeUndefined();
    });

    it("처음 로그인한 Discord 사용자는 새 계정과 세션을 만든다", async () => {
        mocks.session.discordOAuthState = "state";
        mockDiscordSuccess({ id: "new-discord" });
        mocks.userFindUnique.mockResolvedValueOnce(null);
        mocks.userCreate.mockResolvedValueOnce({ id: 7 });

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(mocks.userCreate).toHaveBeenCalledWith({
            data: expect.objectContaining({
                discordId: "new-discord",
                discordName: "Discord User",
                discordUsername: "discord-user",
            }),
            select: {
                id: true,
                locale: true,
                role: true,
                sessionVersion: true,
            },
        });
        expect(mocks.session.id).toBe(7);
        expect(mocks.session.profileCompleted).toBe(false);
        expect(mocks.session.save).toHaveBeenCalledTimes(2);
        expect(new URL(response.headers.get("location")!).pathname).toBe(
            "/onboarding"
        );
    });

    it("로그인하면 로그인한 때를 세션에 넣는다", async () => {
        mocks.session.discordOAuthState = "state";
        mockDiscordSuccess();
        mocks.userFindUnique.mockResolvedValueOnce({
            id: 3,
            avatar: null,
            profileCompletedAt: new Date("2026-07-19"),
        });
        mocks.userUpdate.mockResolvedValueOnce({ id: 3 });
        const before = Date.now();

        await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(mocks.session.id).toBe(3);
        expect(mocks.session.authenticatedAt).toBeGreaterThanOrEqual(before);
    });

    it("정보 새로고침은 로그인한 때를 바꾸지 않는다", async () => {
        mocks.session.id = 1;
        mocks.session.authenticatedAt = 1000;
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthMode = "refresh";
        mocks.session.discordOAuthUserId = 1;
        mocks.session.discordOAuthReturnTo =
            "/ko/settings?category=connections";
        mockDiscordSuccess({ id: "same-discord" });
        mocks.userFindUnique
            .mockResolvedValueOnce({
                id: 1,
                discordId: "same-discord",
                avatar: null,
                sessionVersion: 0,
            })
            .mockResolvedValueOnce({ id: 1 });

        await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(mocks.session.authenticatedAt).toBe(1000);
    });

    it("현재 DB에 없는 오래된 세션은 새 로그인으로 교체한다", async () => {
        mocks.session.id = 99;
        mocks.session.profileCompleted = true;
        mocks.session.locale = "ja";
        mocks.session.discordOAuthState = "state";
        mockDiscordSuccess({ id: "new-discord" });
        mocks.userFindUnique
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(null);
        mocks.userCreate.mockResolvedValueOnce({ id: 7, locale: null });

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(mocks.userCreate).toHaveBeenCalledOnce();
        expect(mocks.session.id).toBe(7);
        expect(mocks.session.profileCompleted).toBe(false);
        expect(mocks.session.locale).toBeUndefined();
        expect(new URL(response.headers.get("location")!).pathname).toBe(
            "/onboarding"
        );
    });

    it("프로필 설정을 마친 기존 사용자는 요청한 화면으로 돌아간다", async () => {
        mocks.session.discordOAuthState = "state";
        mocks.session.discordOAuthReturnTo = "/music";
        mockDiscordSuccess();
        mocks.userFindUnique.mockResolvedValueOnce({
            id: 3,
            avatar: null,
            profileCompletedAt: new Date("2026-07-19"),
        });
        mocks.userUpdate.mockResolvedValueOnce({ id: 3 });

        const response = await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(mocks.session.profileCompleted).toBe(true);
        expect(new URL(response.headers.get("location")!).pathname).toBe(
            "/music"
        );
    });

    it("다시 로그인할 때 값이 그대로면 쓰지 않고 캐시도 비우지 않는다", async () => {
        mocks.session.discordOAuthState = "state";
        mockDiscordSuccess();
        mocks.userFindUnique.mockResolvedValueOnce({
            id: 3,
            avatar: "https://blob.example/avatar.webp",
            avatarUserManaged: true,
            discordName: "Saved",
            discordUsername: "saved",
            profileCompletedAt: new Date("2026-07-19"),
            locale: "ko",
        });

        await completeDiscordOAuth(
            request("/discord/complete?code=code&state=state")
        );

        expect(mocks.userUpdate).not.toHaveBeenCalled();
        expect(mocks.revalidateTag).not.toHaveBeenCalled();
        expect(mocks.session.id).toBe(3);
    });

    it("실패를 사유와 함께 남기고 받은 code 는 남기지 않는다", async () => {
        const log = vi.spyOn(console, "warn").mockImplementation(() => {});
        mocks.session.discordOAuthState = "expected-state";
        await completeDiscordOAuth(
            request("/discord/complete?code=secret-code&state=wrong")
        );
        const line = log.mock.calls[0][0] as string;
        expect(JSON.parse(line)).toMatchObject({
            event: "auth.discord.failed",
            reason: "invalid_state",
        });
        expect(line).not.toContain("secret-code");
        log.mockRestore();
    });
});
