import "server-only";

import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";

import {
    chartRankingRowSchema,
    chartScorePlayerSchema,
} from "@/features/music/schemas/chart-ranking-schema";
import { PUBLIC_DATA_REVALIDATE_SECONDS } from "@/lib/cache-policy";
import { CACHE_TAGS, getChartRankingTag } from "@/lib/cache-tags";
import db from "@/lib/db";

// 한 쪽은 20명입니다. 사이트 목록과 같은 단위입니다(공지, 기록, 서열표, 탐색)
export const MUSIC_RANKING_PAGE_SIZE = 20;

export function normalizeRankingPage(page: number, total: number) {
    return Number.isSafeInteger(page) &&
        page > 0 &&
        page <= Math.max(1, Math.ceil(total / MUSIC_RANKING_PAGE_SIZE))
        ? page
        : 1;
}

// 점수 비공개 플레이어(hide_play_scores)는 랭킹에서 빠집니다. 순위도 나머지 사람끼리 다시 매깁니다.
// 비공개인 본인이 볼 때만 includeUserId로 자기 줄을 넣어 공개된 사람들 사이 내 자리를 보여 줍니다. 0 이면 아무도 넣지 않습니다.
function visiblePlayers(includeUserId: number) {
    return Prisma.sql`(u.hide_play_scores = false OR u.id = ${includeUserId})`;
}

export type ChartRankingMode = "basic" | "recital";

// Recital은 점수가 아니라 Recital 그레이드로 순위를 매깁니다. 0 은 Recital 기록이 없다는 뜻입니다.
function rankedPlaysWhere(
    chartId: number,
    includeUserId: number,
    mode: ChartRankingMode
): Prisma.PlayDataWhereInput {
    return {
        chartId: chartId,
        ...(mode === "recital"
            ? { gradeRecital: { gt: 0 } }
            : { score: { gt: 0 } }),
        user: {
            OR: [{ hidePlayScores: false }, { id: includeUserId }],
        },
    };
}

const queryChartRankingTotal = (
    chartId: number,
    includeUserId: number,
    mode: ChartRankingMode
) =>
    db.playData.count({
        where: rankedPlaysWhere(chartId, includeUserId, mode),
    });

const queryChartRanking = (
    chartId: number,
    requestedPage: number,
    includeUserId = 0,
    mode: ChartRankingMode = "basic"
) =>
    db.$transaction(
        async (transaction) => {
            const valueColumn =
                mode === "recital"
                    ? Prisma.sql`p.grade_recital`
                    : Prisma.sql`p.score`;
            const totalCount = await transaction.playData.count({
                where: rankedPlaysWhere(chartId, includeUserId, mode),
            });
            const page = normalizeRankingPage(requestedPage, totalCount);
            // 가져온 besttime은 달성 시각입니다. 계정 생성 시각과 동기화 시각은 관계없습니다.
            // 같은 점수는 먼저 달성한 사람이 앞에 서며 기준은 best_at 입니다. 시각 모름(예전 1970 자리표시)은 예전처럼 가장 이른 값으로 봅니다.
            const rows = await transaction.$queryRaw<unknown[]>`
            WITH ranked AS (
                SELECT p.user_id, p.rank, p.score, p.fc_type, p.grade_recital AS grade,
                    (RANK() OVER (ORDER BY ${valueColumn} DESC))::integer AS position,
                    ROW_NUMBER() OVER (ORDER BY ${valueColumn} DESC,
                        p.best_at ASC NULLS FIRST,
                        p.user_id ASC) AS row_number
                FROM play_data p JOIN users u ON u.id = p.user_id
                WHERE p.chart_id = ${chartId} AND ${valueColumn} > 0 AND ${visiblePlayers(includeUserId)}
            )
            SELECT r.position, r.rank, r.score, r.fc_type, r.grade, r.user_id,
                JSON_BUILD_OBJECT('id', u.id, 'username', u.username, 'avatar', u.avatar, 'country', u.country) AS "user"
            FROM ranked r JOIN users u ON u.id = r.user_id
            ORDER BY r.row_number
            OFFSET ${(page - 1) * MUSIC_RANKING_PAGE_SIZE} LIMIT ${MUSIC_RANKING_PAGE_SIZE}
        `;
            return {
                rows: chartRankingRowSchema.array().parse(rows),
                totalCount,
                page,
                pageSize: MUSIC_RANKING_PAGE_SIZE,
            };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
    );

// 채보별 태그는 인자로 정해지므로 부를 때마다 감쌉니다. 동기화가 바뀐 채보만 비울 수 있게 하려는 것입니다.
// 쪽 번호는 요청 값이라 그대로 키에 넣으면 없는 쪽마다 캐시 항목이 생깁니다. 캐시한 인원 수로 먼저 있는 쪽에 맞춥니다.
export async function getChartRanking(
    chartId: number,
    requestedPage: number,
    includeUserId = 0,
    mode: ChartRankingMode = "basic"
) {
    const options = {
        revalidate: PUBLIC_DATA_REVALIDATE_SECONDS,
        tags: [CACHE_TAGS.chartRankings, getChartRankingTag(chartId)],
    };
    const total = await unstable_cache(
        queryChartRankingTotal,
        ["music-detail-ranking-total-v1"],
        options
    )(chartId, includeUserId, mode);
    return unstable_cache(
        queryChartRanking,
        ["music-detail-ranking-v5"],
        options
    )(chartId, normalizeRankingPage(requestedPage, total), includeUserId, mode);
}

/** 곡선 위 사진은 참가자가 이 수 이하면 모두, 넘으면 상위 몇 명(과 나)만 보여 줍니다. */
const SCORE_PLAYERS_ALL_LIMIT = 30;
const SCORE_PLAYERS_TOP = 3;

function scorePlayersQuery(
    chartId: number,
    filter: Prisma.Sql,
    limit: number,
    includeUserId: number
) {
    return Prisma.sql`
        WITH ranked AS (
            SELECT p.user_id, p.rank, p.score, p.fc_type,
                (RANK() OVER (ORDER BY p.score DESC))::integer AS position,
                (ROW_NUMBER() OVER (ORDER BY p.score DESC,
                    p.best_at ASC NULLS FIRST,
                    p.user_id ASC))::integer AS row_number
            FROM play_data p JOIN users u ON u.id = p.user_id
            WHERE p.chart_id = ${chartId} AND p.score > 0 AND ${visiblePlayers(includeUserId)}
        )
        SELECT r.position, r.row_number, r.rank, r.score, r.fc_type, r.user_id,
            JSON_BUILD_OBJECT('id', u.id, 'username', u.username, 'avatar', u.avatar, 'country', u.country) AS "user"
        FROM ranked r JOIN users u ON u.id = r.user_id
        ${filter}
        ORDER BY r.row_number
        LIMIT ${limit}
    `;
}

const queryChartScorePlayers = async (
    chartId: number,
    totalCount: number,
    includeUserId = 0
) => {
    const limit =
        totalCount <= SCORE_PLAYERS_ALL_LIMIT
            ? SCORE_PLAYERS_ALL_LIMIT
            : SCORE_PLAYERS_TOP;
    const rows = await db.$queryRaw<unknown[]>(
        scorePlayersQuery(chartId, Prisma.empty, limit, includeUserId)
    );
    return chartScorePlayerSchema.array().parse(rows);
};

export function getChartScorePlayers(
    chartId: number,
    totalCount: number,
    includeUserId = 0
) {
    return unstable_cache(
        queryChartScorePlayers,
        ["music-detail-score-players-v2"],
        {
            revalidate: PUBLIC_DATA_REVALIDATE_SECONDS,
            tags: [CACHE_TAGS.chartRankings, getChartRankingTag(chartId)],
        }
    )(chartId, totalCount, includeUserId);
}

/** 상위 목록에 없는 나 한 줄입니다. 사람마다 달라 캐시하지 않습니다. 순위는 공개된 사람들 사이 내 자리입니다. */
export async function getChartScorePlayer(chartId: number, userId: number) {
    const rows = await db.$queryRaw<unknown[]>(
        scorePlayersQuery(
            chartId,
            Prisma.sql`WHERE r.user_id = ${userId}`,
            1,
            userId
        )
    );
    return chartScorePlayerSchema.array().parse(rows)[0] ?? null;
}
