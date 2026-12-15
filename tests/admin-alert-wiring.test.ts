import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    notify: vi.fn(),
    dataSyncFindFirst: vi.fn(),
    dataSyncUpdate: vi.fn(),
    dataSyncCreate: vi.fn(),
    getSession: vi.fn(),
    feedbackCreate: vi.fn(),
    feedbackCount: vi.fn(),
}));

vi.mock("@/features/social/server/admin-alert", () => ({
    notifyAdminTodo: mocks.notify,
}));
vi.mock("@/lib/session", () => ({ default: mocks.getSession }));
vi.mock("@/lib/blob", () => ({
    isValidPrivateImageBlob: vi.fn(),
    stripPrivateImageBlobMetadata: vi.fn(),
    deleteBlobIfOwned: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/observability/server", () => ({ logServerError: vi.fn() }));
vi.mock("@/lib/db", () => {
    const tx = {
        $executeRaw: vi.fn(),
        dataSync: {
            findFirst: mocks.dataSyncFindFirst,
            update: mocks.dataSyncUpdate,
            create: mocks.dataSyncCreate,
        },
        feedbackReport: {
            count: mocks.feedbackCount,
            create: mocks.feedbackCreate,
        },
    };
    return {
        default: {
            dataSync: { update: mocks.dataSyncUpdate },
            $transaction: (run: (client: typeof tx) => unknown) => run(tx),
        },
    };
});

import { submitFeedbackReport } from "@/app/(site)/(home)/feedback-actions";
import {
    createSyncAttempt,
    failSyncAttempt,
} from "@/features/sync/server/sync-attempt-data";

beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ id: 2 });
    mocks.feedbackCount.mockResolvedValue(0);
    mocks.feedbackCreate.mockResolvedValue({ id: 1 });
    mocks.dataSyncCreate.mockResolvedValue({ id: 50 });
});

function feedbackForm() {
    const data = new FormData();
    data.set("category", "bug");
    data.set("content", "충분한 길이의 제보 내용입니다.");
    data.set("imageUrl", "");
    data.set("locale", "ko");
    return data;
}

describe("운영자 알림을 거는 자리", () => {
    it("피드백이 저장되면 한 번 알린다", async () => {
        await submitFeedbackReport(feedbackForm());
        expect(mocks.notify).toHaveBeenCalledTimes(1);
        expect(mocks.notify).toHaveBeenCalledWith("feedback");
    });

    it("피드백 저장이 실패하면 알리지 않는다", async () => {
        mocks.feedbackCreate.mockRejectedValue(new Error("db down"));
        await submitFeedbackReport(feedbackForm());
        expect(mocks.notify).not.toHaveBeenCalled();
    });

    it("처리 중 실패한 동기화를 기록하면 알린다", async () => {
        await failSyncAttempt(7, 2, "오류");
        expect(mocks.notify).toHaveBeenCalledWith("syncFailed", 2);
    });

    it("처리 시간이 지난 이전 시도를 실패로 닫으면 알리고, 그냥 새 시도면 알리지 않는다", async () => {
        mocks.dataSyncFindFirst.mockResolvedValueOnce({
            id: 3,
            status: "processing",
            startedAt: new Date(Date.now() - 10 * 60 * 1000),
        });
        await createSyncAttempt(1, "recent", 0);
        expect(mocks.notify).toHaveBeenCalledTimes(1);
        expect(mocks.notify).toHaveBeenCalledWith("syncFailed", 1);

        mocks.notify.mockClear();
        mocks.dataSyncFindFirst.mockResolvedValueOnce(null);
        await createSyncAttempt(1, "recent", 0);
        expect(mocks.notify).not.toHaveBeenCalled();
    });
});
