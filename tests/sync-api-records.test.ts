import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    createRequest,
    musicSheet,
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
import { getMaxBasicGrade } from "@/lib/music/max-grade";

describe("POST /api/receivePlayerData", () => {
    beforeEach(() => {
        resetSyncMocks(mocks);
    });

    it("최근 기록의 미등록 채보를 제외 안내에 남기고 응답 호환성을 보존한다", async () => {
        mocks.updateRecentPlay.mockResolvedValue({
            insertedPlays: 0,
            skippedCharts: [
                { musicIndex: "unknown", difficulty: "Expert" },
                { musicIndex: "unknown", difficulty: "Expert" },
            ],
        });
        const response = await POST(createRequest(requestBody()));
        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({
            syncScope: "recent",
            insertedPlays: 0,
        });
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({
                status: "completed",
                errorMessage:
                    "DB에 등록되지 않은 채보 1개를 건너뛰었습니다: unknown (Expert)",
            }),
        });
        expect(mocks.updatePlayData).not.toHaveBeenCalled();
    });

    it("최근 기록만 동기화하고 개인 기록·Grd·Rating과 캐시를 갱신한다", async () => {
        mocks.updateRecentBestRecords.mockResolvedValue({
            changedRecords: 1,
            changedChartIds: [21],
        });
        const response = await POST(createRequest(requestBody()));
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.syncScope).toBe("recent");
        expect(data).toMatchObject({
            receivedPlays: 1,
            insertedPlays: 1,
            changedRecords: 1,
        });
        // 북마클릿이 보내는 브로치와 NOS는 받은 뒤 버립니다.
        expect(mocks.updatePlayerProfile).toHaveBeenCalledWith(1, {
            name: "CAROL",
            play_count: 100,
            last: { playtime: "2026-07-17 12:00" },
        });
        expect(mocks.updateRecentPlay).toHaveBeenCalledWith(
            1,
            requestBody().recentData.data.player.history_list.history,
            10,
            // 값 검사용으로 읽은 채보를 저장에도 넘깁니다.
            expect.any(Map)
        );
        expect(mocks.updatePlayData).not.toHaveBeenCalled();
        expect(mocks.updateRecentBestRecords).toHaveBeenCalledWith(1, 10);
        expect(mocks.updateGrade).toHaveBeenCalledWith(1);
        expect(mocks.recordProfileRatings).toHaveBeenCalledWith(1, 10, {
            basic: 100,
        });
        // 랭킹용 저장 레이팅도 이 사람만 다시 셉니다.
        expect(mocks.refreshUserPlayerRatings).toHaveBeenCalledWith(1);
        // 바뀐 채보 하나만 다시 세고 전체 순위, 모든 프로필, 빙고는 그대로 둡니다.
        expect(mocks.revalidateTag).toHaveBeenCalledWith(
            "chart-ranking-21",
            "max"
        );
        expect(mocks.revalidateTag).toHaveBeenCalledWith(
            "user-rankings",
            "max"
        );
        for (const tag of ["chart-rankings", "user-profiles", "bingos"])
            expect(mocks.revalidateTag).not.toHaveBeenCalledWith(tag, "max");
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({
                status: "completed",
                insertedPlays: 1,
                changedRecords: 1,
            }),
        });
        expect(mocks.revalidateTag).toHaveBeenCalledWith(
            "user-profile-1",
            "max"
        );
    });

    it("기록을 반영한 뒤 업적을 판정하고 새 단계 수를 돌려준다", async () => {
        mocks.evaluateUserAchievements.mockResolvedValueOnce([
            { key: "s-rank", tier: 1 },
            { key: "s-rank", tier: 2 },
        ]);
        const response = await POST(createRequest(requestBody()));
        const data = await response.json();
        expect(response.status).toBe(200);
        expect(mocks.evaluateUserAchievements).toHaveBeenCalledWith(1);
        expect(
            mocks.evaluateUserAchievements.mock.invocationCallOrder[0]
        ).toBeGreaterThan(mocks.updateGrade.mock.invocationCallOrder[0]);
        expect(data.newAchievements).toBe(2);
    });

    it("업적 판정이 실패해도 동기화는 완료로 남긴다", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.evaluateUserAchievements.mockRejectedValueOnce(new Error("x"));
        const response = await POST(createRequest(requestBody()));
        const data = await response.json();
        expect(response.status).toBe(200);
        expect(data.newAchievements).toBe(0);
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({ status: "completed" }),
        });
        error.mockRestore();
    });

    it("중복 연동이어도 이전 실패로 빠진 Grd·Rating 계산을 복구한다", async () => {
        const response = await POST(createRequest(requestBody()));
        expect(response.status).toBe(200);
        expect(mocks.updateGrade).toHaveBeenCalledWith(1);
        expect(mocks.recordProfileRatings).toHaveBeenCalledWith(1, 10, {
            basic: 100,
        });
        // 랭킹용 저장 레이팅도 이 사람만 다시 셉니다.
        expect(mocks.refreshUserPlayerRatings).toHaveBeenCalledWith(1);
    });

    it("바뀐 기록이 없고 직전 동기화가 완료됐으면 Grd · 랭킹 레이팅을 다시 세지 않는다", async () => {
        mocks.dataSyncFindFirst.mockResolvedValue({
            id: 9,
            status: "completed",
            startedAt: new Date(Date.now() - 60 * 60 * 1000),
        });
        mocks.updateRecentBestRecords.mockResolvedValueOnce({
            changedRecords: 0,
            changedChartIds: [],
        });
        const response = await POST(createRequest(requestBody()));
        expect(response.status).toBe(200);
        expect(mocks.updateGrade).not.toHaveBeenCalled();
        expect(mocks.refreshUserPlayerRatings).not.toHaveBeenCalled();
        // 그래프 점(레이팅 이력)과 Grd 하루 한 줄은 남깁니다.
        expect(mocks.keepTodayGrade).toHaveBeenCalledWith(1);
        expect(mocks.recordProfileRatings).toHaveBeenCalledWith(1, 10);
    });

    it("최근 기록 병합 실패를 성공으로 표시하지 않는다", async () => {
        mocks.updateRecentBestRecords.mockRejectedValueOnce(
            new Error("projection failed")
        );
        const response = await POST(createRequest(requestBody()));
        expect(response.status).toBe(500);
        expect(mocks.updateGrade).not.toHaveBeenCalled();
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({ status: "failed" }),
            })
        );
    });

    it("응답 내부 상태 메타데이터가 없어도 바깥 성공 상태로 동기화한다", async () => {
        const body = requestBody();
        const playerData = body.playerData.data as unknown as Record<
            string,
            unknown
        >;
        const recentData = body.recentData.data as unknown as Record<
            string,
            unknown
        >;
        delete playerData.status;
        delete playerData.fail_code;
        delete recentData.status;
        delete recentData.fail_code;

        const response = await POST(createRequest(body));

        expect(response.status).toBe(200);
        expect(mocks.updatePlayerProfile).toHaveBeenCalledOnce();
        expect(mocks.updateRecentPlay).toHaveBeenCalledOnce();
    });

    it("플레이어 배열과 단일 악곡 응답을 정규화한다", async () => {
        const body = requestBody(true);
        const playerData = body.playerData.data as unknown as Record<
            string,
            unknown
        >;
        const recentData = body.recentData.data as unknown as Record<
            string,
            unknown
        >;
        const totalData = body.totalData?.data as unknown as Record<
            string,
            unknown
        >;
        playerData.player = [playerData.player];
        recentData.player = [recentData.player];
        totalData.music = (totalData.music as unknown[])[0];

        const response = await POST(createRequest(body));

        expect(response.status).toBe(200);
        expect(mocks.updatePlayerProfile).toHaveBeenCalledOnce();
        expect(mocks.updateRecentPlay).toHaveBeenCalledOnce();
        expect(mocks.updatePlayData).toHaveBeenCalledOnce();
    });

    it("전체 기록 동기화 후 바뀐 채보와 전체 랭킹만 갱신한다", async () => {
        const response = await POST(createRequest(requestBody(true)));
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.syncScope).toBe("full");
        expect(data).toMatchObject({
            receivedPlays: 1,
            insertedPlays: 1,
            changedRecords: 3,
        });
        expect(mocks.processBemaniCatalogUpdates).toHaveBeenCalledWith(
            requestBody(true).totalData?.data.music,
            false,
            1
        );
        expect(mocks.updatePlayData).toHaveBeenCalledWith(
            1,
            requestBody(true).totalData?.data.music,
            10,
            // 곡 목록 반영 뒤 한 번 읽은 채보 지도를 넘깁니다.
            expect.any(Map),
            []
        );
        expect(mocks.updateGrade).toHaveBeenCalledWith(1);
        expect(mocks.updateDummy).toHaveBeenCalledOnce();
        for (const tag of [
            "user-profile-1",
            "chart-ranking-11",
            "chart-ranking-12",
            "chart-ranking-13",
            "user-rankings",
        ]) {
            expect(mocks.revalidateTag).toHaveBeenCalledWith(tag, "max");
        }
        // Grd가 그대로이고 새 업적과 카탈로그 변경이 없으면 전체 순위, 모든 프로필, 빙고의 캐시를 비우지 않습니다.
        for (const tag of ["chart-rankings", "user-profiles", "bingos"])
            expect(mocks.revalidateTag).not.toHaveBeenCalledWith(tag, "max");
        expect(mocks.revalidateTag).not.toHaveBeenCalledWith(
            "music-catalog",
            "max"
        );
        expect(mocks.revalidateTag).not.toHaveBeenCalledWith(
            "music-details",
            "max"
        );
        expect(data).not.toHaveProperty("missingJackets");
        expect(mocks.getMissingJacketIndexes).not.toHaveBeenCalled();
    });

    it("미등록 채보는 개인 기록에서 제외하고 동기화 내역에 남긴다", async () => {
        mocks.musicChartFindMany.mockResolvedValue([
            { musicIdx: "test-music", difficulty: "Normal" },
            { musicIdx: "test-music", difficulty: "Hard" },
        ]);

        const response = await POST(createRequest(requestBody(true)));

        expect(response.status).toBe(200);
        expect(mocks.updatePlayData).toHaveBeenCalledWith(
            1,
            [
                expect.objectContaining({
                    "@index": "test-music",
                    sheet: [musicSheet("Normal"), musicSheet("Hard")],
                }),
            ],
            10,
            expect.any(Map),
            []
        );
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({
                status: "completed",
                errorMessage: expect.stringContaining("test-music (Expert)"),
            }),
        });
    });

    it("노트 수 · 최대 Grd 안의 기록은 그대로 저장한다", async () => {
        mocks.musicChartFindMany.mockResolvedValue(
            (["Normal", "Hard", "Expert"] as const).map((difficulty) => ({
                musicIdx: "test-music",
                difficulty,
                noteCount: 500,
                levelConstant: 10,
            }))
        );

        const response = await POST(createRequest(requestBody(true)));

        expect(response.status).toBe(200);
        expect(mocks.updateRecentPlay).toHaveBeenCalledWith(
            1,
            requestBody().recentData.data.player.history_list.history,
            10,
            // 값 검사용으로 읽은 채보를 저장에도 넘깁니다.
            expect.any(Map)
        );
        expect(mocks.updatePlayData).toHaveBeenCalledWith(
            1,
            [
                expect.objectContaining({
                    sheet: [
                        musicSheet("Normal"),
                        musicSheet("Hard"),
                        musicSheet("Expert"),
                    ],
                }),
            ],
            10,
            expect.any(Map),
            []
        );
    });

    it("노트 수 · 최대 Grd 를 벗어난 줄은 저장하지 않고 동기화 내역에 남긴다", async () => {
        mocks.musicChartFindMany.mockResolvedValue(
            (["Normal", "Hard", "Expert"] as const).map(
                (difficulty, index) => ({
                    id: 11 + index,
                    musicIdx: "test-music",
                    difficulty,
                    noteCount: 500,
                    levelConstant: 10,
                })
            )
        );
        const body = requestBody(true);
        body.recentData.data.player.history_list.history[0].max_combo = 501;
        const sheets = body.totalData!.data.music[0].sheet;
        sheets[1].grade_basic = 100_000_000;
        sheets[2].judge = [400, 30, 15, 5, 0];
        mocks.playDataFindMany.mockResolvedValue(
            [12, 13].map((chartId) => ({
                chartId,
                gradeBasic: 1,
                gradeRecital: 1,
                chart: {
                    difficulty: "Hard",
                    noteCount: 500,
                    levelConstant: 10,
                },
            }))
        );

        const response = await POST(createRequest(body));

        expect(response.status).toBe(200);
        expect(mocks.updateRecentPlay).toHaveBeenCalledWith(
            1,
            [],
            10,
            expect.any(Map)
        );
        expect(mocks.updatePlayData).toHaveBeenCalledWith(
            1,
            [expect.objectContaining({ sheet: [musicSheet("Normal")] })],
            10,
            expect.any(Map),
            [12, 13]
        );
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({
                status: "completed",
                errorMessage:
                    "채보 노트 수 · 최대 Grd 를 벗어난 기록 3개를 저장하지 않았습니다.",
            }),
        });
    });

    it("Recital Grd 는 Basic 최대의 1.25배까지만 저장한다", async () => {
        mocks.musicChartFindMany.mockResolvedValue(
            (["Normal", "Hard", "Expert"] as const).map(
                (difficulty, index) => ({
                    id: 11 + index,
                    musicIdx: "test-music",
                    difficulty,
                    noteCount: 500,
                    levelConstant: 10,
                })
            )
        );
        const body = requestBody(true);
        const sheets = body.totalData!.data.music[0].sheet;
        const maxNormal = getMaxBasicGrade(10, 500, "Normal")!;
        const maxHard = getMaxBasicGrade(10, 500, "Hard")!;
        sheets[0].grade_recital = Math.floor(maxNormal * 1.181);
        sheets[1].grade_recital = Math.ceil(maxHard * 1.25) + 1;
        sheets[2].grade_recital = 100_000_000;

        mocks.playDataFindMany.mockResolvedValue(
            [12, 13].map((chartId) => ({
                chartId,
                gradeBasic: 1,
                gradeRecital: 1,
                chart: {
                    difficulty: "Hard",
                    noteCount: 500,
                    levelConstant: 10,
                },
            }))
        );

        const response = await POST(createRequest(body));

        expect(response.status).toBe(200);
        expect(mocks.updatePlayData).toHaveBeenCalledWith(
            1,
            [expect.objectContaining({ sheet: [sheets[0]] })],
            10,
            expect.any(Map),
            [12, 13]
        );
    });

    it("노트 수 · 상수를 모르는 채보도 Grd 절대 상한을 넘으면 저장하지 않는다", async () => {
        mocks.musicChartFindMany.mockResolvedValue(
            (["Normal", "Hard", "Expert"] as const).map(
                (difficulty, index) => ({
                    id: 11 + index,
                    musicIdx: "test-music",
                    difficulty,
                    noteCount: null,
                    levelConstant: null,
                })
            )
        );
        mocks.playDataFindMany.mockResolvedValue([]);
        const body = requestBody(true);
        const sheets = body.totalData!.data.music[0].sheet;
        sheets[0].grade_basic = getMaxBasicGrade(15, 9999, "Normal")! + 1;
        sheets[1].grade_recital = 100_000_000;

        const response = await POST(createRequest(body));

        expect(response.status).toBe(200);
        expect(mocks.updatePlayData).toHaveBeenCalledWith(
            1,
            [expect.objectContaining({ sheet: [sheets[2]] })],
            10,
            expect.any(Map),
            []
        );
    });

    it("값 검사에 걸린 채보라도 저장된 기록이 범위 밖이면 남기지 않는다", async () => {
        const chart = {
            difficulty: "Hard",
            noteCount: 500,
            levelConstant: 10,
        };
        mocks.musicChartFindMany.mockResolvedValue(
            (["Normal", "Hard", "Expert"] as const).map(
                (difficulty, index) => ({
                    id: 11 + index,
                    musicIdx: "test-music",
                    difficulty,
                    noteCount: 500,
                    levelConstant: 10,
                })
            )
        );
        mocks.playDataFindMany.mockResolvedValue([
            { chartId: 12, gradeBasic: 1, gradeRecital: null, chart },
            { chartId: 13, gradeBasic: 100_000_000, gradeRecital: 0, chart },
        ]);
        const body = requestBody(true);
        const sheets = body.totalData!.data.music[0].sheet;
        sheets[1].grade_recital = 100_000_000;
        sheets[2].grade_recital = 100_000_000;

        const response = await POST(createRequest(body));

        expect(response.status).toBe(200);
        expect(mocks.updatePlayData).toHaveBeenCalledWith(
            1,
            [expect.objectContaining({ sheet: [sheets[0]] })],
            10,
            expect.any(Map),
            [12]
        );
    });

    it("같은 채보가 두 번 오면 거절한다", async () => {
        const body = requestBody(true);
        const music = body.totalData!.data.music;
        body.totalData!.data.music = [music[0], music[0]];

        const response = await POST(createRequest(body));

        expect(response.status).toBe(400);
        expect(mocks.dataSyncCreate).not.toHaveBeenCalled();
        expect(mocks.updatePlayData).not.toHaveBeenCalled();
    });

    it("등록된 채보가 하나도 없으면 기존 개인 기록을 덮어쓰지 않는다", async () => {
        mocks.musicChartFindMany.mockResolvedValue([]);

        const response = await POST(createRequest(requestBody(true)));

        expect(response.status).toBe(200);
        expect(mocks.updatePlayData).not.toHaveBeenCalled();
        expect(mocks.processBemaniCatalogUpdates).toHaveBeenCalledWith(
            requestBody(true).totalData?.data.music,
            false,
            1
        );
        expect(mocks.updateGrade).not.toHaveBeenCalled();
        expect(mocks.updateDummy).not.toHaveBeenCalled();
        expect(mocks.dataSyncUpdate).toHaveBeenCalledWith({
            where: { id: 10 },
            data: expect.objectContaining({
                status: "completed",
                changedRecords: 0,
                errorMessage:
                    expect.stringContaining("DB에 등록되지 않은 채보 3개"),
            }),
        });
    });
});
