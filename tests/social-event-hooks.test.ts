import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    findFirst: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
    queueEventSocial: vi.fn(),
    queueEventSocialRemoval: vi.fn(),
    dispatchSocialAfterResponse: vi.fn(),
    getSession: vi.fn(),
}));

vi.mock("@/lib/admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db", () => {
    const client = {
        communityEvent: {
            findUnique: mocks.findUnique,
            updateMany: mocks.updateMany,
            findFirst: mocks.findFirst,
            delete: mocks.delete,
            count: mocks.count,
        },
        $transaction: (run: (tx: unknown) => unknown) => run(client),
    };
    return { default: client };
});
vi.mock("@/features/social/server/social-publish", () => ({
    queueEventSocial: mocks.queueEventSocial,
    queueEventSocialRemoval: mocks.queueEventSocialRemoval,
    dispatchSocialAfterResponse: mocks.dispatchSocialAfterResponse,
}));
vi.mock("@/lib/session", () => ({ default: mocks.getSession }));
vi.mock("@/lib/observability/server", () => ({ logServerError: vi.fn() }));
vi.mock("@/lib/blob", () => ({
    isValidImageBlob: vi.fn(async () => false),
}));
vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
    unstable_cache: (fn: () => unknown) => fn,
    updateTag: vi.fn(),
}));

import { reviewEvent } from "@/features/events/server/event-admin-service";
import { deleteOwnEvent } from "@/features/events/server/event-service";

const updatedAt = new Date("2026-12-01T00:00:00Z");
function review(decision: string) {
    const formData = new FormData();
    formData.set("id", "3");
    formData.set("updatedAt", updatedAt.toISOString());
    formData.set("decision", decision);
    formData.set("note", decision === "approve" ? "" : "사유");
    return reviewEvent(formData);
}

beforeEach(() => {
    mocks.requireAdmin.mockResolvedValue({ id: 1 });
    mocks.findUnique.mockResolvedValue({
        status: "pending",
        title: "t",
        content: "c",
        startsAt: updatedAt,
        endsAt: updatedAt,
        // 승인은 대표 이미지가 있는 글만 받습니다.
        bannerUrl: "https://example.com/banner.png",
        publishedAt: null,
        publishedBannerUrl: null,
        updatedAt,
    });
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.getSession.mockResolvedValue({ id: 9 });
});

describe("이벤트 검토 · 삭제와 자동 게시", () => {
    it.each(["approve", "reject"])(
        "%s 는 저장과 같은 트랜잭션에서 자동 게시 줄을 넣고 바로 보내 본다",
        async (decision) => {
            expect((await review(decision)).success).toBe(true);
            expect(mocks.queueEventSocial).toHaveBeenCalledWith(
                expect.anything(),
                3
            );
            expect(mocks.dispatchSocialAfterResponse).toHaveBeenCalledTimes(1);
        }
    );

    it("수정 요청은 공개판이 그대로라 밖에 알리지 않는다", async () => {
        expect((await review("requestChanges")).success).toBe(true);
        expect(mocks.queueEventSocial).not.toHaveBeenCalled();
    });

    it("그사이 글이 바뀌어 저장하지 못했으면 알리지 않는다", async () => {
        mocks.updateMany.mockResolvedValue({ count: 0 });
        expect((await review("approve")).success).toBe(false);
        expect(mocks.queueEventSocial).not.toHaveBeenCalled();
        expect(mocks.dispatchSocialAfterResponse).not.toHaveBeenCalled();
    });

    it("작성자가 글을 지우면 올라간 글도 지운다", async () => {
        mocks.findFirst.mockResolvedValue({
            bannerUrl: null,
            publishedBannerUrl: null,
        });
        expect((await deleteOwnEvent(3)).success).toBe(true);
        expect(mocks.delete).toHaveBeenCalledWith({ where: { id: 3 } });
        expect(mocks.queueEventSocialRemoval).toHaveBeenCalledWith(
            expect.anything(),
            3
        );
        expect(mocks.dispatchSocialAfterResponse).toHaveBeenCalledTimes(1);
    });
});
