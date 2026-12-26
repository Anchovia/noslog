import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    music: vi.fn(),
    record: vi.fn(),
    stats: vi.fn(),
    unlocks: vi.fn(),
    recent: vi.fn(),
    score: vi.fn(),
    performance: vi.fn(),
    peers: vi.fn(),
    plays: vi.fn(),
    playRead: Promise.resolve([]),
    tiers: vi.fn(),
    history: vi.fn(),
    count: vi.fn(),
    community: vi.fn(),
    ranking: vi.fn(),
    players: vi.fn(),
    player: vi.fn(),
    log: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
    default: {
        tierList: { findMany: mocks.tiers },
        tierPlacementHistory: { findMany: mocks.history },
        playData: { count: mocks.count },
    },
}));
vi.mock("@/features/music/server/music-detail-data", () => ({
    getCachedMusicDetail: mocks.music,
    getUserChartRecord: mocks.record,
    getCachedChartDetailStats: mocks.stats,
    getCachedUnlockTranslations: mocks.unlocks,
    getRecentUserChartPlays: mocks.recent,
    getUserChartScoreTrend: mocks.score,
    getUserChartPerformanceTrend: mocks.performance,
    getUserChartPeerScoreComparison: mocks.peers,
    loadChartPlayHistory: mocks.plays,
}));
vi.mock("@/features/music/server/chart-ranking", () => ({
    getChartRanking: mocks.ranking,
    getChartScorePlayers: mocks.players,
    getChartScorePlayer: mocks.player,
    MUSIC_RANKING_PAGE_SIZE: 20,
}));
vi.mock("@/features/music/server/community-data", () => ({
    getCommunityData: mocks.community,
}));
vi.mock("@/features/music/server/pattern-metrics", () => ({
    getPatternTendency: async () => null,
}));
vi.mock("@/lib/observability/server", () => ({ logServerError: mocks.log }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
import { loadMusicDetail } from "@/features/music/server/load-music-detail";

describe("music detail query orchestration", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.music.mockResolvedValue({
            music: { index: "song", title: "Song", titleKana: "", charts: [] },
            chart: { id: 12, unlockCondition: null },
        });
        mocks.record.mockResolvedValue(null);
        mocks.plays.mockReturnValue(mocks.playRead);
        mocks.stats.mockResolvedValue({
            scores: [
                { score: 960000, fcType: 0 },
                { score: 999000, fcType: 3 },
            ],
        });
        for (const mock of [
            mocks.tiers,
            mocks.history,
            mocks.recent,
            mocks.score,
            mocks.performance,
            mocks.players,
        ])
            mock.mockResolvedValue([]);
        mocks.peers.mockResolvedValue(null);
        mocks.ranking.mockResolvedValue({
            rows: [],
            page: 2,
            pageSize: 20,
            totalCount: 31,
        });
        mocks.count.mockResolvedValue(4);
        mocks.player.mockResolvedValue({ userId: 7, score: 980000 });
    });

    it("loads independent sections while tier values are still pending", async () => {
        let release!: (value: []) => void;
        mocks.tiers.mockReturnValue(
            new Promise((resolve) => {
                release = resolve;
            })
        );
        const pending = loadMusicDetail(
            "song",
            "Expert",
            "detail",
            1,
            undefined,
            "ko",
            true
        );
        await vi.waitFor(() => expect(mocks.stats).toHaveBeenCalledWith(12, 0));
        expect(mocks.history).toHaveBeenCalledOnce();
        release([]);
        const result = await pending;
        expect(result?.chartDetail.playerCount).toBe(2);
        expect(
            result?.chartDetail.scoreDistribution.map((item) => item.count)
        ).toEqual([0, 1, 0, 0, 0, 1]);
        expect(result?.chartDetail).not.toHaveProperty("evaluationCount");
        // 개요 맨 아래 순위 상위 줄 때문에 랭킹 탭과 같은 1쪽 읽기를 한 번 부릅니다.
        expect(mocks.ranking).toHaveBeenCalledOnce();
    });

    it.each([true, false])(
        "preserves private self inclusion (%s), rank and player pins",
        async (hidden) => {
            mocks.record.mockResolvedValue({
                score: 980000,
                user: { hide_play_scores: hidden, grade_basic: 123 },
            });
            const result = await loadMusicDetail(
                "song",
                "Expert",
                "ranking",
                2,
                7,
                "ko",
                true
            );
            expect(mocks.stats).toHaveBeenCalledWith(12, hidden ? 7 : 0);
            expect(mocks.ranking).toHaveBeenCalledWith(
                12,
                2,
                hidden ? 7 : 0,
                "basic"
            );
            expect(mocks.players).toHaveBeenCalledWith(12, 31, hidden ? 7 : 0);
            expect(mocks.count).toHaveBeenCalledWith({
                where: {
                    chartId: 12,
                    score: { gt: 980000 },
                    user: { hidePlayScores: false },
                },
            });
            expect(result?.ranking.userRank).toBe(5);
            expect(result?.ranking.players).toEqual([
                { userId: 7, score: 980000 },
            ]);
            expect(result?.chartDetail.scoreSeries).toEqual([999000, 960000]);
            expect(mocks.history).not.toHaveBeenCalled();
            expect(mocks.recent).not.toHaveBeenCalled();
        }
    );

    it("skips unrelated tab queries and uses the missing-record peer fallback", async () => {
        await loadMusicDetail("song", "Real", "record", 1, 7, "ja", true);
        expect(mocks.peers).toHaveBeenCalledWith(7, 12, undefined);
        // 플레이 이력은 한 번만 읽어 세 값에 넘깁니다.
        expect(mocks.plays).toHaveBeenCalledTimes(1);
        expect(mocks.score).toHaveBeenCalledWith(7, 12, null, mocks.playRead);
        // 내 기록 탭은 최고 기록 상자의 내 순위와 참가자 때문에 개요, 랭킹과 같은 순위 읽기를 부릅니다.
        expect(mocks.stats).toHaveBeenCalled();
        for (const mock of [
            mocks.ranking,
            mocks.history,
            mocks.count,
            mocks.community,
        ])
            expect(mock).not.toHaveBeenCalled();
    });

    it("keeps optional section failure recovery", async () => {
        mocks.history.mockRejectedValue(new Error("history"));
        expect(
            (
                await loadMusicDetail(
                    "song",
                    "Expert",
                    "detail",
                    1,
                    undefined,
                    "ko",
                    true
                )
            )?.chartDetail.tierHistory
        ).toEqual([]);
        mocks.community.mockRejectedValue(new Error("community"));
        expect(
            (
                await loadMusicDetail(
                    "song",
                    "Expert",
                    "tier",
                    1,
                    undefined,
                    "ko",
                    true
                )
            )?.community
        ).toBeUndefined();
        expect(mocks.log).toHaveBeenCalledTimes(2);
    });
});
