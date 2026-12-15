import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    createRequest,
    createRequestWithHeaders,
    origin,
    requestBody,
    resetSyncMocks,
    validToken,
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

    it("허용되지 않은 Origin 요청을 거부한다", async () => {
        const response = await POST(
            createRequest(requestBody(), "https://example.com")
        );

        expect(response.status).toBe(403);
        expect(mocks.verifySyncToken).not.toHaveBeenCalled();
    });

    it("JSON이 아닌 요청을 거부한다", async () => {
        const response = await POST(
            createRequestWithHeaders(requestBody(), {
                "Content-Type": "text/plain",
            })
        );

        expect(response.status).toBe(415);
        expect(mocks.verifySyncToken).not.toHaveBeenCalled();
    });

    it("허용 크기를 초과한 요청을 본문 파싱 전에 거부한다", async () => {
        const response = await POST(
            createRequestWithHeaders(requestBody(), {
                "Content-Type": "application/json",
                "Content-Length": String(8 * 1024 * 1024 + 1),
            })
        );

        expect(response.status).toBe(413);
        expect(mocks.verifySyncToken).not.toHaveBeenCalled();
    });

    it("Content-Length 가 없어도 실제 본문이 상한을 넘으면 검증 전에 거부한다", async () => {
        const body = requestBody();
        body.recentData.data.player.name = "x".repeat(8 * 1024 * 1024);
        const request = createRequest(body);
        expect(request.headers.get("content-length")).toBeNull();

        const response = await POST(request);

        expect(response.status).toBe(413);
        expect(mocks.verifySyncToken).not.toHaveBeenCalled();
    });

    it("허용 개수를 초과한 최근 기록 배열을 거부한다", async () => {
        const body = requestBody();
        const history = body.recentData.data.player.history_list.history;
        body.recentData.data.player.history_list.history = Array.from(
            { length: 101 },
            () => history[0]
        );

        const response = await POST(createRequest(body));

        expect(response.status).toBe(400);
        expect(mocks.userFindUnique).not.toHaveBeenCalled();
    });

    it("토큰 서명이 틀리면 본문을 검사하지 않고 거부한다", async () => {
        mocks.verifySyncToken.mockReturnValue({ status: "invalid" });
        const body = requestBody();
        const history = body.recentData.data.player.history_list.history;
        body.recentData.data.player.history_list.history = Array.from(
            { length: 101 },
            () => history[0]
        );

        const response = await POST(createRequest(body));

        expect(response.status).toBe(401);
    });

    it("토큰 칸이 없는 본문은 서명을 보지 않고 거부한다", async () => {
        const response = await POST(
            createRequest({ ...requestBody(), token: undefined })
        );

        expect(response.status).toBe(400);
        expect(mocks.verifySyncToken).not.toHaveBeenCalled();
    });

    it("잘못된 연동 토큰을 거부한다", async () => {
        mocks.verifySyncToken.mockReturnValue({ status: "invalid" });

        const response = await POST(createRequest(requestBody()));
        const data = await response.json();

        expect(response.status).toBe(401);
        expect(data.message).toBe("동기화 토큰이 올바르지 않습니다.");
    });

    it("선택한 언어로 동기화 API 결과를 반환한다", async () => {
        mocks.verifySyncToken.mockReturnValue({ status: "invalid" });

        const response = await POST(createRequest(requestBody(), origin, "en"));
        const data = await response.json();

        expect(response.status).toBe(401);
        expect(data.message).toBe("The sync token is invalid.");
    });

    it("만료된 연동 토큰은 사용자를 읽지 않고 만료 문구로 거부한다", async () => {
        mocks.verifySyncToken.mockReturnValue({ status: "expired" });

        const response = await POST(createRequest(requestBody()));
        const data = await response.json();

        expect(response.status).toBe(401);
        expect(data.message).toBe(
            "동기화 토큰이 만료되었습니다. 다시 등록해주세요."
        );
        expect(mocks.userFindUnique).not.toHaveBeenCalled();
        expect(mocks.dataSyncCreate).not.toHaveBeenCalled();
    });

    it("관리자 토큰은 사용자 행을 읽은 뒤 발급 30일로 만료한다", async () => {
        mocks.verifySyncToken.mockReturnValue(validToken(30));
        mocks.userFindUnique.mockResolvedValue({
            id: 1,
            syncTokenVersion: 0,
            role: "admin",
            stats: { gradeBasic: 1000, gradeRecital: null },
        });

        const response = await POST(createRequest(requestBody(), origin, "ja"));
        const data = await response.json();

        expect(response.status).toBe(401);
        expect(data.message).toBe(
            "同期トークンの期限が切れました。再登録してください。"
        );
        expect(mocks.dataSyncCreate).not.toHaveBeenCalled();
    });

    it("일반 사용자 토큰은 발급 30일이 지나도 받는다", async () => {
        mocks.verifySyncToken.mockReturnValue(validToken(31));

        const response = await POST(createRequest(requestBody()));

        expect(response.status).toBe(200);
        expect(mocks.dataSyncCreate).toHaveBeenCalledOnce();
    });

    it("이미 처리 중인 사용자의 중복 동기화를 거부한다", async () => {
        mocks.dataSyncFindFirst.mockResolvedValue({
            id: 9,
            status: "processing",
            startedAt: new Date(),
        });

        const response = await POST(createRequest(requestBody()));
        const data = await response.json();

        expect(response.status).toBe(409);
        expect(data.message).toContain("이미 동기화를 처리하고 있습니다");
        expect(mocks.dataSyncCreate).not.toHaveBeenCalled();
        expect(mocks.updatePlayerProfile).not.toHaveBeenCalled();
    });

    it("사용자별 동기화 잠금 키를 PostgreSQL integer로 고정한다", async () => {
        await POST(createRequest(requestBody()));

        const [queryParts, userId] = mocks.executeRaw.mock.calls[0];

        expect(queryParts.join("?")).toContain(
            "pg_advisory_xact_lock(73051, ?::integer)"
        );
        expect(userId).toBe(1);
    });

    it("30초 안에 반복된 동기화 요청을 제한한다", async () => {
        mocks.dataSyncFindFirst.mockResolvedValue({
            id: 9,
            status: "completed",
            startedAt: new Date(),
        });

        const response = await POST(createRequest(requestBody()));

        expect(response.status).toBe(429);
        expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
        expect(mocks.dataSyncCreate).not.toHaveBeenCalled();
    });

    it("쿨다운 중인 요청은 전체 채보를 읽기 전에 돌려보낸다", async () => {
        mocks.dataSyncFindFirst.mockResolvedValue({
            id: 9,
            status: "completed",
            startedAt: new Date(),
        });

        const response = await POST(createRequest(requestBody(true)));

        expect(response.status).toBe(429);
        expect(mocks.musicChartFindMany).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("5분 넘게 멈춘 동기화를 실패 처리하고 새 요청을 시작한다", async () => {
        mocks.dataSyncFindFirst.mockResolvedValue({
            id: 9,
            status: "processing",
            startedAt: new Date(Date.now() - 6 * 60 * 1000),
        });

        const response = await POST(createRequest(requestBody()));

        expect(response.status).toBe(200);
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 9 },
            data: expect.objectContaining({
                status: "failed",
                errorMessage: "동기화 처리 시간이 초과되었습니다.",
            }),
        });
        expect(mocks.dataSyncCreate).toHaveBeenCalledOnce();
    });
});
