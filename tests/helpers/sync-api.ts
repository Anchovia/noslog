import { NextRequest } from "next/server";
import { vi } from "vitest";

export function createSyncMocks() {
    return {
        verifySyncToken: vi.fn(),
        userFindUnique: vi.fn(),
        transaction: vi.fn(),
        executeRaw: vi.fn(),
        dataSyncFindFirst: vi.fn(),
        dataSyncCreate: vi.fn(),
        dataSyncUpdate: vi.fn(),
        playDataFindMany: vi.fn(),
        musicChartFindMany: vi.fn(),
        processBemaniCatalogUpdates: vi.fn(),
        updateGrade: vi.fn(),
        keepTodayGrade: vi.fn(),
        recordProfileRatings: vi.fn(),
        refreshUserPlayerRatings: vi.fn(),
        updatePlayerProfile: vi.fn(),
        updatePlayData: vi.fn(),
        updateRecentPlay: vi.fn(),
        updateRecentBestRecords: vi.fn(),
        updateDummy: vi.fn(),
        revalidateTag: vi.fn(),
        getMissingJacketIndexes: vi.fn(),
        evaluateUserAchievements: vi.fn(),
    };
}

export type SyncMocks = ReturnType<typeof createSyncMocks>;

export const origin = "https://p.eagate.573.jp";
export const DAY_SECONDS = 24 * 60 * 60;

export function validToken(issuedDaysAgo = 0) {
    return {
        status: "valid",
        payload: {
            userId: 1,
            version: 0,
            iat: Math.floor(Date.now() / 1000) - issuedDaysAgo * DAY_SECONDS,
        },
    };
}

export function adminMfaToken() {
    const token = validToken();
    return { ...token, payload: { ...token.payload, adminMfa: true } };
}

export function musicSheet(difficulty: "Normal" | "Hard" | "Expert") {
    return {
        difficulty,
        level: difficulty === "Expert" ? 10 : 5,
        score: 950000,
        rank: "S",
        fc_type: 0,
        play_count: 1,
        clear_count: 1,
        clear_flag: [0] as [number],
        fullcombo_count: 0,
        pianistic_count: 0,
        max_combo: 500,
        grade_basic: 100,
        grade_recital: 100,
        judge: [450, 30, 15, 5, 0] as [number, number, number, number, number],
        note_success_rate: [9800, 9700, -1, 9600] as [
            number,
            number,
            number,
            number,
        ],
        besttime: "2026-07-17 12:00",
    };
}

export function requestBody(full = false) {
    return {
        token: "valid-token",
        playerData: {
            status: 0,
            data: {
                status: 0,
                fail_code: 0,
                player: {
                    name: "CAROL",
                    play_count: 100,
                    travel_info: {
                        money: 1205,
                    },
                    last: {
                        playtime: "2026-07-17 12:00",
                        brooch: {
                            "@index": "brooch-1",
                            name: "White Dog",
                            description: "A white dog brooch",
                        },
                    },
                    brooch_list: {
                        brooch: [
                            {
                                "@index": "brooch-1",
                                name: "White Dog",
                                description: "A white dog brooch",
                            },
                        ],
                    },
                },
            },
        },
        recentData: {
            status: 0,
            data: {
                status: 0,
                fail_code: 0,
                player: {
                    name: "CAROL",
                    history_list: {
                        history: [
                            {
                                artist: "artist",
                                best_score: 940000,
                                class_basic: "03",
                                difficulty: "Expert",
                                fast_count: 20,
                                is_onehand: false,
                                judge_count: [450, 30, 15, 5, 0],
                                level: 10,
                                license: "",
                                score: 950000,
                                slow_count: 15,
                                max_combo: 500,
                                rank: "s",
                                play_time: "2026-07-17 12:00",
                                music: "test-music",
                                title: "Test Music",
                                grade_basic: 100,
                            },
                        ],
                    },
                },
            },
        },
        totalData: full
            ? {
                  status: 0,
                  data: {
                      status: 0,
                      fail_code: 0,
                      music: [
                          {
                              "@index": "test-music",
                              artist: "artist",
                              category: "BEMANI",
                              category_short: "BM",
                              description: null,
                              license: "",
                              title: "Test Music",
                              title_kana: "test",
                              unlock_type: 1,
                              sheet: [
                                  musicSheet("Normal"),
                                  musicSheet("Hard"),
                                  musicSheet("Expert"),
                              ],
                          },
                      ],
                  },
              }
            : null,
    };
}

export function createRequest(
    body: unknown,
    requestOrigin = origin,
    locale?: "ko" | "ja" | "en"
) {
    const url = new URL("http://localhost/api/receivePlayerData");
    if (locale) url.searchParams.set("locale", locale);

    return new NextRequest(url, {
        method: "POST",
        headers: {
            Origin: requestOrigin,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });
}

export function createRequestWithHeaders(body: unknown, headers: HeadersInit) {
    return new NextRequest("http://localhost/api/receivePlayerData", {
        method: "POST",
        headers: { Origin: origin, ...headers },
        body: JSON.stringify(body),
    });
}

export function resetSyncMocks(mocks: SyncMocks) {
    vi.clearAllMocks();
    mocks.evaluateUserAchievements.mockResolvedValue([]);
    mocks.verifySyncToken.mockReturnValue(validToken());
    mocks.userFindUnique.mockResolvedValue({
        id: 1,
        syncTokenVersion: 0,
        role: "user",
        stats: { gradeBasic: 1000, gradeRecital: null },
    });
    mocks.updateGrade.mockResolvedValue({
        grade_basic: 1000,
        grade_recital: null,
    });
    mocks.transaction.mockImplementation((callback) =>
        callback({
            $executeRaw: mocks.executeRaw,
            dataSync: {
                create: mocks.dataSyncCreate,
                findFirst: mocks.dataSyncFindFirst,
                update: mocks.dataSyncUpdate,
            },
        })
    );
    mocks.dataSyncFindFirst.mockResolvedValue(null);
    mocks.dataSyncCreate.mockResolvedValue({ id: 10 });
    mocks.dataSyncUpdate.mockResolvedValue({ id: 10 });
    mocks.musicChartFindMany.mockResolvedValue([
        { musicIdx: "test-music", difficulty: "Normal" },
        { musicIdx: "test-music", difficulty: "Hard" },
        { musicIdx: "test-music", difficulty: "Expert" },
    ]);
    mocks.updateRecentPlay.mockResolvedValue({
        insertedPlays: 1,
        skippedCharts: [],
    });
    mocks.updatePlayData.mockResolvedValue({
        changedRecords: 3,
        changedChartIds: [11, 12, 13],
    });
    mocks.updateRecentBestRecords.mockResolvedValue({
        changedRecords: 0,
        changedChartIds: [],
    });
    mocks.processBemaniCatalogUpdates.mockResolvedValue({
        detected: 0,
        pending: 0,
        applied: 0,
    });
    mocks.getMissingJacketIndexes.mockResolvedValue(["missing-a"]);
    mocks.refreshUserPlayerRatings.mockResolvedValue({ basic: 100 });
}
