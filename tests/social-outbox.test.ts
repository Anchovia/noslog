import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSocialFakeDb } from "./helpers/social-fake-db";

const mocks = vi.hoisted(() => ({
    fake: null as unknown as ReturnType<typeof createSocialFakeDb>,
    env: {} as Record<string, string | undefined>,
    logServerError: vi.fn(),
}));

vi.mock("@/lib/env/server", () => ({
    get serverEnv() {
        return mocks.env;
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

import {
    dispatchSocialOutbox,
    enqueueSocialPublish,
    enqueueSocialRemoval,
    nextSocialAttemptDelay,
    type SocialSender,
} from "@/features/social/server/social-outbox";
import type { SocialContent } from "@/features/social/types/social-content";

const tx = () => mocks.fake.db as never;
const notice: SocialContent = {
    kind: "announcement",
    slug: "notice",
    ko: { title: "공지", content: "본문", bannerUrl: null },
    ja: { title: "お知らせ" },
    en: { title: "Notice" },
};
const summary = () =>
    mocks.fake.messages.map(
        (message) =>
            `${mocks.fake.posts.find((post) => post.id === message.postId)!.channel}:${message.action}`
    );

beforeEach(() => {
    mocks.fake = createSocialFakeDb();
    mocks.env = {
        DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1/token",
        X_CLIENT_ID: "id",
        X_CLIENT_SECRET: "secret",
        X_TOKEN_KEY: "key",
    };
});

describe("enqueueSocial", () => {
    it("처음 공개는 디스코드 · X 에 올리기, 공개 중 수정은 디스코드만 고치기", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        expect(summary()).toEqual(["discord:create", "x:create"]);
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        expect(summary()).toEqual([
            "discord:create",
            "x:create",
            "discord:update",
        ]);
    });

    it("내리면 둘 다 지우고, 이미 내린 글은 다시 지우지 않으며, 다시 공개하면 새로 올린다", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        await enqueueSocialRemoval(tx(), "announcement", "1");
        await enqueueSocialRemoval(tx(), "announcement", "1");
        expect(summary()).toEqual([
            "discord:create",
            "x:create",
            "discord:delete",
            "x:delete",
        ]);
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        expect(summary().slice(4)).toEqual(["discord:create", "x:create"]);
        expect(mocks.fake.posts.every((post) => post.deletedAt === null)).toBe(
            true
        );
    });

    it("올린 적 없는 글을 지우라는 요청은 줄을 만들지 않는다", async () => {
        await enqueueSocialRemoval(tx(), "announcement", "9");
        expect(mocks.fake.messages).toHaveLength(0);
    });

    it("공식 X 새 글은 디스코드에 링크 · X 에서 리포스트, 같은 글을 다시 받으면 줄이 늘지 않는다", async () => {
        const post: SocialContent = {
            kind: "official_x",
            postId: "100",
            url: "https://x.com/NOSTALGIA_573/status/100",
        };
        await enqueueSocialPublish(tx(), "official_x", "100", post);
        await enqueueSocialPublish(tx(), "official_x", "100", post);
        expect(summary()).toEqual(["discord:create", "x:repost"]);
    });

    it("설정이 없는 채널에는 줄을 넣지 않는다", async () => {
        mocks.env = {};
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        expect(mocks.fake.messages).toHaveLength(0);
        mocks.env = {
            DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1/t",
        };
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        expect(summary()).toEqual(["discord:create"]);
    });
});

describe("dispatchSocialOutbox", () => {
    it("올리면 밖 글 id 를 남기고, 같은 글의 고치기 · 지우기는 올린 뒤에 나간다", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        await enqueueSocialRemoval(tx(), "announcement", "1");
        const sender = vi.fn<SocialSender>(async (message) =>
            message.action === "create" && message.post.channel === "discord"
                ? { kind: "delivered", status: 200, externalId: "m-1" }
                : message.action === "delete"
                  ? { kind: "delivered", status: 204, externalId: null }
                  : { kind: "delivered", status: 200 }
        );
        // 한 번에는 글마다 가장 앞선 줄 하나씩 보냅니다(디스코드 올리기, X 올리기).
        expect(await dispatchSocialOutbox({ sender })).toEqual({
            claimed: 2,
            delivered: 2,
        });
        const discord = mocks.fake.posts.find(
            (post) => post.channel === "discord"
        )!;
        expect(discord.externalId).toBe("m-1");
        expect(await dispatchSocialOutbox({ sender })).toEqual({
            claimed: 2,
            delivered: 2,
        });
        expect(await dispatchSocialOutbox({ sender })).toEqual({
            claimed: 1,
            delivered: 1,
        });
        expect(discord.externalId).toBeNull();
        expect(sender.mock.calls.map(([message]) => message.action)).toEqual([
            "create",
            "create",
            "update",
            "delete",
            "delete",
        ]);
    });

    it("일시 실패는 시도 횟수를 올려 뒤로 미루고, 포기 시각이 지나면 dead 로 닫는다", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        const retry: SocialSender = async () => ({
            kind: "retry",
            status: 503,
            error: "http_503",
        });
        await dispatchSocialOutbox({ sender: retry });
        const [first] = mocks.fake.messages;
        expect(first).toMatchObject({
            status: "pending",
            attempts: 1,
            lastHttpStatus: 503,
            lastError: "http_503",
            lockedUntil: null,
        });
        expect((first!.nextAttemptAt as Date).getTime()).toBeGreaterThan(
            Date.now() - 1000
        );
        first!.nextAttemptAt = new Date(0);
        first!.giveUpAt = new Date(Date.now() - 1);
        await dispatchSocialOutbox({ sender: retry });
        expect(first).toMatchObject({ status: "dead", attempts: 2 });
    });

    it("429 의 대기 시간을 따르고, 다시 해도 안 되는 실패는 바로 dead", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        await dispatchSocialOutbox({
            sender: async () => ({
                kind: "retry",
                status: 429,
                error: "http_429",
                retryAfterMs: 600_000,
            }),
        });
        const [first] = mocks.fake.messages;
        expect(
            (first!.nextAttemptAt as Date).getTime() - Date.now()
        ).toBeGreaterThan(590_000);
        first!.nextAttemptAt = new Date(0);
        await dispatchSocialOutbox({
            sender: async () => ({
                kind: "dead",
                status: 404,
                error: "http_404",
            }),
        });
        expect(first).toMatchObject({ status: "dead", lastHttpStatus: 404 });
    });

    it("보낼 것이 없어 건너뛴 줄은 보낸 것으로 닫고 이유를 남긴다", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        await dispatchSocialOutbox({
            sender: async () => ({ kind: "skipped", reason: "removed" }),
        });
        expect(mocks.fake.messages[0]).toMatchObject({
            status: "delivered",
            lastError: "removed",
        });
    });

    it("남은 시간이 줄 하나의 최악 시간보다 클 때만 새 줄을 시작하고, 아니면 잠금만 풀어 다음 실행에 넘긴다", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        await enqueueSocialPublish(tx(), "announcement", "2", notice);
        const sender = vi.fn<SocialSender>(async () => {
            await new Promise((resolve) => setTimeout(resolve, 60));
            return { kind: "delivered", status: 200, externalId: "m" };
        });
        // 최대 150ms에 줄 하나 최악 100ms라서 처음(0ms)은 시작하고 60ms 뒤에는 160 > 150이라 시작하지 않습니다.
        await dispatchSocialOutbox({
            sender,
            maxDurationMs: 150,
            lineWorstMs: 100,
            marginMs: 0,
        });
        expect(sender).toHaveBeenCalledTimes(1);
        const skipped = mocks.fake.messages.filter(
            (message) => message.status === "pending"
        );
        expect(skipped.length).toBeGreaterThan(0);
        expect(skipped.every((message) => message.lockedUntil === null)).toBe(
            true
        );
        expect(skipped.every((message) => message.attempts === 0)).toBe(true);
    });

    it("줄 하나의 최악 시간(토큰 갱신 트랜잭션 상한 + X 호출 셋의 시간 상한)이 cron 의 maxDuration 안에 든다", async () => {
        const { LINE_WORST_MS, CRON_MAX_DURATION_MS, CRON_SAFETY_MARGIN_MS } =
            await import("@/features/social/server/social-outbox");
        const { X_TIMEOUT_MS } =
            await import("@/features/social/server/x-client");
        const {
            X_REFRESH_TX_MAX_WAIT_MS,
            X_REFRESH_TX_TIMEOUT_MS,
            X_TOKEN_TIMEOUT_MS,
        } = await import("@/features/social/server/x-token-store");
        const { maxDuration } =
            await import("@/app/api/cron/social-outbox/route");
        // 트랜잭션 시작 대기, 트랜잭션(잠금 대기 포함), 트랜잭션이 끊지 못하는 갱신 요청, X 호출 셋의 상한을 더한 값입니다.
        expect(LINE_WORST_MS).toBe(
            X_REFRESH_TX_MAX_WAIT_MS +
                X_REFRESH_TX_TIMEOUT_MS +
                X_TOKEN_TIMEOUT_MS +
                3 * X_TIMEOUT_MS
        );
        expect(LINE_WORST_MS).toBe(77_000);
        // 줄 시작은 경과 23초까지 허용합니다(120 - 77 - 20).
        expect(
            CRON_MAX_DURATION_MS - LINE_WORST_MS - CRON_SAFETY_MARGIN_MS
        ).toBe(23_000);
        expect(CRON_MAX_DURATION_MS).toBe(maxDuration * 1000);
        expect(LINE_WORST_MS + CRON_SAFETY_MARGIN_MS).toBeLessThan(
            CRON_MAX_DURATION_MS
        );
    });

    it("보내는 함수가 던지면 기록하고 다시 보낼 줄로 둔다", async () => {
        await enqueueSocialPublish(tx(), "announcement", "1", notice);
        await dispatchSocialOutbox({
            sender: async () => {
                throw new Error("boom");
            },
        });
        expect(mocks.logServerError).toHaveBeenCalled();
        expect(mocks.fake.messages[0]).toMatchObject({
            status: "pending",
            lastError: "sender_error",
        });
    });
});

describe("nextSocialAttemptDelay", () => {
    it("Full Jitter 로 0 부터 상한 사이이고 1시간을 넘지 않는다", () => {
        expect(nextSocialAttemptDelay(0, () => 1)).toBe(10_000);
        expect(nextSocialAttemptDelay(3, () => 0.5)).toBe(40_000);
        expect(nextSocialAttemptDelay(30, () => 1)).toBe(3_600_000);
        expect(nextSocialAttemptDelay(5, () => 0)).toBe(0);
    });
});
