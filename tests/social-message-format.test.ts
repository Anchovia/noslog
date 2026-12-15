import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({ serverEnv: {} }));

import {
    buildDiscordMessage,
    buildXPost,
    markdownToPlainText,
    xWeightedLength,
} from "@/features/social/server/social-message-format";
import type { SocialContent } from "@/features/social/types/social-content";

const BASE = "https://noslog.app";

const announcement: SocialContent = {
    kind: "announcement",
    slug: "v2-18-notice",
    ko: {
        title: "서비스 점검 안내",
        content:
            "## 점검\n**내일** 새벽에 [점검](https://noslog.app/x)합니다.\n![배너](https://blob.example/a.png)",
        bannerUrl: "https://blob.example/banner.png",
    },
    ja: { title: "メンテナンスのお知らせ" },
    en: { title: "Maintenance notice" },
};

describe("markdownToPlainText", () => {
    it("제목 표시 · 굵게 · 링크 주소 · 이미지를 걷어 글자만 남긴다", () => {
        expect(
            markdownToPlainText(
                announcement.kind === "announcement"
                    ? announcement.ko.content
                    : ""
            )
        ).toBe("점검\n내일 새벽에 점검합니다.");
    });
});

describe("buildDiscordMessage", () => {
    it("공지는 한국어 임베드(제목 · 본문 · 그림) 뒤에 일본어 · 영어 제목 임베드를 붙인다", () => {
        const message = buildDiscordMessage(announcement, BASE);
        expect(message.embeds).toEqual([
            {
                title: "서비스 점검 안내",
                url: "https://noslog.app/ko/announcements/v2-18-notice",
                description: "점검\n내일 새벽에 점검합니다.",
                image: { url: "https://blob.example/banner.png" },
            },
            {
                title: "メンテナンスのお知らせ",
                url: "https://noslog.app/ja/announcements/v2-18-notice",
            },
            {
                title: "Maintenance notice",
                url: "https://noslog.app/en/announcements/v2-18-notice",
            },
        ]);
        expect(message.allowed_mentions).toEqual({ parse: [] });
    });

    it("긴 본문은 잘라 임베드 글자 합 6000 안에 둔다", () => {
        const long: SocialContent = {
            ...announcement,
            ko: {
                ...(announcement as { ko: object }).ko,
                title: "가".repeat(400),
                content: "나".repeat(9000),
                bannerUrl: null,
            } as never,
            ja: { title: "あ".repeat(400) },
            en: { title: "e".repeat(400) },
        };
        const embeds = buildDiscordMessage(long, BASE).embeds ?? [];
        const total = embeds.reduce(
            (sum, embed) =>
                sum +
                Array.from(embed.title).length +
                Array.from(embed.description ?? "").length,
            0
        );
        expect(
            embeds.every((embed) => Array.from(embed.title).length <= 256)
        ).toBe(true);
        expect(total).toBeLessThanOrEqual(6000);
    });

    it("이벤트는 임베드 하나, 공식 X 새 글은 링크만 보낸다", () => {
        const event = buildDiscordMessage(
            {
                kind: "event",
                id: 7,
                title: "이벤트",
                content: "본문",
                bannerUrl: null,
            },
            BASE
        );
        expect(event.embeds).toEqual([
            {
                title: "이벤트",
                url: "https://noslog.app/ko/events/7",
                description: "본문",
            },
        ]);
        expect(
            buildDiscordMessage(
                {
                    kind: "official_x",
                    postId: "1",
                    url: "https://x.com/NOSTALGIA_573/status/1",
                },
                BASE
            )
        ).toEqual({
            content: "https://x.com/NOSTALGIA_573/status/1",
            allowed_mentions: { parse: [] },
        });
    });
});

describe("buildXPost", () => {
    it("제목 + 링크 + 배너 이미지, 280자 안에 둔다", () => {
        const post = buildXPost(announcement, BASE);
        expect(post).toEqual({
            text: "서비스 점검 안내\nhttps://noslog.app/ko/announcements/v2-18-notice",
            imageUrl: "https://blob.example/banner.png",
        });
        const longTitle = buildXPost(
            {
                ...announcement,
                ko: {
                    ...(announcement as { ko: object }).ko,
                    title: "가".repeat(500),
                } as never,
            },
            BASE
        );
        // 한글은 2, 줄바꿈은 1, 링크는 23으로 세며 280을 넘으면 X가 거절합니다.
        const titleLine = longTitle.text.split("\n")[0]!;
        expect(xWeightedLength(titleLine) + 1 + 23).toBeLessThanOrEqual(280);
        // 한 글자 더 넣으면 넘는 자리까지만 자릅니다(한글 127자 x 2 + 줄임표 1 = 255, 한도 256).
        expect(Array.from(titleLine)).toHaveLength(128);
        expect(titleLine.endsWith("…")).toBe(true);
    });

    it("X 가중치: 라틴 1 · 한글 · 가나 · 한자 2, 짧은 제목은 그대로 둔다", () => {
        expect(xWeightedLength("abc")).toBe(3);
        expect(xWeightedLength("가a漢あ")).toBe(7);
        expect(
            buildXPost(
                {
                    ...announcement,
                    ko: {
                        ...(announcement as { ko: object }).ko,
                        title: "a".repeat(300),
                    } as never,
                },
                BASE
            ).text.split("\n")[0]
        ).toHaveLength(256);
    });

    it("공식 X 새 글은 글을 쓰지 않는다(리포스트만)", () => {
        expect(() =>
            buildXPost(
                {
                    kind: "official_x",
                    postId: "1",
                    url: "https://x.com/a/status/1",
                },
                BASE
            )
        ).toThrow();
    });
});
