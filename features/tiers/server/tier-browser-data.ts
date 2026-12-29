import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";

import type {
    TierBrowserBand,
    TierBrowserEntry,
    TierBrowserOverview,
    TierBrowserQuery,
} from "@/features/tiers/schemas/tier-browser-schema";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import {
    getLocalizedMusicTitle,
    getMusicTitleDisplayPreference,
} from "@/lib/i18n/music-title";
import type { Locale } from "@/lib/i18n/routing";
import {
    BASIC_RATING_ACTIVE_CURVE,
    BASIC_RATING_TOP_COUNT,
    calculateBasicRatingTheoreticalMax,
    getBasicRatingCoefficient,
    getBasicRatingMaxContribution,
} from "@/lib/tiers/basic-rating";
import type { TierMode } from "@/lib/tiers/tier-scope";
import { isTierGoalAchieved } from "@/lib/tiers/tier-scope";

import { getCachedTierBand } from "./public-tier-data";

// 한 화면이 여러 번 부르므로 요청마다 캐시를 한 번만 읽습니다.
const getPublishedTierInventory = cache(
    unstable_cache(
        async (mode: TierMode, goal: TierBrowserQuery["goal"]) => {
            return db.tierList.findFirst({
                where: { mode, goal, status: "published" },
                select: {
                    id: true,
                    slug: true,
                    description: true,
                    updatedAt: true,
                    bands: {
                        orderBy: { position: "asc" },
                        select: {
                            id: true,
                            value: true,
                            position: true,
                            entries: {
                                select: {
                                    chartId: true,
                                    chart: {
                                        select: {
                                            difficulty: true,
                                            level: true,
                                            musicIdx: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });
        },
        ["tier-browser-inventory-v4"],
        { revalidate: 3600, tags: [CACHE_TAGS.tierLists] }
    )
);

export const getModePianistRatingBasis = cache(
    unstable_cache(
        async (mode: TierMode) => {
            const list = await getPublishedTierInventory(mode, "pianist");
            const entries =
                list?.bands.flatMap((band) =>
                    band.entries.map((entry) => ({
                        chartId: entry.chartId,
                        value: band.value,
                    }))
                ) ?? [];
            const theoreticalMax =
                entries.length >= BASIC_RATING_TOP_COUNT
                    ? calculateBasicRatingTheoreticalMax(
                          entries.map((entry) => entry.value)
                      )
                    : null;
            return {
                entries,
                theoreticalMax:
                    theoreticalMax && theoreticalMax > 0
                        ? theoreticalMax
                        : null,
            };
        },
        ["tier-browser-pianist-rating-v2"],
        { revalidate: 3600, tags: [CACHE_TAGS.tierLists] }
    )
);

/**
 * 검색어에 맞는 악곡 코드이며 악곡 목록 검색과 같은 필드에서 대소문자를 무시하고 부분 일치로 찾습니다.
 * 검색어가 없으면 null입니다(좁히지 않습니다).
 */
const findMatchingMusic = cache(async (q: string) => {
    if (!q) return null;
    const contains = { contains: q, mode: "insensitive" as const };
    const music = await db.music.findMany({
        where: {
            OR: [
                { index: contains },
                { title: contains },
                { titleKana: contains },
                { artist: contains },
                {
                    translations: {
                        some: { status: "approved", title: contains },
                    },
                },
            ],
        },
        select: { index: true },
    });
    return new Set(music.map((item) => item.index));
});

function matchesChart(
    chart: { difficulty: string; level: number },
    query: TierBrowserQuery
) {
    return (
        (!query.difficulties.length ||
            query.difficulties.some((value) => value === chart.difficulty)) &&
        (!query.levels.length ||
            query.levels.includes(
                chart.difficulty === "Real"
                    ? `real-${chart.level}`
                    : String(chart.level)
            ))
    );
}

const tierBrowserRecordSelect = {
    chartId: true,
    score: true,
    rank: true,
    fcType: true,
    gradeBasic: true,
    gradeRecital: true,
} as const;

/**
 * 조건에 맞는 채보의 내 기록입니다. 첫 화면의 구간별 수치와 첫 구간 카드가 같은 값을 써서 한 요청에서 한 번만 읽습니다.
 * 사람마다 달라 요청 사이에는 캐시하지 않습니다.
 */
const readViewerTierRecords = cache(
    async (
        viewerId: number,
        query: TierBrowserQuery,
        // 부르는 쪽이 이미 읽은 서열표와 검색 결과를 받습니다. Route Handler에서 곡 검색을 다시 하지 않게 하기 위해서입니다.
        list: Awaited<ReturnType<typeof getPublishedTierInventory>>,
        music: Set<string> | null
    ) => {
        const chartIds =
            list?.bands.flatMap((band) =>
                band.entries
                    .filter(
                        (entry) =>
                            matchesChart(entry.chart, query) &&
                            (!music || music.has(entry.chart.musicIdx))
                    )
                    .map((entry) => entry.chartId)
            ) ?? [];
        return chartIds.length
            ? db.playData.findMany({
                  where: { userId: viewerId, chartId: { in: chartIds } },
                  select: tierBrowserRecordSelect,
              })
            : [];
    }
);

export async function getTierBrowserOverview(
    query: TierBrowserQuery,
    viewerId: number | null
): Promise<TierBrowserOverview> {
    const [list, basis, showLocalizedTitle, music] = await Promise.all([
        getPublishedTierInventory(query.mode, query.goal),
        getModePianistRatingBasis(query.mode),
        getMusicTitleDisplayPreference(viewerId ?? undefined),
        findMatchingMusic(query.q),
    ]);
    const matches = (entry: {
        chart: { difficulty: string; level: number; musicIdx: string };
    }) =>
        matchesChart(entry.chart, query) &&
        (!music || music.has(entry.chart.musicIdx));
    const records = viewerId
        ? await readViewerTierRecords(viewerId, query, list, music)
        : [];
    const byChart = new Map(records.map((record) => [record.chartId, record]));
    return {
        viewerId,
        showLocalizedTitle,
        theoreticalMax: basis.theoreticalMax,
        list: list
            ? {
                  id: list.id,
                  slug: list.slug,
                  description: list.description,
                  updatedAt: new Date(list.updatedAt).toISOString(),
                  bands: list.bands.map((band) => {
                      const entries = band.entries.filter(matches);
                      return {
                          id: band.id,
                          value: band.value,
                          position: band.position,
                          totalCount: entries.length,
                          achievedCount: viewerId
                              ? entries.filter((entry) => {
                                    const record = byChart.get(entry.chartId);
                                    return (
                                        isTierGoalAchieved(
                                            record && {
                                                score: record.score,
                                                rank: record.rank,
                                                fc_type: record.fcType,
                                            },
                                            query.goal
                                        ) &&
                                        (query.mode === "basic" ||
                                            (record?.gradeRecital ?? 0) > 0)
                                    );
                                }).length
                              : null,
                      };
                  }),
              }
            : null,
    };
}

type TierBrowserRecord = NonNullable<TierBrowserEntry["record"]>;

// 구간 본문(공개)은 서열표, 레이팅 기준, 곡 검색으로 좁힌 구간입니다.
const loadTierBrowserBand = cache(async function (
    query: TierBrowserQuery,
    bandId: number
) {
    const [list, basis, music] = await Promise.all([
        getPublishedTierInventory(query.mode, query.goal),
        getModePianistRatingBasis(query.mode),
        findMatchingMusic(query.q),
    ]);
    if (!list?.bands.some((band) => band.id === bandId)) return null;
    const cached = await getCachedTierBand(list.slug, bandId);
    if (!cached) return null;
    const band = {
        ...cached,
        entries: cached.entries.filter(
            (entry) =>
                matchesChart(entry.chart, query) &&
                (!music || music.has(entry.chart.music.index))
        ),
    };
    return { band, basis, list, music };
});

type CachedTierBand = NonNullable<
    Awaited<ReturnType<typeof getCachedTierBand>>
>;

function toPublicTierBrowserBand(
    band: CachedTierBand,
    locale: Locale,
    showLocalizedTitle: boolean
): TierBrowserBand {
    return {
        id: band.id,
        value: band.value,
        position: band.position,
        entries: band.entries.map((entry) => ({
            id: entry.id,
            chartId: entry.chartId,
            position: entry.position,
            chart: {
                difficulty: entry.chart.difficulty,
                level: entry.chart.level,
                music: {
                    index: entry.chart.music.index,
                    title: entry.chart.music.title,
                    reading:
                        entry.chart.music.titleKana?.trim() ||
                        entry.chart.music.title,
                    artist: entry.chart.music.artist,
                    translations: entry.chart.music.translations.map(
                        (translation) => translation.title
                    ),
                    background: entry.chart.music.background,
                    localizedTitle: getLocalizedMusicTitle(
                        entry.chart.music,
                        locale,
                        showLocalizedTitle
                    ),
                },
            },
            record: null,
        })),
    };
}

/**
 * 구간 하나의 공개 본문이며 첫 화면(SSR)의 첫 구간에 씁니다.
 * 세션을 읽지 않고, 내 기록은 getTierBrowserBandRecords로 따로 받습니다.
 */
export async function getPublicTierBrowserBand(
    query: TierBrowserQuery,
    bandId: number,
    locale: Locale,
    showLocalizedTitle: boolean
): Promise<TierBrowserBand | null> {
    const loaded = await loadTierBrowserBand(query, bandId);
    if (!loaded) return null;
    return toPublicTierBrowserBand(loaded.band, locale, showLocalizedTitle);
}

/**
 * 서열표 전체의 공개 응답입니다. 세션을 읽지 않아 같은 주소면 누구에게나 같습니다(CDN 캐시).
 * 검색어로 좁히지 않고(검색은 브라우저가 받아 둔 목록에서 거릅니다) 곡이 없는 구간은 뺍니다.
 */
export async function getPublicTierBrowserList(
    query: TierBrowserQuery,
    locale: Locale,
    showLocalizedTitle: boolean
): Promise<TierBrowserBand[]> {
    const list = await getPublishedTierInventory(query.mode, query.goal);
    if (!list) return [];
    const bands = await Promise.all(
        list.bands
            .filter((band) =>
                band.entries.some((entry) => matchesChart(entry.chart, query))
            )
            .map((band) => getCachedTierBand(list.slug, band.id))
    );
    return bands.flatMap((band) =>
        band
            ? [
                  toPublicTierBrowserBand(
                      {
                          ...band,
                          entries: band.entries.filter((entry) =>
                              matchesChart(entry.chart, query)
                          ),
                      },
                      locale,
                      showLocalizedTitle
                  ),
              ]
            : []
    );
}

function toTierBrowserRecords(
    records: {
        chartId: number | null;
        score: number;
        rank: string;
        fcType: number;
        gradeBasic: number | null;
        gradeRecital: number | null;
    }[],
    mode: TierMode,
    basis: Awaited<ReturnType<typeof getModePianistRatingBasis>>
) {
    const constants = new Map(
        basis.entries.map((entry) => [entry.chartId, entry.value])
    );
    const result: Record<number, TierBrowserRecord> = {};
    for (const record of records) {
        if (record.chartId === null) continue;
        const played =
            record.score > 0 &&
            (mode === "basic" || (record.gradeRecital ?? 0) > 0);
        if (!played) continue;
        const constant = constants.get(record.chartId);
        // 공식 Grd가 0이면(상위 기록 밖이라 수집되지 않습니다) 값이 없는 것이므로 띠와 기여에 +0.00 대신 비웁니다.
        const grade =
            mode === "basic" ? record.gradeBasic : record.gradeRecital;
        result[record.chartId] = {
            score: record.score,
            rank: record.rank,
            fc_type: record.fcType,
            grade: grade ? grade / 100 : null,
            rating:
                constant !== undefined && basis.theoreticalMax
                    ? getBasicRatingMaxContribution(
                          constant,
                          basis.theoreticalMax
                      ) *
                      getBasicRatingCoefficient(
                          record.score,
                          BASIC_RATING_ACTIVE_CURVE
                      )
                    : null,
        };
    }
    return result;
}

/** 구간 안 내 기록(채보 id, 기록)입니다. 사람마다 달라 캐시하지 않습니다. */
export async function getTierBrowserBandRecords(
    query: TierBrowserQuery,
    bandId: number,
    viewerId: number
): Promise<Record<number, TierBrowserRecord> | null> {
    const loaded = await loadTierBrowserBand(query, bandId);
    if (!loaded) return null;
    const { band, basis, list, music } = loaded;
    const chartIds = new Set(band.entries.map((entry) => entry.chartId));
    const records = chartIds.size
        ? await readViewerTierRecords(viewerId, query, list, music)
        : [];
    return toTierBrowserRecords(
        records.filter((record) => chartIds.has(record.chartId)),
        query.mode,
        basis
    );
}

/** 서열표 전체의 내 기록(채보 id, 기록)입니다. 공개 목록과 따로 한 번에 받고, 사람마다 달라 캐시하지 않습니다. */
export async function getTierBrowserRecords(
    query: TierBrowserQuery,
    viewerId: number
): Promise<Record<number, TierBrowserRecord>> {
    const [list, basis] = await Promise.all([
        getPublishedTierInventory(query.mode, query.goal),
        getModePianistRatingBasis(query.mode),
    ]);
    const chartIds =
        list?.bands.flatMap((band) =>
            band.entries
                .filter((entry) => matchesChart(entry.chart, query))
                .map((entry) => entry.chartId)
        ) ?? [];
    const records = chartIds.length
        ? await db.playData.findMany({
              where: { userId: viewerId, chartId: { in: chartIds } },
              select: tierBrowserRecordSelect,
          })
        : [];
    return toTierBrowserRecords(records, query.mode, basis);
}

/** 공개 구간과 내 기록을 첫 화면(SSR)이 한 번에 씁니다. */
export async function getTierBrowserBand(
    query: TierBrowserQuery,
    bandId: number,
    viewerId: number | null,
    locale: Locale
): Promise<TierBrowserBand | null> {
    const showLocalizedTitle = await getMusicTitleDisplayPreference(
        viewerId ?? undefined
    );
    const [band, records] = await Promise.all([
        getPublicTierBrowserBand(query, bandId, locale, showLocalizedTitle),
        viewerId ? getTierBrowserBandRecords(query, bandId, viewerId) : null,
    ]);
    if (!band || !records) return band;
    return {
        ...band,
        entries: band.entries.map((entry) => ({
            ...entry,
            record: records[entry.chartId] ?? null,
        })),
    };
}

/** 옛 서열표 주소(/tiers/{slug})를 모드와 목표 주소로 넘길 때 쓰는 표의 범위입니다(화면에서 옮겼습니다). */
export function getTierListScope(slug: string) {
    return db.tierList.findFirst({
        where: { slug, status: "published" },
        select: { mode: true, goal: true },
    });
}
