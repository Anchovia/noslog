import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    getSession: vi.fn(),
    createPrivateImageUploadToken: vi.fn(),
    deleteBlobIfOwned: vi.fn(),
    isValidPrivateImageBlob: vi.fn(),
    stripPrivateImageBlobMetadata: vi.fn(),
    claimUploadTokenQuota: vi.fn(),
    releaseUploadTokenQuota: vi.fn(),
    feedbackCreate: vi.fn(),
    feedbackCount: vi.fn(),
    feedbackFindFirst: vi.fn(),
    lock: vi.fn(),
    revalidatePath: vi.fn(),
    logServerError: vi.fn(),
    session: { id: 2 as number | undefined },
}));

vi.mock("@/lib/session", () => ({ default: mocks.getSession }));
vi.mock("@/lib/blob", () => ({
    createPrivateImageUploadToken: mocks.createPrivateImageUploadToken,
    deleteBlobIfOwned: mocks.deleteBlobIfOwned,
    isImageContentType: (value: string) => value === "image/png",
    isValidPrivateImageBlob: mocks.isValidPrivateImageBlob,
    stripPrivateImageBlobMetadata: mocks.stripPrivateImageBlobMetadata,
}));
vi.mock("@/lib/upload-rate-limit", () => ({
    claimUploadTokenQuota: mocks.claimUploadTokenQuota,
    getUploadLimitMessage: () =>
        "이미지는 한 시간에 최대 10회까지 업로드할 수 있습니다.",
    releaseUploadTokenQuota: mocks.releaseUploadTokenQuota,
}));
vi.mock("@/lib/db", () => {
    const tx = {
        $executeRaw: mocks.lock,
        feedbackReport: {
            count: mocks.feedbackCount,
            create: mocks.feedbackCreate,
        },
    };
    return {
        default: {
            $transaction: (run: (client: typeof tx) => unknown) => run(tx),
            feedbackReport: { findFirst: mocks.feedbackFindFirst },
        },
    };
});
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/observability/server", () => ({
    logServerError: mocks.logServerError,
}));

import {
    discardFeedbackImage,
    requestFeedbackImageUpload,
    submitFeedbackReport,
} from "@/app/(site)/(home)/feedback-actions";

const feedbackImage =
    "https://store.private.blob.vercel-storage.com/feedback/2/report.png";

function feedbackForm(
    content = "충분한 길이의 제보 내용입니다.",
    imageUrl = "",
    locale = "ko",
    category = "bug"
) {
    const formData = new FormData();
    formData.set("category", category);
    formData.set("content", content);
    formData.set("imageUrl", imageUrl);
    formData.set("locale", locale);
    return formData;
}

describe("피드백 제보 액션", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.session.id = 2;
        mocks.getSession.mockResolvedValue(mocks.session);
        mocks.feedbackFindFirst.mockResolvedValue(null);
        mocks.createPrivateImageUploadToken.mockResolvedValue({
            pathname: "feedback/2/report.png",
            token: "upload-token",
        });
        mocks.deleteBlobIfOwned.mockResolvedValue(undefined);
        mocks.isValidPrivateImageBlob.mockResolvedValue(true);
        mocks.claimUploadTokenQuota.mockResolvedValue({
            allowed: true,
            grantId: 10,
        });
        mocks.releaseUploadTokenQuota.mockResolvedValue(undefined);
        mocks.feedbackCreate.mockResolvedValue({ id: 1 });
        mocks.feedbackCount.mockResolvedValue(0);
    });

    it("피드백 전용 할당량을 소비한 뒤 비공개 업로드 토큰을 발급한다", async () => {
        await expect(
            requestFeedbackImageUpload("image/png", "ko")
        ).resolves.toEqual({
            success: true,
            message: "",
            pathname: "feedback/2/report.png",
            token: "upload-token",
        });
        expect(mocks.claimUploadTokenQuota).toHaveBeenCalledWith(
            2,
            "feedback-image"
        );
    });

    it("업로드 한도를 초과하면 토큰을 발급하지 않는다", async () => {
        mocks.claimUploadTokenQuota.mockResolvedValue({
            allowed: false,
            grantId: null,
        });

        await expect(
            requestFeedbackImageUpload("image/png", "ko")
        ).resolves.toEqual({
            success: false,
            message: "이미지는 한 시간에 최대 10회까지 업로드할 수 있습니다.",
        });
        expect(mocks.createPrivateImageUploadToken).not.toHaveBeenCalled();
    });

    it("토큰 생성 실패 시 할당량을 반환하고 오류를 기록한다", async () => {
        const error = new Error("blob unavailable");
        mocks.createPrivateImageUploadToken.mockRejectedValue(error);

        await expect(
            requestFeedbackImageUpload("image/png", "ko")
        ).resolves.toEqual({
            success: false,
            message: "이미지 업로드 요청을 처리하지 못했습니다.",
        });
        expect(mocks.releaseUploadTokenQuota).toHaveBeenCalledWith(2, 10);
        expect(mocks.logServerError).toHaveBeenCalledWith(error, {
            event: "feedback.image-upload.request.failed",
            routePath: "/",
            routeType: "action",
        });
    });

    it("비로그인 사용자의 제보를 거부한다", async () => {
        mocks.getSession.mockResolvedValue({});

        await expect(submitFeedbackReport(feedbackForm())).resolves.toEqual({
            success: false,
            message: "로그인이 필요합니다.",
        });
        expect(mocks.feedbackCreate).not.toHaveBeenCalled();
    });

    it("서버 검증 오류를 현재 언어의 필드 오류로 반환한다", async () => {
        await expect(
            submitFeedbackReport(feedbackForm("   ", "", "en"))
        ).resolves.toEqual({
            success: false,
            message: "Enter some details",
            fieldErrors: {
                content: ["Enter some details"],
            },
        });
        expect(mocks.feedbackCreate).not.toHaveBeenCalled();
    });

    it("검증 실패한 제보가 소유한 첨부 이미지를 정리한다", async () => {
        await submitFeedbackReport(feedbackForm("   ", feedbackImage));

        expect(mocks.isValidPrivateImageBlob).toHaveBeenCalledWith(
            feedbackImage,
            "feedback/2/report"
        );
        expect(mocks.deleteBlobIfOwned).toHaveBeenCalledWith(feedbackImage);
    });

    it("잘못된 첨부 주소를 첨부 필드 오류로 반환한다", async () => {
        mocks.isValidPrivateImageBlob.mockResolvedValue(false);

        await expect(
            submitFeedbackReport(feedbackForm(undefined, "not-a-url", "en"))
        ).resolves.toEqual({
            success: false,
            message: "This attachment is not allowed.",
            fieldErrors: {
                imageUrl: ["This attachment is not allowed."],
            },
        });
        expect(mocks.feedbackCreate).not.toHaveBeenCalled();
        expect(mocks.deleteBlobIfOwned).not.toHaveBeenCalled();
    });

    it("허용되지 않은 첨부 주소는 저장하지 않는다", async () => {
        mocks.isValidPrivateImageBlob.mockResolvedValue(false);

        await expect(
            submitFeedbackReport(feedbackForm(undefined, feedbackImage))
        ).resolves.toEqual({
            success: false,
            message: "허용되지 않은 첨부 이미지입니다.",
        });
        expect(mocks.feedbackCreate).not.toHaveBeenCalled();
    });

    it("정규화한 제보를 저장하고 관리자 경로를 갱신한다", async () => {
        await expect(
            submitFeedbackReport(
                feedbackForm(
                    "  충분한 길이의 제보 내용입니다.  ",
                    feedbackImage
                )
            )
        ).resolves.toEqual({
            success: true,
            message: "제보를 접수했습니다.",
        });
        expect(mocks.feedbackCreate).toHaveBeenCalledWith({
            data: {
                category: "bug",
                content: "충분한 길이의 제보 내용입니다.",
                imageUrl: feedbackImage,
                userId: 2,
            },
        });
        expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin");
        expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/feedback");
    });

    it("제보를 저장하기 전에 첨부 이미지의 촬영 정보를 지운다", async () => {
        await submitFeedbackReport(feedbackForm(undefined, feedbackImage));

        expect(mocks.stripPrivateImageBlobMetadata).toHaveBeenCalledWith(
            feedbackImage
        );
        expect(
            mocks.stripPrivateImageBlobMetadata.mock.invocationCallOrder[0]
        ).toBeLessThan(mocks.feedbackCreate.mock.invocationCallOrder[0]);
    });

    it("첨부 이미지가 없으면 촬영 정보 지우기를 부르지 않는다", async () => {
        await submitFeedbackReport(feedbackForm());

        expect(mocks.stripPrivateImageBlobMetadata).not.toHaveBeenCalled();
        expect(mocks.feedbackCreate).toHaveBeenCalledTimes(1);
    });

    it("촬영 정보를 지우지 못하면 제보를 저장하지 않고 첨부 이미지를 지운다", async () => {
        const error = new Error("corrupt image");
        mocks.stripPrivateImageBlobMetadata.mockRejectedValueOnce(error);

        await expect(
            submitFeedbackReport(feedbackForm(undefined, feedbackImage))
        ).resolves.toEqual({
            success: false,
            message: "제보를 접수하지 못했습니다.",
        });
        expect(mocks.feedbackCreate).not.toHaveBeenCalled();
        expect(mocks.deleteBlobIfOwned).toHaveBeenCalledWith(feedbackImage);
        expect(mocks.logServerError).toHaveBeenCalledWith(error, {
            event: "feedback.report.submit.failed",
            routePath: "/",
            routeType: "action",
        });
    });

    it("DB 저장 실패 시 첨부 이미지를 정리하고 오류를 기록한다", async () => {
        const error = new Error("database unavailable");
        mocks.feedbackCreate.mockRejectedValue(error);

        await expect(
            submitFeedbackReport(feedbackForm(undefined, feedbackImage))
        ).resolves.toEqual({
            success: false,
            message: "제보를 접수하지 못했습니다.",
        });
        expect(mocks.deleteBlobIfOwned).toHaveBeenCalledWith(feedbackImage);
        expect(mocks.logServerError).toHaveBeenCalledWith(error, {
            event: "feedback.report.submit.failed",
            routePath: "/",
            routeType: "action",
        });
    });

    it("오락실 제보를 빼고 최근 24시간 제보를 사람마다 잠근 채 센다", async () => {
        vi.useFakeTimers({ now: new Date("2026-10-29T12:00:00.000Z") });
        try {
            mocks.feedbackCount.mockResolvedValue(9);
            expect((await submitFeedbackReport(feedbackForm())).success).toBe(
                true
            );
            expect(mocks.lock.mock.calls[0].slice(1)).toEqual([
                "feedback-report:2",
            ]);
            expect(mocks.feedbackCount).toHaveBeenCalledWith({
                where: {
                    userId: 2,
                    arcadeReportType: null,
                    createdAt: { gte: new Date("2026-10-28T12:00:00.000Z") },
                },
            });
        } finally {
            vi.useRealTimers();
        }
    });

    it("하루 10건을 넘기면 저장하지 않고 첨부 이미지를 정리한다", async () => {
        mocks.feedbackCount.mockResolvedValue(10);

        await expect(
            submitFeedbackReport(feedbackForm(undefined, feedbackImage))
        ).resolves.toEqual({
            success: false,
            message:
                "오늘 보낼 수 있는 제보를 모두 보냈습니다. 내일 다시 보내 주세요.",
        });
        expect(mocks.feedbackCreate).not.toHaveBeenCalled();
        expect(mocks.revalidatePath).not.toHaveBeenCalled();
        expect(mocks.deleteBlobIfOwned).toHaveBeenCalledWith(feedbackImage);
    });

    it("현재 사용자가 소유한 임시 이미지만 폐기한다", async () => {
        await discardFeedbackImage(feedbackImage);

        expect(mocks.isValidPrivateImageBlob).toHaveBeenCalledWith(
            feedbackImage,
            "feedback/2/report"
        );
        expect(mocks.deleteBlobIfOwned).toHaveBeenCalledWith(feedbackImage);
    });

    it("이미 보낸 의견에 붙은 첨부는 폐기 요청이나 다시 보낸 제출로 지우지 않는다", async () => {
        mocks.feedbackFindFirst.mockResolvedValue({ id: 5 });

        await discardFeedbackImage(feedbackImage);
        expect(mocks.feedbackFindFirst).toHaveBeenCalledWith({
            where: { userId: 2, imageUrl: feedbackImage },
            select: { id: true },
        });

        mocks.feedbackCount.mockResolvedValue(10);
        await submitFeedbackReport(feedbackForm(undefined, feedbackImage));
        await submitFeedbackReport(feedbackForm("짧음", feedbackImage));

        expect(mocks.deleteBlobIfOwned).not.toHaveBeenCalled();
    });
});
