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

function eventForm(submit: boolean, bannerUrl = "") {
    const data = new FormData();
    for (const [key, value] of Object.entries({
        title: "가을 스코어 어택",
        content: "Real 한정",
        startDate: "2099-09-20",
        endDate: "2099-10-03",
        bannerUrl,
        locale: "ko",
        submit: String(submit),
    }))
        data.set(key, value);
    return data;
}

describe("이벤트 글 저장 — 대표 이미지 필수", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.synced.mockResolvedValue({ id: 1 });
        mocks.ownEvent.mockResolvedValue(null);
        tx.communityEvent.create.mockResolvedValue({
            id: 5,
            publishedAt: null,
        });
    });

    it("blocks a review request without a banner and writes nothing", async () => {
        const result = await saveEvent(eventForm(true));
        expect(result).toMatchObject({
            success: false,
            message: t("events.bannerRequired"),
            fieldErrors: { bannerUrl: [t("events.bannerRequired")] },
        });
        expect(tx.communityEvent.create).not.toHaveBeenCalled();
    });

    it("keeps saving a draft without a banner", async () => {
        await expect(saveEvent(eventForm(false))).resolves.toMatchObject({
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
