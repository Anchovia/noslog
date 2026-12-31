import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    transaction: vi.fn(),
    musicUpdate: vi.fn(),
    musicChartUpdateMany: vi.fn(),
    musicChartFindUnique: vi.fn(),
    musicChartUpdate: vi.fn(),
    constantHistoryCreate: vi.fn(),
    musicTranslationUpdateMany: vi.fn(),
    examFindUnique: vi.fn(),
    examDelete: vi.fn(),
    bingoProgressCount: vi.fn(),
    bingoDelete: vi.fn(),
    examSubmissionFindFirst: vi.fn(),
    examSubmissionFindMany: vi.fn(),
    examSubmissionFindUnique: vi.fn(),
    examSubmissionDelete: vi.fn(),
    examSubmissionUpdateMany: vi.fn(),
    examAchievementUpsert: vi.fn(),
    examAchievementDeleteMany: vi.fn(),
    updateTag: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn(),
    deleteBlobIfOwned: vi.fn(),
    addToTierLists: vi.fn(),
    refreshTierLists: vi.fn(),
}));

const transactionClient = {
    musicChart: { update: mocks.musicChartUpdate },
    chartLevelConstantHistory: { create: mocks.constantHistoryCreate },
    examSubmission: {
        updateMany: mocks.examSubmissionUpdateMany,
        delete: mocks.examSubmissionDelete,
    },
    examAchievement: {
        upsert: mocks.examAchievementUpsert,
        deleteMany: mocks.examAchievementDeleteMany,
    },
};

vi.mock("@/lib/admin", () => ({
    requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/lib/db", () => ({
    default: {
        $transaction: mocks.transaction,
        music: { update: mocks.musicUpdate },
        musicChart: {
            updateMany: mocks.musicChartUpdateMany,
            findUnique: mocks.musicChartFindUnique,
        },
        musicTranslation: {
            updateMany: mocks.musicTranslationUpdateMany,
        },
        exam: {
            findUnique: mocks.examFindUnique,
            delete: mocks.examDelete,
        },
        bingoCellProgress: { count: mocks.bingoProgressCount },
        bingo: { delete: mocks.bingoDelete },
        examSubmission: {
            findFirst: mocks.examSubmissionFindFirst,
            findMany: mocks.examSubmissionFindMany,
            findUnique: mocks.examSubmissionFindUnique,
            delete: mocks.examSubmissionDelete,
        },
    },
}));

vi.mock("@/features/tiers/server/tier-auto-entry", () => ({
    addChartsToCurrentTierLists: mocks.addToTierLists,
    refreshTierListsAfterAutoEntry: mocks.refreshTierLists,
}));

vi.mock("@/lib/blob", () => ({
    deleteBlobIfOwned: mocks.deleteBlobIfOwned,
}));

vi.mock("next/cache", () => ({
    updateTag: mocks.updateTag,
    revalidatePath: mocks.revalidatePath,
}));

vi.mock("next/navigation", () => ({
    redirect: mocks.redirect,
}));

import { deleteExam } from "@/app/admin/exams/actions";
import {
    approveMusicTranslation,
    saveChartMetadata,
    saveMusicMetadata,
} from "@/app/admin/music/actions";
import { deleteBingo } from "@/app/admin/bingos/actions";
import {
    deleteExamSubmission,
    reviewExamSubmission,
} from "@/app/admin/submissions/actions";
import { listExamSubmissions } from "@/features/exams/server/exam-submission-admin-service";
import { toFormData } from "./helpers/form-data";

describe("관리자 액션", () => {
    beforeEach(() => {
        mocks.requireAdmin.mockResolvedValue({ id: 1, role: "admin" });
        mocks.musicUpdate.mockResolvedValue({ id: 1 });
        mocks.musicChartUpdateMany.mockResolvedValue({ count: 4 });
        mocks.musicChartUpdate.mockResolvedValue({ id: 10 });
        mocks.constantHistoryCreate.mockResolvedValue({ id: 1 });
        mocks.musicTranslationUpdateMany.mockResolvedValue({ count: 1 });
        mocks.examDelete.mockResolvedValue({ id: 30 });
        mocks.bingoDelete.mockResolvedValue({ id: 40 });
        mocks.examSubmissionUpdateMany.mockResolvedValue({ count: 1 });
        mocks.examSubmissionFindMany.mockResolvedValue([]);
        mocks.examSubmissionDelete.mockResolvedValue({ id: 50 });
        mocks.examAchievementUpsert.mockResolvedValue({ id: 60 });
        mocks.examAchievementDeleteMany.mockResolvedValue({ count: 0 });
        mocks.transaction.mockImplementation(async (input) => {
            if (typeof input === "function") {
                return input(transactionClient);
            }
            return Promise.all(input);
        });
    });

    it("관리자 인증에 실패하면 DB를 수정하지 않는다", async () => {
        mocks.requireAdmin.mockRejectedValueOnce(new Error("forbidden"));
        const formData = toFormData({ musicIndex: "test-music" });

        await expect(saveMusicMetadata(formData)).rejects.toThrow("forbidden");
        expect(mocks.musicUpdate).not.toHaveBeenCalled();
    });

    it("악곡 공통 정보를 저장하고 관련 캐시를 갱신한다", async () => {
        const formData = new FormData();
        formData.set("musicIndex", "test-music");
        formData.set("description", "악곡 설명");
        formData.set("bpmMin", "120.4");
        formData.set("bpmMax", "180.6");
        formData.set("durationSeconds", "125.7");

        await expect(saveMusicMetadata(formData)).resolves.toEqual({
            success: true,
            message: "악곡 공통 정보를 저장했습니다.",
        });

        expect(mocks.musicUpdate).toHaveBeenCalledWith({
            where: { index: "test-music" },
            data: { description: "악곡 설명" },
        });
        expect(mocks.musicChartUpdateMany).toHaveBeenCalledWith({
            where: { musicIdx: "test-music" },
            data: { bpmMin: 120, bpmMax: 181, durationSeconds: 126 },
        });
        expect(mocks.updateTag).toHaveBeenCalledWith("music-catalog");
        expect(mocks.updateTag).toHaveBeenCalledWith("music-details");
    });

    it("잘못된 악곡 공통 정보는 DB에 저장하지 않는다", async () => {
        const formData = toFormData({ musicIndex: "test-music", bpmMin: "0" });

        await expect(saveMusicMetadata(formData)).resolves.toMatchObject({
            success: false,
            fieldErrors: {
                bpmMin: ["최소 BPM을 1 이상으로 입력해주세요."],
            },
        });
        expect(mocks.musicUpdate).not.toHaveBeenCalled();
        expect(mocks.musicChartUpdateMany).not.toHaveBeenCalled();
    });

    it("채보 저장 시 레벨 상수 변경 이력을 생성한다", async () => {
        mocks.musicChartFindUnique.mockResolvedValue({
            levelConstant: 11,
            difficulty: "Expert",
            musicIdx: "test-music",
        });
        const formData = new FormData();
        formData.set("chartId", "10");
        formData.set("musicIndex", "test-music");
        formData.set("levelConstant", "11.2");
        formData.set("noteCount", "1000");
        formData.set("releasedAt", "2026-07-17");

        await expect(saveChartMetadata(formData)).resolves.toEqual({
            success: true,
            message: "채보 정보를 저장했습니다.",
        });

        expect(mocks.musicChartUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({
                levelConstant: 11.2,
                noteCount: 1000,
                releasedAt: new Date("2026-07-17T00:00:00.000Z"),
            }),
        });
        expect(mocks.constantHistoryCreate).toHaveBeenCalledWith({
            data: { chartId: 10, value: 11.2 },
        });
        // 이미 있던 상수를 바꾸면 서열표 자리를 건드리지 않습니다.
        expect(mocks.addToTierLists).not.toHaveBeenCalled();
    });

    it("비어 있던 상수를 처음 채우면 서열표에 넣는다", async () => {
        mocks.musicChartFindUnique.mockResolvedValue({
            levelConstant: null,
            difficulty: "Real",
            musicIdx: "test-music",
        });
        mocks.addToTierLists.mockResolvedValue([1, 6]);

        await saveChartMetadata(
            toFormData({
                chartId: "10",
                musicIndex: "test-music",
                levelConstant: "13.2",
            })
        );

        expect(mocks.addToTierLists).toHaveBeenCalledWith(transactionClient, [
            { id: 10, levelConstant: 13.2 },
        ]);
        expect(mocks.refreshTierLists).toHaveBeenCalledWith([1, 6]);
    });

    it("다른 악곡의 채보는 수정하지 않는다", async () => {
        mocks.musicChartFindUnique.mockResolvedValue({
            levelConstant: 11,
            difficulty: "Expert",
            musicIdx: "other-music",
        });
        const formData = new FormData();
        formData.set("chartId", "10");
        formData.set("musicIndex", "test-music");

        await expect(saveChartMetadata(formData)).resolves.toEqual({
            success: false,
            message: "저장할 채보를 찾을 수 없습니다.",
        });
        expect(mocks.musicChartUpdate).not.toHaveBeenCalled();
    });

    it("초안 번역을 승인하고 번역 캐시를 갱신한다", async () => {
        const formData = toFormData({ musicIndex: "test-music", locale: "en" });

        await expect(approveMusicTranslation(formData)).resolves.toEqual({
            success: true,
            message: "악곡 번역을 승인했습니다.",
        });

        expect(mocks.musicTranslationUpdateMany).toHaveBeenCalledWith({
            where: {
                musicIndex: "test-music",
                locale: "en",
                status: "draft",
            },
            data: {
                status: "approved",
                reviewedAt: expect.any(Date),
            },
        });
        expect(mocks.updateTag).toHaveBeenCalledWith("music-catalog");
        expect(mocks.updateTag).toHaveBeenCalledWith("music-details");
    });

    it("인증 이력이 있는 검정은 삭제하지 않는다", async () => {
        mocks.examFindUnique.mockResolvedValue({
            _count: { submissions: 1, achievements: 0 },
        });

        const result = await deleteExam(30);

        expect(result).toEqual({
            success: false,
            message: "인증 이력이 있는 검정은 삭제할 수 없습니다.",
        });
        expect(mocks.examDelete).not.toHaveBeenCalled();
    });

    it("인증 이력이 없는 검정을 삭제하고 캐시를 갱신한다", async () => {
        mocks.examFindUnique.mockResolvedValue({
            _count: { submissions: 0, achievements: 0 },
        });

        await expect(deleteExam(30)).resolves.toEqual({
            success: true,
            message: "검정을 삭제했습니다.",
        });
        expect(mocks.examDelete).toHaveBeenCalledWith({ where: { id: 30 } });
        expect(mocks.updateTag).toHaveBeenCalledWith("exams");
    });

    it("진행 기록이 있는 빙고는 삭제하지 않는다", async () => {
        mocks.bingoProgressCount.mockResolvedValue(1);
        const result = await deleteBingo(toFormData({ id: "40" }));

        expect(result).toEqual({
            success: false,
            message: "진행 기록이 있는 빙고는 삭제할 수 없습니다.",
        });
        expect(mocks.bingoDelete).not.toHaveBeenCalled();
    });

    it("진행 기록이 없는 빙고를 삭제하고 캐시를 갱신한다", async () => {
        mocks.bingoProgressCount.mockResolvedValue(0);
        const result = await deleteBingo(toFormData({ id: "40" }));

        expect(result).toEqual({
            success: true,
            message: "빙고를 삭제했습니다.",
        });
        expect(mocks.bingoDelete).toHaveBeenCalledWith({ where: { id: 40 } });
        expect(mocks.updateTag).toHaveBeenCalledWith("bingos");
    });

    it("대기 상태가 아닌 검정 제출은 다시 심사하지 않는다", async () => {
        mocks.examSubmissionFindFirst.mockResolvedValue(null);
        const formData = toFormData({ submissionId: "50", status: "approved" });

        await expect(reviewExamSubmission(formData)).resolves.toEqual({
            success: false,
            message: "대기 중인 검정 인증을 찾을 수 없습니다.",
        });

        expect(mocks.examSubmissionFindFirst).toHaveBeenCalledWith({
            where: { id: 50, status: "pending" },
            select: { id: true, userId: true, examId: true },
        });
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("관리자 심사 목록에 비공개 Blob URL 대신 이미지 존재 여부만 전달한다", async () => {
        mocks.examSubmissionFindMany.mockResolvedValue([
            {
                id: 50,
                status: "pending",
                reviewNote: null,
                submittedAt: new Date("2026-09-03T00:00:00.000Z"),
                proofImageUrl:
                    "https://store.private.blob.vercel-storage.com/proof.jpg",
                userId: 2,
                user: { nostalgiaName: "NOSTALGIA", username: "user" },
                exam: { title: "Basic 10급" },
            },
        ]);

        await expect(listExamSubmissions("pending")).resolves.toEqual([
            {
                id: 50,
                status: "pending",
                reviewerNote: null,
                submittedAt: "2026-09-03T00:00:00.000Z",
                hasProofImage: true,
                userName: "NOSTALGIA",
                examTitle: "Basic 10급",
            },
        ]);
    });

    it("지원하지 않는 검정 심사 결과를 필드 오류로 반환한다", async () => {
        const formData = toFormData({ submissionId: "50", status: "pending" });

        await expect(reviewExamSubmission(formData)).resolves.toEqual({
            success: false,
            message: "심사 결과를 확인해주세요.",
            fieldErrors: {
                status: ["심사 결과를 확인해주세요."],
            },
        });
        expect(mocks.examSubmissionFindFirst).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("대기 중인 검정 제출을 승인하고 합격 이력을 생성한다", async () => {
        mocks.examSubmissionFindFirst.mockResolvedValue({
            id: 50,
            userId: 2,
            examId: 30,
        });
        const formData = toFormData({ submissionId: "50", status: "approved" });

        await expect(reviewExamSubmission(formData)).resolves.toEqual({
            success: true,
            message: "검정 인증을 승인했습니다.",
            status: "approved",
        });

        expect(mocks.examSubmissionUpdateMany).toHaveBeenCalledWith({
            where: { id: 50, status: "pending" },
            data: expect.objectContaining({ status: "approved" }),
        });
        expect(mocks.examAchievementUpsert).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { userId_examId: { userId: 2, examId: 30 } },
            })
        );
    });

    it("다른 운영자가 먼저 처리한 제출은 합격 이력을 건드리지 않는다(D5)", async () => {
        mocks.examSubmissionFindFirst.mockResolvedValue({
            id: 50,
            userId: 2,
            examId: 30,
        });
        mocks.examSubmissionUpdateMany.mockResolvedValue({ count: 0 });
        const formData = toFormData({ submissionId: "50", status: "approved" });

        await expect(reviewExamSubmission(formData)).resolves.toEqual({
            success: false,
            message: "대기 중인 검정 인증을 찾을 수 없습니다.",
        });
        expect(mocks.examAchievementUpsert).not.toHaveBeenCalled();
    });

    it("대기 중인 검정 제출을 반려하고 연결된 합격 이력을 제거한다", async () => {
        mocks.examSubmissionFindFirst.mockResolvedValue({
            id: 50,
            userId: 2,
            examId: 30,
        });
        const formData = new FormData();
        formData.set("submissionId", "50");
        formData.set("status", "rejected");
        formData.set("reviewerNote", "증빙을 확인해주세요.");

        await expect(reviewExamSubmission(formData)).resolves.toEqual({
            success: true,
            message: "검정 인증을 반려했습니다.",
            status: "rejected",
        });
        expect(mocks.examSubmissionUpdateMany).toHaveBeenCalledWith({
            where: { id: 50, status: "pending" },
            data: expect.objectContaining({
                status: "rejected",
                reviewNote: "증빙을 확인해주세요.",
            }),
        });
        expect(mocks.examAchievementDeleteMany).toHaveBeenCalledWith({
            where: { submissionId: 50 },
        });
    });

    it("검정 제출과 연결된 합격 이력을 함께 삭제한 뒤 Blob을 정리한다", async () => {
        mocks.examSubmissionFindUnique.mockResolvedValue({
            id: 50,
            userId: 7,
            proofImageUrl:
                "https://store.public.blob.vercel-storage.com/proof.jpg",
        });
        const formData = toFormData({ submissionId: "50" });

        await expect(deleteExamSubmission(formData)).resolves.toEqual({
            success: true,
            message: "검정 인증을 삭제했습니다.",
        });

        expect(mocks.examAchievementDeleteMany).toHaveBeenCalledWith({
            where: { submissionId: 50 },
        });
        expect(mocks.examSubmissionDelete).toHaveBeenCalledWith({
            where: { id: 50 },
        });
        expect(mocks.deleteBlobIfOwned).toHaveBeenCalledWith(
            "https://store.public.blob.vercel-storage.com/proof.jpg"
        );
        expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/submissions");
        expect(mocks.revalidatePath).toHaveBeenCalledWith("/exams");
        // 합격 기록이 지워졌으니 그 사람의 프로필과 랭킹도 새로 그립니다.
        expect(mocks.updateTag).toHaveBeenCalledWith("user-profile-7");
        expect(mocks.updateTag).toHaveBeenCalledWith("user-rankings");
    });
});
