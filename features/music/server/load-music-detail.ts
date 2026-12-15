import "server-only";

import { unstable_cache } from "next/cache";

import type {
    DetailTab,
    MusicDetailProps,
} from "@/features/music/types/music-detail";
import { PUBLIC_DATA_REVALIDATE_SECONDS } from "@/lib/cache-policy";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import { getLocalizedMusicTitle } from "@/lib/i18n/music-title";
import type { Locale } from "@/lib/i18n/routing";
import { isPianist } from "@/lib/music/clear-mark";
import type { Difficulty } from "@/lib/music/difficulty";
import { unlockStepsFor } from "@/lib/music/unlock-condition";
import { logServerError } from "@/lib/observability/server";
import {
    isTierGoal,
    isTierMode,
    isTierModeGoal,
    TIER_GOALS,
    TIER_MODE_GOALS,
    TIER_MODES,
} from "@/lib/tiers/tier-scope";

import {
    type ChartRankingMode,
    getChartRanking,
    getChartScorePlayer,
    getChartScorePlayers,
    MUSIC_RANKING_PAGE_SIZE,
} from "./chart-ranking";
import { getCommunityData } from "./community-data";
import {
    getCachedChartDetailStats,
    getCachedMusicDetail,
    getCachedUnlockTranslations,
    getRecentUserChartPlays,
    getUserChartGradeTrend,
    getUserChartPeerScoreComparison,
    getUserChartPerformanceTrend,
    getUserChartRecord,
    getUserChartScoreTrend,
} from "./music-detail-data";
import { getPatternTendency } from "./pattern-metrics";

const MUSIC_DETAIL_TABS: DetailTab[] = ["record", "detail", "ranking", "tier"];
const EMPTY_UNLOCK_NAMES: Record<string, string> = {};

// 서열 값과 서열 이력은 모두에게 같습니다. 서열표 저장 때 비워지는 tierLists 태그로 캐시합니다.
const getCachedChartTierLists = unstable_cache(
    (chartId: number) =>
        db.tierList.findMany({
            where: {
                mode: { in: [...TIER_MODES] },
                goal: { in: [...TIER_GOALS] },
                status: "published",
            },
            orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            select: {
                mode: true,
                goal: true,
                entries: {
                    where: { chartId },
                    select: { tierBand: { select: { value: true } } },
                },
            },
        }),
    ["music-detail-tier-values-v1"],
    { tags: [CACHE_TAGS.tierLists], revalidate: PUBLIC_DATA_REVALIDATE_SECONDS }
);

const emptyDistribution = [
    { key: "950", label: "950k", count: 0 },
    { key: "960", label: "960k", count: 0 },
    { key: "970", label: "970k", count: 0 },
    { key: "980", label: "980k", count: 0 },
    { key: "990", label: "990k", count: 0 },
    { key: "pianist", label: "Pianist", count: 0 },
];

export function normalizeMusicDetailTab(value?: string): DetailTab {
    return MUSIC_DETAIL_TABS.includes(value as DetailTab)
        ? (value as DetailTab)
        : "detail";
}

type MusicDetailSource = Awaited<ReturnType<typeof getCachedMusicDetail>>;
type DetailMusic = NonNullable<MusicDetailSource["music"]>;
type UserChartRecord = Awaited<ReturnType<typeof getUserChartRecord>>;
type ChartDetailScores = Awaited<
    ReturnType<typeof getCachedChartDetailStats>
>["scores"];

interface PersonalQuery {
    chartId: number;
    activeTab: DetailTab;
    rankingPage: number;
    userId: number | undefined;
    gradeMode: ChartRankingMode;
}

function buildMusicWithLevels(
    music: DetailMusic,
    locale: Locale,
    showLocalizedTitle: boolean
) {
    const chartLevels = new Map(
        music.charts.map((item) => [item.difficulty, item.level])
    );
    return {
        index: music.index,
        background: music.background,
        title: music.title,
        localizedTitle: getLocalizedMusicTitle(
            music,
            locale,
            showLocalizedTitle
        ),
        artist: music.artist,
        category_short: music.categoryShort,
        normal: chartLevels.get("Normal") ?? 0,
        hard: chartLevels.get("Hard") ?? 0,
        expert: chartLevels.get("Expert") ?? 0,
        real: chartLevels.get("Real") ?? null,
        constants: Object.fromEntries(
            music.charts.map((chart) => [
                chart.difficulty,
                chart.levelConstant ?? null,
            ])
        ),
    };
}

function buildUnlockSteps(
    unlockSources: ReturnType<typeof unlockStepsFor>,
    unlockNames: Record<string, string>,
    unlockBingo: { id: number } | null,
    unlockExam: { slug: string } | null
) {
    return unlockSources.map((step) => ({
        ...step,
        name: unlockNames[step.name] ?? step.name,
        link:
            step.name.trim().toUpperCase() === "MISSION BINGO" && unlockBingo
                ? ({ kind: "bingo", id: unlockBingo.id } as const)
                : step.name.includes("検定") && unlockExam
                  ? ({ kind: "exam", slug: unlockExam.slug } as const)
                  : null,
    }));
}

// 같은 모드와 목표의 공개 표가 여럿이면 최신 하나를 씁니다(communityData와 같은 규칙). 순서는 Basic S, 990k, Pianist, Recital입니다.
function buildTierValues(
    tierLists: Awaited<ReturnType<typeof getCachedChartTierLists>>
) {
    return TIER_MODES.flatMap((mode) =>
        TIER_MODE_GOALS[mode].map((goal) => ({
            mode,
            goal,
            value:
                tierLists.find(
                    (list) => list.mode === mode && list.goal === goal
                )?.entries[0]?.tierBand.value ?? null,
        }))
    );
}

function buildScoreDistribution(scores: ChartDetailScores) {
    const scoreDistribution = emptyDistribution.map((item) => ({ ...item }));
    for (const record of scores) {
        let bucket: number | null = null;
        if (isPianist(record.fcType, record.score)) bucket = 5;
        else if (record.score >= 990000) bucket = 4;
        else if (record.score >= 980000) bucket = 3;
        else if (record.score >= 970000) bucket = 2;
        else if (record.score >= 960000) bucket = 1;
        else if (record.score >= 950000) bucket = 0;
        if (bucket !== null) scoreDistribution[bucket].count++;
    }
    return scoreDistribution;
}

function loadUnlockBingo(musicIndex: string) {
    return db.bingo.findFirst({
        where: { coverMusicIndex: musicIndex, status: "published" },
        orderBy: { id: "desc" },
        select: { id: true },
    });
}

function loadUnlockExam(musicIndex: string) {
    return db.exam.findFirst({
        where: {
            status: "published",
            rewards: {
                some: {
                    musicIndex,
                    type: "music_unlock",
                },
            },
        },
        orderBy: { id: "asc" },
        select: { slug: true },
    });
}

function loadTierHistoryOrEmpty(chartId: number) {
    return getCachedTierHistory(chartId).catch((error) => {
        logServerError(error, {
            event: "music-detail.tier-history.failed",
        });
        return [];
    });
}

function loadInitialCommunity(
    chartId: number,
    userId: number | undefined,
    userRecord: Promise<UserChartRecord | null>
) {
    return userRecord
        .then((record) =>
            getCommunityData(
                chartId,
                userId,
                // 위에서 읽은 기록을 그대로 씁니다. 점수가 있는 기록만 오므로 없으면 null입니다.
                userId
                    ? record && {
                          score: record.score,
                          fcType: record.fc_type,
                          rank: record.rank,
                          gradeRecital: record.grade_recital,
                      }
                    : undefined
            )
        )
        .catch((error) => {
            logServerError(error, {
                event: "music-community.initial.failed",
            });
            return undefined;
        });
}

async function loadPersonalDetail(
    userPlayData: UserChartRecord | null,
    { chartId, activeTab, rankingPage, userId, gradeMode }: PersonalQuery
) {
    // 비공개인 본인이 볼 때만 자기 점수를 포함합니다.
    const includeSelf =
        userId && userPlayData?.user.hide_play_scores ? userId : 0;
    const [
        recentChartPlays,
        scoreTrend,
        performanceTrend,
        peerScoreComparison,
        stats,
        ranking,
        higherCount,
        recitalTotal,
    ] = await Promise.all([
        userId && activeTab === "record"
            ? getRecentUserChartPlays(userId, chartId)
            : [],
        userId && activeTab === "record"
            ? gradeMode === "recital"
                ? getUserChartGradeTrend(userId, chartId)
                : getUserChartScoreTrend(userId, chartId, userPlayData)
            : [],
        userId && activeTab === "record"
            ? getUserChartPerformanceTrend(userId, chartId)
            : [],
        userId && activeTab === "record"
            ? getUserChartPeerScoreComparison(
                  userId,
                  chartId,
                  userPlayData ? userPlayData.user.grade_basic : undefined
              )
            : null,
        activeTab === "detail" ||
        activeTab === "ranking" ||
        activeTab === "record"
            ? getCachedChartDetailStats(chartId, includeSelf)
            : { scores: [] },
        activeTab === "ranking" || activeTab === "detail"
            ? loadRanking(
                  chartId,
                  rankingPage,
                  includeSelf,
                  userPlayData ? userId : undefined,
                  gradeMode
              )
            : {
                  rows: [],
                  page: rankingPage,
                  pageSize: MUSIC_RANKING_PAGE_SIZE,
                  totalCount: 0,
                  userRank: null,
                  players: [],
              },
        // Recital 순위는 Recital 그레이드 기준입니다. 그레이드가 없으면 순위도 없습니다.
        userPlayData &&
        (activeTab === "ranking" ||
            activeTab === "detail" ||
            activeTab === "record")
            ? gradeMode === "recital"
                ? userPlayData.grade_recital
                    ? db.playData.count({
                          where: {
                              chartId,
                              gradeRecital: {
                                  gt: userPlayData.grade_recital,
                              },
                              user: { hidePlayScores: false },
                          },
                      })
                    : null
                : db.playData.count({
                      where: {
                          chartId,
                          score: { gt: userPlayData.score },
                          user: { hidePlayScores: false },
                      },
                  })
            : null,
        gradeMode === "recital" &&
        (activeTab === "detail" || activeTab === "record")
            ? db.playData.count({
                  where: {
                      chartId,
                      gradeRecital: { gt: 0 },
                      user: {
                          OR: [{ hidePlayScores: false }, { id: includeSelf }],
                      },
                  },
              })
            : null,
    ]);
    if (higherCount !== null) {
        ranking.userRank = higherCount + 1;
        if (activeTab === "detail" || activeTab === "record")
            ranking.totalCount = stats.scores.length;
    }
    if (recitalTotal !== null) ranking.totalCount = recitalTotal;
    return {
        userPlayData,
        recentChartPlays,
        scoreTrend,
        performanceTrend,
        peerScoreComparison,
        stats,
        ranking,
    };
}

export async function loadMusicDetail(
    index: string,
    difficulty: Difficulty,
    activeTab: DetailTab,
    rankingPage: number,
    userId: number | undefined,
    locale: Locale,
    showLocalizedTitle: boolean,
    gradeMode: ChartRankingMode = "basic"
): Promise<MusicDetailProps | null> {
    const { music, chart } = await getCachedMusicDetail(index, difficulty);
    if (!music || !chart) return null;

    const musicWithLevels = buildMusicWithLevels(
        music,
        locale,
        showLocalizedTitle
    );

    // 해금 조건은 이 난이도 몫만 가져오고, 이름은 사전으로 번역합니다(일본어는 원문이고 사전에 없으면 원문입니다).
    const unlockSources = unlockStepsFor(chart.unlock_condition, difficulty);
    // 본인 공개 설정을 읽은 뒤 필요한 조회만 이어 붙이고, 서로 독립인 조회는 함께 시작합니다.
    const userRecord = userId
        ? getUserChartRecord(userId, chart.id)
        : Promise.resolve(null);
    const needsBingo = unlockSources.some(
        (step) => step.name.trim().toUpperCase() === "MISSION BINGO"
    );
    const needsExam = unlockSources.some((step) => step.name.includes("検定"));
    const [
        unlockNames,
        unlockBingo,
        unlockExam,
        tierLists,
        tierHistory,
        community,
        patternTendency,
        personal,
    ] = await Promise.all([
        unlockSources.length && locale !== "ja"
            ? getCachedUnlockTranslations(locale)
            : EMPTY_UNLOCK_NAMES,
        needsBingo ? loadUnlockBingo(music.index) : null,
        needsExam ? loadUnlockExam(music.index) : null,
        getCachedChartTierLists(chart.id),
        activeTab === "detail" ? loadTierHistoryOrEmpty(chart.id) : [],
        activeTab === "tier"
            ? loadInitialCommunity(chart.id, userId, userRecord)
            : undefined,
        // 개요의 패턴 경향은 채보마다 고정된 계산값이라 탭을 옮겨도 다시 받지 않게 늘 함께 읽습니다.
        getPatternTendency(chart.id).catch((error) => {
            logServerError(error, {
                event: "music-detail.pattern-tendency.failed",
            });
            return undefined;
        }),
        userRecord.then((userPlayData) =>
            loadPersonalDetail(userPlayData, {
                chartId: chart.id,
                activeTab,
                rankingPage,
                userId,
                gradeMode,
            })
        ),
    ]);
    const {
        userPlayData,
        recentChartPlays,
        scoreTrend,
        performanceTrend,
        peerScoreComparison,
        stats,
        ranking,
    } = personal;
    const unlockSteps = buildUnlockSteps(
        unlockSources,
        unlockNames,
        unlockBingo,
        unlockExam
    );
    const scoreDistribution = buildScoreDistribution(stats.scores);
    const playerCount = stats.scores.length;
    const scoreSeries =
        activeTab === "ranking"
            ? stats.scores.map((record) => record.score).sort((a, b) => b - a)
            : [];
    const tierValues = buildTierValues(tierLists);

    const tier: MusicDetailProps["tier"] = {
        currentConstant: null,
        constantHistory: [],
        community: { average: null, count: 0, distribution: [] },
        currentEvaluation: null,
        opinionCount: 0,
        opinions: [],
    };

    return {
        accountId: userId,
        music: musicWithLevels,
        difficulty,
        activeTab,
        isLoggedIn: Boolean(userId),
        userPlayData,
        recentChartPlays,
        scoreTrend,
        performanceTrend,
        peerScoreComparison,
        chartDetail: {
            ...chart,
            scoreDistribution,
            playerCount,
            tierValues,
            tierHistory,
            scoreSeries,
            unlockSteps,
        },
        ranking,
        tier,
        community,
        patternTendency,
    };
}

// 사진 후보는 랭킹 인원 수에 따라 달라지므로 이 순서를 유지합니다.
async function loadRanking(
    chartId: number,
    page: number,
    includeSelf: number,
    userId: number | undefined,
    gradeMode: ChartRankingMode
): Promise<MusicDetailProps["ranking"]> {
    const ranking = await getChartRanking(
        chartId,
        page,
        includeSelf,
        gradeMode
    );
    // 곡선 위 사진은 점수 분포 자리라 Recital 순위에는 두지 않습니다.
    if (gradeMode === "recital")
        return { ...ranking, userRank: null, players: [] };
    const players = await getChartScorePlayers(
        chartId,
        ranking.totalCount,
        includeSelf
    );
    const me =
        userId && !players.some((player) => player.user_id === userId)
            ? await getChartScorePlayer(chartId, userId)
            : null;
    return {
        ...ranking,
        userRank: null,
        players: me ? [...players, me] : players,
    };
}

// 공개 서열표의 배치 변경 이력이며 communityData와 같은 계산(이전 값, 새 값)입니다.
const getCachedTierHistory = unstable_cache(
    (chartId: number) => loadTierHistory(chartId),
    ["music-detail-tier-history-v1"],
    { tags: [CACHE_TAGS.tierLists], revalidate: PUBLIC_DATA_REVALIDATE_SECONDS }
);

async function loadTierHistory(chartId: number) {
    const history = await db.tierPlacementHistory.findMany({
        where: { chartId, tierList: { status: "published" } },
        orderBy: [{ effectiveAt: "asc" }, { id: "asc" }],
        select: {
            id: true,
            bandValue: true,
            effectiveAt: true,
            tierList: { select: { mode: true, goal: true } },
        },
    });
    const previous = new Map<string, number | null>();
    return history
        .flatMap((event) => {
            const { mode, goal } = event.tierList;
            if (
                !isTierMode(mode) ||
                !goal ||
                !isTierGoal(goal) ||
                !isTierModeGoal(mode, goal)
            )
                return [];
            const key = `${mode}:${goal}`;
            const previousValue = previous.get(key) ?? null;
            previous.set(key, event.bandValue);
            return [
                {
                    id: event.id,
                    mode,
                    goal,
                    previousValue,
                    value: event.bandValue,
                    effectiveAt: event.effectiveAt.toISOString(),
                },
            ];
        })
        .reverse();
}
