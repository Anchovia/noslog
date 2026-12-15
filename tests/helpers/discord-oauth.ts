import { NextRequest } from "next/server";
import { vi } from "vitest";

export function createDiscordMocks() {
    return {
        session: {
            id: undefined as number | undefined,
            profileCompleted: undefined as boolean | undefined,
            locale: undefined as "ko" | "ja" | "en" | undefined,
            discordOAuthState: undefined as string | undefined,
            discordOAuthReturnTo: undefined as string | undefined,
            discordOAuthMode: undefined as
                "refresh" | "change" | "delete" | "admin" | undefined,
            deletionVerification: undefined as
                | { userId: number; discordId: string; verifiedAt: number }
                | undefined,
            adminVerification: undefined as
                | { userId: number; discordId: string; verifiedAt: number }
                | undefined,
            discordChangeVerification: undefined as
                | { userId: number; discordId: string; verifiedAt: number }
                | undefined,
            sessionVersion: undefined as number | undefined,
            discordMfaEnabled: undefined as boolean | undefined,
            authenticatedAt: undefined as number | undefined,
            discordOAuthUserId: undefined as number | undefined,
            onboardingReturnTo: undefined as string | undefined,
            save: vi.fn(),
        },
        getSession: vi.fn(),
        userFindUnique: vi.fn(),
        userUpdate: vi.fn(),
        userCreate: vi.fn(),
        revalidateTag: vi.fn(),
        fetch: vi.fn(),
        blobPut: vi.fn(),
        blobDel: vi.fn(),
    };
}

export type DiscordMocks = ReturnType<typeof createDiscordMocks>;

export const BLOB_ORIGIN = "https://store.public.blob.vercel-storage.com";
export const PNG_BYTES = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);

export function request(path: string) {
    return new NextRequest(`http://localhost:3000${path}`);
}

export function jsonResponse(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

export function bindMockDiscordSuccess(mocks: DiscordMocks) {
    return function mockDiscordSuccess({
        id = "discord-1",
        avatar = "avatar-hash",
        mfa = false,
    }: {
        id?: string;
        avatar?: string | null;
        mfa?: boolean;
    } = {}) {
        mocks.fetch
            .mockResolvedValueOnce(
                jsonResponse({ access_token: "access-token" })
            )
            .mockResolvedValueOnce(
                jsonResponse({
                    id,
                    username: "discord-user",
                    global_name: "Discord User",
                    avatar,
                    mfa_enabled: mfa,
                })
            );
    };
}

export function resetDiscordMocks(mocks: DiscordMocks) {
    vi.resetAllMocks();
    mocks.session.id = undefined;
    mocks.session.profileCompleted = undefined;
    mocks.session.locale = undefined;
    mocks.session.discordOAuthState = undefined;
    mocks.session.discordOAuthReturnTo = undefined;
    mocks.session.discordOAuthMode = undefined;
    mocks.session.deletionVerification = undefined;
    mocks.session.adminVerification = undefined;
    mocks.session.discordChangeVerification = undefined;
    mocks.session.sessionVersion = undefined;
    mocks.session.discordMfaEnabled = undefined;
    mocks.session.authenticatedAt = undefined;
    mocks.session.discordOAuthUserId = undefined;
    mocks.session.onboardingReturnTo = undefined;
    mocks.getSession.mockResolvedValue(mocks.session);
    mocks.userUpdate.mockResolvedValue({ id: 1 });
    mocks.userCreate.mockResolvedValue({ id: 1 });
    // 토큰과 사용자 응답 다음 요청은 Discord 사진 내려받기입니다.
    mocks.fetch.mockImplementation(async () => new Response(PNG_BYTES));
    mocks.blobPut.mockImplementation(async (pathname: string) => ({
        url: `${BLOB_ORIGIN}/${pathname}`,
    }));
    vi.stubGlobal("fetch", mocks.fetch);
    vi.stubEnv("DISCORD_CLIENT_ID", "client-id");
    vi.stubEnv("DISCORD_CLIENT_SECRET", "client-secret");
    vi.stubEnv(
        "DISCORD_REDIRECT_URI",
        "http://localhost:3000/discord/complete"
    );
}
