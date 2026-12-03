import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSocialFakeDb } from "./helpers/social-fake-db";

const mocks = vi.hoisted(() => ({
    fake: null as unknown as ReturnType<typeof createSocialFakeDb>,
    announcement: null as unknown,
    event: null as unknown,
    afterCallbacks: [] as (() => unknown)[],
    dispatchError: false,
    logServerError: vi.fn(),
}));

vi.mock("@/lib/env/server", () => ({
    serverEnv: {
        DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1/token",
        X_CLIENT_ID: "id",
        X_CLIENT_SECRET: "secret",
        X_TOKEN_KEY: "key",
    },
}));
vi.mock("@/lib/db", () => ({
    get default() {
        return mocks.fake.db;
    },
}));
vi.mock("@/lib/observability/server", () => ({
    logServerError: mocks.logServerError,
}));
vi.mock("next/server", () => ({
    after: (callback: () => unknown) => mocks.afterCallbacks.push(callback),
}));

import {
    dispatchSocialAfterResponse,
    queueAnnouncementSocial,
    queueAnnouncementSocialRemoval,
    queueEventSocial,
    queueOfficialXSocial,
} from "@/features/social/server/social-publish";

const tx = () =>
    ({
        ...mocks.fake.db,
        announcement: { findUnique: async () => mocks.announcement },
        communityEvent: { findUnique: async () => mocks.event },
    }) as never;
const summary = () =>
    mocks.fake.messages.map(
        (message) =>
            `${mocks.fake.posts.find((post) => post.id === message.postId)!.channel}:${message.action}`
    );
const payloads = () => mocks.fake.messages.map((message) => message.payload);

const translations = [
    {
        locale: "ko",
        title: "공지",
        content: "본문",
        bannerUrl: "https://b/x.png",
    },
    { locale: "ja", title: "お知らせ", content: "本文", bannerUrl: null },
    { locale: "en", title: "", content: "body", bannerUrl: null },
];

beforeEach(() => {
    mocks.fake = createSocialFakeDb();
    mocks.afterCallbacks = [];
    mocks.announcement = {
        isPublished: true,
        publicSlug: "notice",
        translations,
    };
    mocks.event = null;
});

describe("queueAnnouncementSocial", () => {
    it("공개 공지는 한국어 전문 · 일본어 · 영어 제목으로 올린다(영어 제목이 비면 한국어 제목)", async () => {
        await queueAnnouncementSocial(tx(), 5);
        expect(summary()).toEqual(["discord:create", "x:create"]);
        expect(payloads()[0]).toEqual({
            kind: "announcement",
            slug: "notice",
            ko: {
                title: "공지",
                content: "본문",
                bannerUrl: "https://b/x.png",
            },
            ja: { title: "お知らせ" },
            en: { title: "공지" },
        });
        expect(mocks.fake.posts.map((post) => post.sourceId)).toEqual([
            "5",
            "5",
        ]);
    });

    it("비공개로 바꾸면 올라간 글을 지운다", async () => {
        await queueAnnouncementSocial(tx(), 5);
        mocks.announcement = {
            isPublished: false,
            publicSlug: "notice",
            translations,
        };
        await queueAnnouncementSocial(tx(), 5);
        expect(summary().slice(2)).toEqual(["discord:delete", "x:delete"]);
    });

    it("공개 주소가 없는 공지는 올리지 않는다", async () => {
        mocks.announcement = {
            isPublished: true,
            publicSlug: null,
            translations,
        };
        await queueAnnouncementSocial(tx(), 5);
        expect(mocks.fake.messages).toHaveLength(0);
    });

    it("삭제는 올라간 글을 지운다", async () => {
        await queueAnnouncementSocial(tx(), 5);
        await queueAnnouncementSocialRemoval(tx(), 5);
        expect(summary().slice(2)).toEqual(["discord:delete", "x:delete"]);
    });
});

describe("queueEventSocial", () => {
    const published = {
        publishedAt: new Date(),
        publishedTitle: "이벤트",
        publishedContent: "내용",
        publishedBannerUrl: null,
    };

    it("승인은 공개판으로 올리고, 재승인은 디스코드만 고친다", async () => {
        mocks.event = published;
        await queueEventSocial(tx(), 3);
        await queueEventSocial(tx(), 3);
        expect(summary()).toEqual([
            "discord:create",
            "x:create",
            "discord:update",
        ]);
        expect(payloads()[0]).toEqual({
            kind: "event",
            id: 3,
            title: "이벤트",
            content: "내용",
            bannerUrl: null,
        });
    });

    it("반려로 공개판이 지워지면 올라간 글을 지운다", async () => {
        mocks.event = published;
        await queueEventSocial(tx(), 3);
        mocks.event = {
            publishedAt: null,
            publishedTitle: null,
            publishedContent: null,
            publishedBannerUrl: null,
        };
        await queueEventSocial(tx(), 3);
        expect(summary().slice(2)).toEqual(["discord:delete", "x:delete"]);
    });
});

describe("공식 X 새 글과 바로 보내기", () => {
    it("새 글은 디스코드 링크 · X 리포스트 한 번씩", async () => {
        const post = { id: "9", url: "https://x.com/NOSTALGIA_573/status/9" };
        await queueOfficialXSocial(tx(), post);
        await queueOfficialXSocial(tx(), post);
        expect(summary()).toEqual(["discord:create", "x:repost"]);
    });

    it("응답 뒤에 보내 보고, 실패해도 응답에는 영향이 없고 기록만 남긴다", async () => {
        dispatchSocialAfterResponse();
        expect(mocks.afterCallbacks).toHaveLength(1);
        mocks.fake.db.$queryRaw.mockRejectedValueOnce(new Error("db down"));
        await mocks.afterCallbacks[0]!();
        expect(mocks.logServerError).toHaveBeenCalledWith(expect.any(Error), {
            event: "social_outbox_dispatch",
        });
    });
});
