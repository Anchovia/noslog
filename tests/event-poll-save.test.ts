import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTranslator, getMessages } from "@/lib/i18n/messages";

const tx = vi.hoisted(() => ({
    communityEvent: { update: vi.fn(), create: vi.fn() },
    poll: {
        findFirst: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
    },
    pollTranslation: { deleteMany: vi.fn(), createMany: vi.fn() },
    pollOption: { deleteMany: vi.fn(), update: vi.fn(), create: vi.fn() },
    pollOptionTranslation: { deleteMany: vi.fn(), createMany: vi.fn() },
}));
const mocks = vi.hoisted(() => ({
    synced: vi.fn(),
    ownEvent: vi.fn(),
    adminEvent: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ default: async () => ({ id: 4 }) }));
vi.mock("@/lib/admin", () => ({
    requireAdmin: vi.fn(async () => ({ id: 1 })),
}));
vi.mock("@/features/social/server/social-publish", () => ({
    queueEventSocial: vi.fn(),
    dispatchSocialAfterResponse: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
    default: {
        dataSync: { findFirst: mocks.synced },
        communityEvent: {
            findFirst: mocks.ownEvent,
            findUnique: mocks.adminEvent,
            count: vi.fn(),
        },
        $transaction: (run: (client: typeof tx) => unknown) => run(tx),
    },
}));
vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
    updateTag: vi.fn(),
    unstable_cache: (run: unknown) => run,
}));
vi.mock("@/lib/blob", () => ({
    createImageUploadToken: vi.fn(),
    deleteBlobIfOwned: vi.fn(),
    hasInvalidBodyImage: vi.fn(async () => false),
    isImageContentType: vi.fn(),
    isValidImageBlob: vi.fn(),
}));
vi.mock("@/lib/upload-rate-limit", () => ({
    claimUploadTokenQuota: vi.fn(async () => ({ allowed: true, grantId: 1 })),
    getUploadLimitMessage: vi.fn(),
    releaseUploadTokenQuota: vi.fn(),
}));
vi.mock("@/lib/observability/server", () => ({ logServerError: vi.fn() }));

import { reviewEvent } from "@/features/events/server/event-admin-service";
import { isEventBannerMissing } from "@/features/events/schemas/event-schema";
import { saveEvent } from "@/features/events/server/event-service";

const t = createTranslator(getMessages("ko"));

function eventForm(fields: Record<string, string>) {
    const data = new FormData();
    for (const [key, value] of Object.entries({
        title: "가을 스코어 어택",
        content: "Real 한정",
        startDate: "2099-09-20",
        endDate: "2099-10-03",
        bannerUrl: "",
        locale: "ko",
        ...fields,
    }))
        data.set(key, value);
    return data;
}

describe("이벤트 글 저장 — 대표 이미지 필수", () => {
    beforeEach(() => {
        mocks.synced.mockResolvedValue({ id: 1 });
        mocks.ownEvent.mockResolvedValue(null);
        tx.communityEvent.create.mockResolvedValue({
            id: 5,
            publishedAt: null,
        });
    });

    it("blocks a review request without a banner and writes nothing", async () => {
        const result = await saveEvent(eventForm({ submit: "true" }));
        expect(result).toMatchObject({
            success: false,
            message: t("events.bannerRequired"),
            fieldErrors: { bannerUrl: [t("events.bannerRequired")] },
        });
        expect(tx.communityEvent.create).not.toHaveBeenCalled();
    });

    it("keeps saving a draft without a banner", async () => {
        await expect(
            saveEvent(eventForm({ submit: "false" }))
        ).resolves.toMatchObject({
            success: true,
        });
        expect(tx.communityEvent.create).toHaveBeenCalled();
    });
});

describe("이벤트 대표 이미지 판정", () => {
    it("only requires the banner when submitting", () => {
        expect(isEventBannerMissing("", true)).toBe(true);
        expect(isEventBannerMissing("  ", true)).toBe(true);
        expect(isEventBannerMissing("", false)).toBe(false);
        expect(isEventBannerMissing("https://example.com/a.png", true)).toBe(
            false
        );
    });
});

describe("이벤트 검토 — 대표 이미지 없는 글은 승인하지 않는다", () => {
    const updatedAt = new Date("2026-09-18T00:00:00.000Z");
    const pending = (bannerUrl: string | null) => ({
        status: "pending",
        title: "가을 스코어 어택",
        content: "Real 한정",
        startsAt: new Date("2099-09-20T00:00:00Z"),
        endsAt: new Date("2099-10-04T00:00:00Z"),
        bannerUrl,
        publishedAt: null,
        publishedBannerUrl: null,
        updatedAt,
    });
    const review = (decision: string) => {
        const data = new FormData();
        data.set("id", "1");
        data.set("updatedAt", updatedAt.toISOString());
        data.set("decision", decision);
        return data;
    };

    it("refuses to approve and leaves the post pending", async () => {
        mocks.adminEvent.mockResolvedValue(pending(null));
        await expect(reviewEvent(review("approve"))).resolves.toEqual({
            success: false,
            message:
                "대표 이미지가 없는 글은 승인할 수 없습니다. 수정을 요청해 주세요.",
        });
    });
});

// 이벤트 글 저장에서 공개판이 있는 글의 투표는 마감 날짜만 받습니다.
const question = "가장 어려운 패턴 경향은?";
const storedPoll = {
    id: 7,
    closesAt: null,
    multiple: false,
    maxChoices: null,
    results: "ALWAYS",
    showVoters: false,
    allowAddOptions: false,
    translations: [{ locale: "ko", question }],
    options: [10, 11].map((id, position) => ({
        id,
        position,
        translations: [{ locale: "ko", text: `선택지 ${position + 1}` }],
    })),
    _count: { votes: 0 },
};
const pollValue = (overrides: Record<string, unknown> = {}) =>
    JSON.stringify({
        question: { ko: question },
        options: [
            { id: 10, text: { ko: "선택지 1" } },
            { id: 11, text: { ko: "선택지 2" } },
        ],
        multiple: false,
        maxChoices: null,
        closesAt: null,
        results: "ALWAYS",
        showVoters: false,
        allowAddOptions: false,
        ...overrides,
    });

const pollForm = (poll: string) => eventForm({ id: "1", poll });

describe("이벤트 글 저장 — 공개판이 있는 글의 투표", () => {
    beforeEach(() => {
        mocks.synced.mockResolvedValue({ id: 1 });
        mocks.ownEvent.mockResolvedValue({
            id: 1,
            status: "approved",
            bannerUrl: null,
            publishedAt: new Date("2026-09-18T00:00:00Z"),
        });
        tx.communityEvent.update.mockResolvedValue({
            id: 1,
            publishedAt: new Date("2026-09-18T00:00:00Z"),
        });
        tx.poll.findFirst.mockResolvedValue(storedPoll);
        tx.poll.update.mockResolvedValue({ id: 7 });
        tx.pollOption.update.mockImplementation(({ where }) =>
            Promise.resolve({ id: where.id })
        );
    });

    it("refuses a changed question with poll.error.published and writes no poll rows", async () => {
        await expect(
            saveEvent(pollForm(pollValue({ question: { ko: "다른 질문" } })))
        ).resolves.toEqual({
            success: false,
            message: t("poll.error.published"),
        });
        expect(tx.poll.update).not.toHaveBeenCalled();
        expect(tx.pollTranslation.deleteMany).not.toHaveBeenCalled();
        expect(tx.pollOption.deleteMany).not.toHaveBeenCalled();
    });

    it("refuses removing the poll and adding a new one", async () => {
        await expect(saveEvent(pollForm("null"))).resolves.toMatchObject({
            success: false,
            message: t("poll.error.published"),
        });
        expect(tx.poll.delete).not.toHaveBeenCalled();

        tx.poll.findFirst.mockResolvedValue(null);
        await expect(
            saveEvent(
                pollForm(
                    pollValue({
                        options: [
                            { text: { ko: "선택지 1" } },
                            { text: { ko: "선택지 2" } },
                        ],
                    })
                )
            )
        ).resolves.toMatchObject({
            success: false,
            message: t("poll.error.published"),
        });
        expect(tx.poll.create).not.toHaveBeenCalled();
    });

    it("saves the post and only the new deadline", async () => {
        await expect(
            saveEvent(pollForm(pollValue({ closesAt: "2099-01-01" })))
        ).resolves.toMatchObject({ success: true, id: 1 });
        expect(tx.poll.update).toHaveBeenCalledWith({
            where: { id: 7 },
            data: { closesAt: new Date("2099-01-01") },
        });
        expect(tx.pollTranslation.deleteMany).not.toHaveBeenCalled();
    });

    it("judges by the row updated in the same transaction, not the earlier read", async () => {
        mocks.ownEvent.mockResolvedValue({
            id: 1,
            status: "pending",
            bannerUrl: null,
            publishedAt: null,
        });
        await expect(
            saveEvent(pollForm(pollValue({ question: { ko: "다른 질문" } })))
        ).resolves.toMatchObject({
            success: false,
            message: t("poll.error.published"),
        });
    });

    it("keeps the usual rules for a post that was never published", async () => {
        tx.communityEvent.update.mockResolvedValue({
            id: 1,
            publishedAt: null,
        });
        await expect(
            saveEvent(pollForm(pollValue({ question: { ko: "다른 질문" } })))
        ).resolves.toMatchObject({ success: true, id: 1 });
        expect(tx.pollTranslation.createMany).toHaveBeenCalledWith({
            data: [{ pollId: 7, locale: "ko", question: "다른 질문" }],
        });
    });
});
