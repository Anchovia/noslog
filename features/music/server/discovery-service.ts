import "server-only";

import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";

import type {
    DiscoveryCounts,
    DiscoveryPage,
    DiscoveryQuery,
} from "@/features/music/schemas/discovery-schema";
import {
    discoveryCountsSchema,
    discoveryPageSchema,
    discoveryQuerySchema,
    getDiscoveryOrder,
    getDiscoverySort,
} from "@/features/music/schemas/discovery-schema";
import { PUBLIC_DATA_REVALIDATE_SECONDS } from "@/lib/cache-policy";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import { getLocalizedMusicTitle } from "@/lib/i18n/music-title";
import type { Locale } from "@/lib/i18n/routing";

/** 번역 제목은 보는 사람의 언어와 설정마다 달라 캐시한 목록 위에 따로 붙입니다. */
interface DiscoveryTitleDisplay {
    locale: Locale;
    showLocalizedTitle: boolean;
}

export function publicDiscoveryQuery(
    query: DiscoveryQuery,
    userId: number | null
): DiscoveryQuery {
    return userId
        ? query
        : {
              ...query,
              records: [],
              missMin: undefined,
              missMax: undefined,
              sort: query.sort === "recent" ? undefined : query.sort,
          };
}

function chartConditions(query: DiscoveryQuery, userId: number | null) {
    const conditions: Prisma.Sql[] = [];
    if (query.difficulties.length)
        conditions.push(
            Prisma.sql`(${Prisma.join(
                query.difficulties.map(
                    (range) =>
                        Prisma.sql`(chart."difficulty" = ${range.difficulty}::chart_difficulty AND chart."level" BETWEEN ${range.min} AND ${range.max})`
                ),
                " OR "
            )})`
        );
    if (userId) {
        if (query.records.includes("unplayed"))
            conditions.push(Prisma.sql`COALESCE(play."play_count", 0) = 0`);
        const achieved = query.records
            .filter((record) => record !== "unplayed")
            .map((record) => {
                if (record === "s") return Prisma.sql`UPPER(play."rank") = 'S'`;
                if (record === "fc")
                    // FC는 무지개 F(fc_type 2, 3)입니다. NEAR가 섞인 풀콤보(1)는 세지 않습니다(다른 화면과 같은 기준)
                    return Prisma.sql`play."fc_type" >= 2`;
                return Prisma.sql`(play."score" >= 1000000 OR play."pianistic_count" > 0)`;
            });
        if (achieved.length)
            conditions.push(
                Prisma.sql`play."play_count" > 0 AND (${Prisma.join(achieved, " OR ")})`
            );
        if (query.missMin !== undefined)
            conditions.push(
                Prisma.sql`play."play_count" > 0 AND play."judge_miss" >= ${query.missMin}`
            );
        if (query.missMax !== undefined)
            conditions.push(
                Prisma.sql`play."play_count" > 0 AND play."judge_miss" <= ${query.missMax}`
            );
    }
    return conditions.length
        ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
        : Prisma.empty;
}

// 목록과 개수 미리보기는 같은 공개 범위, 검색, 채보 조건을 사용합니다.
function discoveryCriteria(input: DiscoveryQuery, userId: number | null) {
    const query = publicDiscoveryQuery(
        discoveryQuerySchema.parse(input),
        userId
    );
    const escaped = query.q.replace(/[\\%_]/g, "\\$&");
    const prefix = `${escaped}%`;
    const contains = `%${escaped}%`;
    const filters: Prisma.Sql[] = [];
    if (query.categories.length)
        filters.push(
            Prisma.sql`music."category_short" IN (${Prisma.join(query.categories)})`
        );
    if (query.q)
        filters.push(Prisma.sql`(music."index" ILIKE ${contains} OR music."title" ILIKE ${contains} OR music."title_kana" ILIKE ${contains} OR music."artist" ILIKE ${contains}
        OR EXISTS (SELECT 1 FROM music_translations AS translation WHERE translation."music_index" = music."index" AND translation."status" = 'approved' AND translation."title" ILIKE ${contains}))`);
    return {
        query,
        prefix,
        contains,
        eligible: Prisma.sql`
            SELECT chart."id", chart."music_idx", chart."difficulty", chart."level", pattern."published_at"
            FROM music_charts AS chart
            LEFT JOIN chart_patterns AS pattern ON pattern."chart_id" = chart."id"
            LEFT JOIN play_data AS play ON play."chart_id" = chart."id" AND play."user_id" = ${userId}
            ${chartConditions(query, userId)}
        `,
        musicWhere: filters.length
            ? Prisma.sql`WHERE ${Prisma.join(filters, " AND ")}`
            : Prisma.empty,
    };
}

/*
 * 비로그인 탐색은 같은 질의면 누구에게나 같습니다. 곡이나 공개 채보가 바뀔 때 비워지는 태그로 캐시합니다.
 * 로그인하면 내 기록 조건이 붙어 캐시하지 않습니다. 채보 줄 작성자 라벨(기여 Lv)은 최대 한 시간 늦게 바뀔 수 있습니다.
 */
const PUBLIC_DISCOVERY_CACHE = {
    tags: [CACHE_TAGS.musicCatalog, CACHE_TAGS.musicDetails],
    revalidate: PUBLIC_DATA_REVALIDATE_SECONDS,
};
const getCachedPublicDiscoveryCounts = unstable_cache(
    (input: DiscoveryQuery) => queryDiscoveryCounts(input, null),
    ["public-discovery-counts-v1"],
    PUBLIC_DISCOVERY_CACHE
);
const getCachedPublicDiscoveryPage = unstable_cache(
    (input: DiscoveryQuery, offset: number) =>
        queryDiscoveryPage(input, offset, null),
    ["public-discovery-page-v1"],
    PUBLIC_DISCOVERY_CACHE
);

export function getDiscoveryCounts(
    input: DiscoveryQuery,
    userId: number | null = null
): Promise<DiscoveryCounts> {
    if (userId !== null) return queryDiscoveryCounts(input, userId);
    const query = publicDiscoveryQuery(input, null);
    // 검색어는 값이 끝없이 달라 캐시하지 않습니다. 캐시하면 검색어마다 캐시 항목이 생깁니다.
    return query.q
        ? queryDiscoveryCounts(query, null)
        : getCachedPublicDiscoveryCounts(query);
}

export async function getDiscoveryPage(
    input: DiscoveryQuery,
    offset = 0,
    userId: number | null = null,
    display?: DiscoveryTitleDisplay
): Promise<DiscoveryPage> {
    const query = publicDiscoveryQuery(input, userId);
    const cached = userId === null && !query.q;
    const page = await (cached
        ? getCachedPublicDiscoveryPage(
              query,
              Math.max(0, Math.min(100000, Math.floor(offset)))
          )
        : queryDiscoveryPage(query, offset, userId));
    if (!display) return page;
    return withLocalizedTitles(
        page,
        display,
        // 캐시한 목록의 제목은 목록과 같은 태그로 캐시합니다. 검색과 로그인 목록은 키가 끝없이 달라 바로 읽습니다.
        cached ? getCachedTitleSources : queryTitleSources
    );
}

function queryTitleSources(indexes: string[], locale: Locale) {
    return db.music.findMany({
        where: { index: { in: indexes } },
        select: {
            index: true,
            title: true,
            titleKana: true,
            translations: {
                where: { status: "approved", locale },
                select: { locale: true, title: true, status: true },
            },
        },
    });
}
const getCachedTitleSources = unstable_cache(
    queryTitleSources,
    ["public-discovery-titles-v1"],
    PUBLIC_DISCOVERY_CACHE
);

// 상세 머리와 같은 규칙(getLocalizedMusicTitle)을 씁니다. 승인된 번역을 쓰고 일본어는 읽기를 씁니다.
async function withLocalizedTitles(
    page: DiscoveryPage,
    display: DiscoveryTitleDisplay,
    readSources: typeof queryTitleSources
): Promise<DiscoveryPage> {
    if (!display.showLocalizedTitle || !page.items.length) return page;
    const music = await readSources(
        [...new Set(page.items.map((item) => item.index))],
        display.locale
    );
    const byIndex = new Map(music.map((item) => [item.index, item]));
    return {
        ...page,
        items: page.items.map((item) => {
            const source = byIndex.get(item.index);
            return {
                ...item,
                localizedTitle: source
                    ? getLocalizedMusicTitle(source, display.locale, true)
                    : null,
            };
        }),
    };
}

async function queryDiscoveryCounts(
    input: DiscoveryQuery,
    userId: number | null
): Promise<DiscoveryCounts> {
    const { eligible, musicWhere } = discoveryCriteria(input, userId);
    const rows = await db.$queryRaw<DiscoveryCounts[]>(Prisma.sql`
        WITH eligible AS (${eligible})
        SELECT COUNT(DISTINCT music."index")::int AS total,
            COUNT(eligible."id")::int AS "chartTotal"
        FROM music AS music JOIN eligible ON eligible."music_idx" = music."index"
        ${musicWhere}
    `);
    return discoveryCountsSchema.parse(rows[0] ?? { total: 0, chartTotal: 0 });
}

async function queryDiscoveryPage(
    input: DiscoveryQuery,
    offset: number,
    userId: number | null
): Promise<DiscoveryPage> {
    const { query, prefix, contains, eligible, musicWhere } = discoveryCriteria(
        input,
        userId
    );
    const safeOffset = Math.max(0, Math.min(100000, Math.floor(offset)));
    const sort = getDiscoverySort(query);
    const sortColumn =
        sort === "name"
            ? Prisma.sql`reading`
            : sort === "level"
              ? Prisma.sql`sort_level`
              : sort === "recent"
                ? Prisma.sql`recent`
                : Prisma.sql`relevance`;
    const direction =
        getDiscoveryOrder(query) === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const order = Prisma.sql`ORDER BY ${sortColumn} ${direction} NULLS LAST, reading ASC, "index" ASC`;
    const catalog = Prisma.sql`
            SELECT music."index", music."title", music."artist", music."category_short", music."background",
                NULL::text AS "localizedTitle",
                COALESCE(NULLIF(TRIM(music."title_kana"), ''), music."title") AS reading,
                (SELECT MAX(chart."level") FROM music_charts chart WHERE chart."music_idx" = music."index" AND chart."difficulty" = ${query.sortDifficulty ?? null}::chart_difficulty) AS sort_level,
                MAX(eligible."published_at") AS published,
                ${sort === "recent" ? Prisma.sql`(SELECT MAX(history."played_at") FROM chart_play_histories AS history JOIN eligible AS target ON target."id" = history."chart_id" WHERE history."user_id" = ${userId} AND target."music_idx" = music."index")` : Prisma.sql`NULL::timestamptz`} AS recent,
                CASE WHEN LOWER(music."index") = LOWER(${query.q}) OR LOWER(music."title") = LOWER(${query.q}) OR LOWER(music."title_kana") = LOWER(${query.q})
                    OR EXISTS (SELECT 1 FROM music_translations t WHERE t."music_index" = music."index" AND t."status" = 'approved' AND LOWER(t."title") = LOWER(${query.q})) THEN 4
                    WHEN music."title" ILIKE ${prefix} OR music."title_kana" ILIKE ${prefix} THEN 3
                    WHEN music."title" ILIKE ${contains} OR music."title_kana" ILIKE ${contains} THEN 2
                    WHEN LOWER(music."artist") = LOWER(${query.q}) THEN 2 ELSE 1 END AS relevance,
                COUNT(eligible."id")::int AS target_count,
                jsonb_agg(jsonb_build_object('difficulty', eligible."difficulty", 'level', eligible."level")
                    ORDER BY CASE eligible."difficulty" WHEN 'Normal' THEN 0 WHEN 'Hard' THEN 1 WHEN 'Expert' THEN 2 ELSE 3 END) AS targets
            FROM music AS music JOIN eligible ON eligible."music_idx" = music."index"
            ${musicWhere}
            GROUP BY music."index", music."title", music."title_kana", music."artist", music."category_short", music."background"
        `;
    const rows = await db.$queryRaw<
        {
            total: number;
            chartTotal: number;
            items: DiscoveryPage["items"];
        }[]
    >(Prisma.sql`
        WITH eligible AS (${eligible}), catalog AS (${catalog}), page AS (
            SELECT * FROM catalog ${order} LIMIT 20 OFFSET ${safeOffset}
        ), leveled AS (
            -- 난이도별 레벨은 고른 쪽의 곡만 읽습니다.
            SELECT page.*,
                (SELECT MAX(chart."level") FROM music_charts chart WHERE chart."music_idx" = page."index" AND chart."difficulty" = 'Normal') AS normal,
                (SELECT MAX(chart."level") FROM music_charts chart WHERE chart."music_idx" = page."index" AND chart."difficulty" = 'Hard') AS hard,
                (SELECT MAX(chart."level") FROM music_charts chart WHERE chart."music_idx" = page."index" AND chart."difficulty" = 'Expert') AS expert,
                (SELECT MAX(chart."level") FROM music_charts chart WHERE chart."music_idx" = page."index" AND chart."difficulty" = 'Real') AS real
            FROM page
        )
        SELECT COUNT(*)::int AS total, COALESCE(SUM(target_count), 0)::int AS "chartTotal",
            COALESCE((SELECT jsonb_agg(to_jsonb(leveled) ${order}) FROM leveled), '[]'::jsonb) AS items FROM catalog
    `);
    const row = rows[0] ?? { total: 0, chartTotal: 0, items: [] };
    return discoveryPageSchema.parse({
        ...row,
        items: row.items.map((item) => ({
            ...item,
            normal: item.normal ?? 0,
            hard: item.hard ?? 0,
            expert: item.expert ?? 0,
        })),
        nextOffset:
            safeOffset + row.items.length < row.total
                ? safeOffset + row.items.length
                : null,
    });
}
