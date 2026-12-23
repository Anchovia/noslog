import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    adminMfaToken,
    createRequest,
    requestBody,
    resetSyncMocks,
} from "./helpers/sync-api";

const mocks = await vi.hoisted(async () => {
    const { createSyncMocks } = await import("./helpers/sync-api");
    return createSyncMocks();
});

vi.mock("@/lib/bookmarklet", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/lib/bookmarklet")>()),
    verifySyncToken: mocks.verifySyncToken,
}));

vi.mock("@/lib/db", () => ({
    default: {
        $transaction: mocks.transaction,
        user: { findUnique: mocks.userFindUnique },
        dataSync: {
            create: mocks.dataSyncCreate,
            findFirst: mocks.dataSyncFindFirst,
            update: mocks.dataSyncUpdate,
        },
        musicChart: { findMany: mocks.musicChartFindMany },
        playData: { findMany: mocks.playDataFindMany },
    },
}));
vi.mock("@/features/sync/server/update-grade", () => ({
    updateGrade: mocks.updateGrade,
    keepTodayGrade: mocks.keepTodayGrade,
}));
vi.mock("@/features/profile/server/profile-rating-history-service", () => ({
    recordProfileRatings: mocks.recordProfileRatings,
}));
vi.mock("@/features/rankings/server/player-rating-service", () => ({
    refreshUserPlayerRatings: mocks.refreshUserPlayerRatings,
}));
vi.mock("@/features/music/server/catalog-sync", () => ({
    processBemaniCatalogUpdates: mocks.processBemaniCatalogUpdates,
}));
vi.mock("@/features/sync/server/update-player-profile", () => ({
    updatePlayerProfile: mocks.updatePlayerProfile,
}));
vi.mock("@/features/sync/server/update-play-data", () => ({
    updatePlayData: mocks.updatePlayData,
}));
vi.mock("@/features/sync/server/update-recent-best-records", () => ({
    updateRecentBestRecords: mocks.updateRecentBestRecords,
}));
vi.mock("@/features/sync/server/update-recent-play", () => ({
    updateRecentPlay: mocks.updateRecentPlay,
}));
vi.mock("@/features/bingos/server/seed-default-bingos", () => ({
    updateDummy: mocks.updateDummy,
}));
vi.mock("next/cache", () => ({
    revalidateTag: mocks.revalidateTag,
}));
vi.mock("@/features/music/server/jacket-collection-service", () => ({
    getMissingJacketIndexes: mocks.getMissingJacketIndexes,
}));
vi.mock("@/features/achievements/server/achievement-service", () => ({
    evaluateUserAchievements: mocks.evaluateUserAchievements,
}));

import { POST } from "@/app/api/receivePlayerData/route";

describe("POST /api/receivePlayerData", () => {
    beforeEach(() => {
        resetSyncMocks(mocks);
    });

    it("바뀐 기록 · Grd · 업적이 없으면 본인 프로필 캐시만 비운다", async () => {
        const response = await POST(createRequest(requestBody()));
        expect(response.status).toBe(200);
        expect(mocks.revalidateTag.mock.calls).toEqual([
            ["user-profile-1", "max"],
        ]);
    });

    it("Grd 가 바뀌면 전체 랭킹과 모든 프로필의 순위를 비운다", async () => {
        mocks.updateGrade.mockResolvedValue({
            grade_basic: 1001,
            grade_recital: null,
        });
        const response = await POST(createRequest(requestBody()));
        expect(response.status).toBe(200);
        for (const tag of ["user-rankings", "user-profiles"])
            expect(mocks.revalidateTag).toHaveBeenCalledWith(tag, "max");
    });

    it("새 업적을 얻으면 모든 프로필의 달성 인원을 비운다", async () => {
        mocks.evaluateUserAchievements.mockResolvedValueOnce([
            { key: "s-rank", tier: 1 },
        ]);
        const response = await POST(createRequest(requestBody()));
        expect(response.status).toBe(200);
        expect(mocks.revalidateTag).toHaveBeenCalledWith(
            "user-profiles",
            "max"
        );
        expect(mocks.revalidateTag).not.toHaveBeenCalledWith(
            "user-rankings",
            "max"
        );
    });

    it("바뀐 채보가 아주 많으면 채보별 대신 전체 순위 태그 하나로 비운다", async () => {
        mocks.updatePlayData.mockResolvedValue({
            changedRecords: 300,
            changedChartIds: Array.from({ length: 300 }, (_, i) => i + 1),
        });
        const response = await POST(createRequest(requestBody(true)));
        expect(response.status).toBe(200);
        expect(mocks.revalidateTag).toHaveBeenCalledWith(
            "chart-rankings",
            "max"
        );
        expect(mocks.revalidateTag).not.toHaveBeenCalledWith(
            "chart-ranking-1",
            "max"
        );
    });

    it("관리자 전체 연동은 감지한 카탈로그 변경을 즉시 반영한다", async () => {
        mocks.verifySyncToken.mockReturnValue(adminMfaToken());
        mocks.userFindUnique.mockResolvedValue({
            id: 1,
            syncTokenVersion: 0,
            role: "admin",
            stats: { gradeBasic: 1000, gradeRecital: null },
        });
        mocks.processBemaniCatalogUpdates.mockResolvedValue({
            detected: 1,
            pending: 0,
            applied: 1,
        });

        const response = await POST(createRequest(requestBody(true)));
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.catalogUpdates).toEqual({
            detected: 1,
            pending: 0,
            applied: 1,
        });
        expect(mocks.processBemaniCatalogUpdates).toHaveBeenCalledWith(
            requestBody(true).totalData?.data.music,
            true,
            1
        );
        expect(mocks.revalidateTag).toHaveBeenCalledWith(
            "music-catalog",
            "max"
        );
        expect(mocks.revalidateTag).toHaveBeenCalledWith(
            "music-details",
            "max"
        );
        for (const tag of ["bingos", "tier-lists", "exams"])
            expect(mocks.revalidateTag).toHaveBeenCalledWith(tag, "max");
        expect(data.missingJackets).toEqual(["missing-a"]);
    });

    it("상한을 넘어 만들지 않은 곡 후보 수를 경고로 남기고 응답 모양은 그대로 둔다", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        mocks.processBemaniCatalogUpdates.mockResolvedValue({
            detected: 25,
            pending: 20,
            applied: 0,
            overLimit: 5,
        });

        const response = await POST(createRequest(requestBody(true)));
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(warn).toHaveBeenCalledWith(
            "BEMANI catalog candidates over limit",
            { userId: 1, syncId: 10, candidates: 5 }
        );
        expect(data.catalogUpdates).toEqual({
            detected: 25,
            pending: 20,
            applied: 0,
        });
        warn.mockRestore();
    });

    it("2단계 표시가 없는 관리자 토큰은 자기 기록만 올리고 관리자 권한을 쓰지 못한다", async () => {
        mocks.userFindUnique.mockResolvedValue({
            id: 1,
            syncTokenVersion: 0,
            role: "admin",
            stats: { gradeBasic: 1000, gradeRecital: null },
        });

        const response = await POST(createRequest(requestBody(true)));
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(mocks.updatePlayData).toHaveBeenCalled();
        expect(mocks.processBemaniCatalogUpdates).toHaveBeenCalledWith(
            requestBody(true).totalData?.data.music,
            false,
            1
        );
        expect(data).not.toHaveProperty("missingJackets");
    });

    it("자켓 목록 조회가 실패해도 관리자 동기화는 성공으로 끝난다", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        mocks.verifySyncToken.mockReturnValue(adminMfaToken());
        mocks.userFindUnique.mockResolvedValue({
            id: 1,
            syncTokenVersion: 0,
            role: "admin",
            stats: { gradeBasic: 1000, gradeRecital: null },
        });
        mocks.getMissingJacketIndexes.mockRejectedValue(new Error("db down"));

        const response = await POST(createRequest(requestBody(true)));
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.missingJackets).toEqual([]);
    });

    it("처리 실패 시 동기화 실행을 실패 상태로 기록한다", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        mocks.updateRecentPlay.mockRejectedValue(new Error("sync failed"));

        const response = await POST(createRequest(requestBody()));
        const data = await response.json();

        expect(response.status).toBe(500);
        expect(data.message).toBe("데이터 처리 중 오류가 발생했습니다.");
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({
                status: "failed",
                errorMessage: "sync failed",
            }),
        });
    });
});
