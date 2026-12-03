import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    env: {} as Record<string, string | undefined>,
    discord: {
        isDiscordConfigured: vi.fn(() => true),
        sendDiscordMessage: vi.fn(),
        editDiscordMessage: vi.fn(),
        deleteDiscordMessage: vi.fn(),
    },
    x: {
        createXPost: vi.fn(),
        deleteXPost: vi.fn(),
        repostOnX: vi.fn(),
    },
    isXConfigured: vi.fn(() => true),
}));

vi.mock("@/lib/env/server", () => ({
    get serverEnv() {
        return mocks.env;
    },
}));
vi.mock("@/lib/db", () => ({ default: {} }));
vi.mock("@/features/social/server/discord-webhook", () => mocks.discord);
vi.mock("@/features/social/server/x-client", () => mocks.x);
vi.mock("@/features/social/server/x-token-store", () => ({
    isXConfigured: mocks.isXConfigured,
}));

import type { ClaimedSocialMessage } from "@/features/social/server/social-outbox";
import { sendSocialMessage } from "@/features/social/server/social-senders";
import type { SocialContent } from "@/features/social/types/social-content";

const notice: SocialContent = {
    kind: "announcement",
    slug: "notice",
    ko: {
        title: "공지",
        content: "본문",
        bannerUrl: "https://blob.example/b.png",
    },
    ja: { title: "お知らせ" },
    en: { title: "Notice" },
};

function message(
    channel: "discord" | "x",
    action: ClaimedSocialMessage["action"],
    post: Partial<ClaimedSocialMessage["post"]> = {}
): ClaimedSocialMessage {
    return {
        id: "m",
        action,
        payload: {},
        attempts: 0,
        giveUpAt: new Date(),
        post: {
            id: "p",
            source: "announcement",
            sourceId: "1",
            channel,
            externalId: null,
            deletedAt: null,
            ...post,
        },
    };
}

afterEach(() => {
    mocks.discord.isDiscordConfigured.mockReturnValue(true);
    mocks.isXConfigured.mockReturnValue(true);
});

describe("디스코드 보내기", () => {
    it("올리기는 임베드 셋을 보내고, 고치기는 올린 메시지를 고친다", async () => {
        mocks.discord.sendDiscordMessage.mockResolvedValue({
            kind: "delivered",
            status: 200,
            externalId: "m-1",
        });
        await sendSocialMessage(message("discord", "create"), notice);
        const body = mocks.discord.sendDiscordMessage.mock.calls[0]![0];
        expect(body.embeds).toHaveLength(3);

        mocks.discord.editDiscordMessage.mockResolvedValue({
            kind: "delivered",
            status: 200,
        });
        await sendSocialMessage(
            message("discord", "update", { externalId: "m-1" }),
            notice
        );
        expect(mocks.discord.editDiscordMessage).toHaveBeenCalledWith(
            "m-1",
            expect.objectContaining({ embeds: expect.any(Array) })
        );
    });

    it("올라간 글이 없는 고치기는 지금 내용으로 새로 올린다", async () => {
        mocks.discord.sendDiscordMessage.mockResolvedValue({
            kind: "delivered",
            status: 200,
            externalId: "m-2",
        });
        const result = await sendSocialMessage(
            message("discord", "update"),
            notice
        );
        expect(result).toMatchObject({ kind: "delivered", externalId: "m-2" });
    });

    it("지우기는 올린 메시지를 지우고, 올린 것이 없으면 건너뛴다", async () => {
        mocks.discord.deleteDiscordMessage.mockResolvedValue({
            kind: "delivered",
            status: 204,
            externalId: null,
        });
        await sendSocialMessage(
            message("discord", "delete", { externalId: "m-1" }),
            null
        );
        expect(mocks.discord.deleteDiscordMessage).toHaveBeenCalledWith("m-1");
        expect(
            await sendSocialMessage(message("discord", "delete"), null)
        ).toEqual({
            kind: "skipped",
            reason: "nothing_to_delete",
        });
    });

    it("곧 지울 글(deletedAt)은 올리지 않고, 설정이 없으면 dead", async () => {
        mocks.discord.sendDiscordMessage.mockClear();
        expect(
            await sendSocialMessage(
                message("discord", "create", { deletedAt: new Date() }),
                notice
            )
        ).toEqual({ kind: "skipped", reason: "removed" });
        expect(mocks.discord.sendDiscordMessage).not.toHaveBeenCalled();
        mocks.discord.isDiscordConfigured.mockReturnValue(false);
        expect(
            await sendSocialMessage(message("discord", "create"), notice)
        ).toMatchObject({
            kind: "dead",
            error: "not_configured",
        });
    });

    it("공식 X 새 글은 링크만 보낸다", async () => {
        mocks.discord.sendDiscordMessage.mockResolvedValue({
            kind: "delivered",
            status: 200,
            externalId: "m-3",
        });
        await sendSocialMessage(message("discord", "create"), {
            kind: "official_x",
            postId: "9",
            url: "https://x.com/NOSTALGIA_573/status/9",
        });
        expect(mocks.discord.sendDiscordMessage).toHaveBeenLastCalledWith(
            expect.objectContaining({
                content: "https://x.com/NOSTALGIA_573/status/9",
            })
        );
    });
});

describe("X 보내기", () => {
    it("올리기는 제목 + 링크 + 배너 이미지로 한 글을 쓴다", async () => {
        mocks.x.createXPost.mockResolvedValue({
            kind: "delivered",
            status: 201,
            externalId: "t-1",
        });
        await sendSocialMessage(message("x", "create"), notice);
        expect(mocks.x.createXPost).toHaveBeenCalledWith({
            text: expect.stringMatching(
                /^공지\nhttps:\/\/.+\/ko\/announcements\/notice$/
            ),
            imageUrl: "https://blob.example/b.png",
        });
    });

    it("고치기는 반영하지 않고, 지우기는 올린 글을 지운다", async () => {
        expect(
            await sendSocialMessage(
                message("x", "update", { externalId: "t-1" }),
                notice
            )
        ).toEqual({ kind: "skipped", reason: "x_edit_not_supported" });
        mocks.x.deleteXPost.mockResolvedValue({
            kind: "delivered",
            status: 200,
            externalId: null,
        });
        await sendSocialMessage(
            message("x", "delete", { externalId: "t-1" }),
            null
        );
        expect(mocks.x.deleteXPost).toHaveBeenCalledWith("t-1");
        expect(await sendSocialMessage(message("x", "delete"), null)).toEqual({
            kind: "skipped",
            reason: "nothing_to_delete",
        });
    });

    it("공식 X 새 글은 인용이 아니라 리포스트로 옮긴다", async () => {
        mocks.x.repostOnX.mockResolvedValue({ kind: "delivered", status: 200 });
        await sendSocialMessage(message("x", "repost"), {
            kind: "official_x",
            postId: "9",
            url: "https://x.com/NOSTALGIA_573/status/9",
        });
        expect(mocks.x.repostOnX).toHaveBeenCalledWith("9");
        expect(mocks.x.createXPost).not.toHaveBeenCalledWith(
            expect.objectContaining({ text: expect.stringContaining("9") })
        );
    });
});
