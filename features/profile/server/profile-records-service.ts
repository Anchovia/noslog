import "server-only";

import { Prisma } from "@prisma/client";

import {
    PROFILE_RECORDS_PAGE_SIZE,
    profileRecordsPayloadSchema,
    type ProfileRecordsQuery,
} from "@/features/profile/schemas/public-profile-schema";
import db from "@/lib/db";
import { hasFullComboLamp } from "@/lib/music/clear-mark";
import { formatKstMinute } from "@/lib/profile/player-stats";

const BEST_LIMIT = 50;
/** 가져온 기록의 달성 시각입니다. 한 번도 안 한 채보의 자리 값(1970 년)은 날짜가 없는 것으로 봅니다. */
// 기록 시각 글자입니다. 모르면 null 이고(옛 1970 자리표시는 bestAt이 NULL) 그대로 둡니다.
export function recordPlayedAt(bestAt: Date | null | undefined) {
    return formatKstMinute(bestAt);
}

/** 프로필의 베스트와 고정 기록 줄이 함께 읽는 칸입니다. */
export const playSelect = {
    id: true,
    chartId: true,
    level: true,
    score: true,
    rank: true,
    fcType: true,
    bestAt: true,
    gradeBasic: true,
    gradeRecital: true,
    // 곡과 난이도는 채보 연결에서 가져옵니다.
    chart: {
        select: {
            musicIdx: true,
            difficulty: true,
            music: { select: { title: true, background: true } },
        },
    },
} as const;

/** 기록 한 줄의 공통 칸입니다. 순위와 기여 값은 부르는 쪽이 더합니다. */
export function toPlayItem(
    play: Prisma.PlayDataGetPayload<{ select: typeof playSelect }>,
    datesHidden: boolean
) {
    return {
        // 기록 행 번호는 모든 사람이 함께 쓰는 순번이라 처음 기록한 때를 가늠하게 합니다. 줄을 가르는 값은 채보 번호로 줍니다.
        id: play.chartId,
        musicIndex: play.chart.musicIdx,
        title: play.chart.music.title,
        background: play.chart.music.background,
        difficulty: play.chart.difficulty,
        level: play.level,
        score: play.score,
        rank: play.rank,
        fullCombo: hasFullComboLamp(play.fcType),
        playedAt: datesHidden ? null : recordPlayedAt(play.bestAt),
    };
}

/**
 * 기록마다 그 채보에서의 순위를 구합니다. 곡 상세 순위표와 같은 RANK로, 점수를 공개한 플레이어 중 나보다 높은 점수 수에 1 을 더합니다.
 * 비공개 플레이어 본인의 기록도 공개된 사람들 사이 내 자리로 셉니다.
 */
export async function getChartRanks(playIds: readonly number[]) {
    if (!playIds.length) return new Map<number, number>();
    const rows = await db.$queryRaw<{ id: number; position: number }[]>`
        SELECT p.id, (1 + (
            SELECT COUNT(*) FROM play_data q JOIN users u ON u.id = q.user_id
            WHERE q.chart_id = p.chart_id AND q.score > p.score
                AND q.user_id <> p.user_id AND u.hide_play_scores = false
        ))::integer AS position
        FROM play_data p
        WHERE p.id IN (${Prisma.join(playIds)}) AND p.chart_id IS NOT NULL AND p.score > 0
    `;
    return new Map(rows.map((row) => [row.id, row.position]));
}

/** 기록 탭 목록입니다. 베스트 50(공식 Grd 기여 상위) 또는 모든 기록을 고른 순으로 보여 줍니다. */
export async function getPublicProfileRecords(
    userId: number,
    requested: ProfileRecordsQuery,
    /** 본인이 자기 프로필을 볼 때는 플레이 활동을 숨겨도 달성일이 본인에게 보입니다. */
    { owner = false }: { owner?: boolean } = {}
) {
    const user = await db.user.findUnique({
        where: { id: userId },
        select: { hidePlayActivity: true },
    });
    if (!user) return null;
    // 플레이 활동이 비공개면 남에게 달성일을 주지 않습니다. 날짜 순서도 날짜를 드러내므로 기본 순으로 바꿉니다.
    const datesHidden = user.hidePlayActivity && !owner;
    const query: ProfileRecordsQuery =
        datesHidden && requested.sort === "recent"
            ? { ...requested, sort: "value" }
            : requested;
    const field = query.mode === "basic" ? "gradeBasic" : "gradeRecital";
    const best =
        query.view === "best"
            ? await db.playData.findMany({
                  where: { userId: userId, [field]: { gt: 0 } },
                  select: { id: true },
                  orderBy: [
                      { [field]: "desc" },
                      { score: "desc" },
                      { chartId: "asc" },
                      { id: "asc" },
                  ],
                  take: BEST_LIMIT,
              })
            : null;
    const positions = new Map(
        (best ?? []).map((play, index) => [play.id, index + 1])
    );
    const where: Prisma.PlayDataWhereInput = {
        userId: userId,
        score: { gt: 0 },
        ...(best ? { id: { in: best.map((play) => play.id) } } : {}),
        ...(query.q
            ? {
                  chart: {
                      music: {
                          title: { contains: query.q, mode: "insensitive" },
                      },
                  },
              }
            : {}),
    };
    // 최근 순은 기록 시각(best_at)으로 정하고, 시각을 모르는 기록은 예전 1970 자리표시처럼 맨 뒤에 둡니다.
    const orderBy: Prisma.PlayDataOrderByWithRelationInput[] =
        query.sort === "score"
            ? [{ score: "desc" }, { [field]: "desc" }, { id: "asc" }]
            : query.sort === "recent"
              ? [{ bestAt: { sort: "desc", nulls: "last" } }, { id: "asc" }]
              : query.sort === "title"
                ? [{ chart: { music: { title: "asc" } } }, { id: "asc" }]
                : [
                      { [field]: "desc" },
                      { score: "desc" },
                      { chartId: "asc" },
                      { id: "asc" },
                  ];
    const [total, plays] = await Promise.all([
        db.playData.count({ where }),
        db.playData.findMany({
            where,
            orderBy,
            skip: query.offset,
            take: PROFILE_RECORDS_PAGE_SIZE,
            select: playSelect,
        }),
    ]);
    const ranks = await getChartRanks(plays.map((play) => play.id));
    return profileRecordsPayloadSchema.parse({
        query,
        total,
        hasMore: query.offset + plays.length < total,
        items: plays.map((play) => ({
            ...toPlayItem(play, datesHidden),
            contribution: (play[field] ?? 0) > 0 ? play[field]! / 100 : null,
            chartRank: ranks.get(play.id) ?? null,
            position: positions.get(play.id) ?? null,
        })),
    });
}

/** 기록 탭 머리의 수입니다. 그 모드 Grd가 있는 기록을 셉니다(화면에서 옮겼습니다) */
export function countRecordsWithGrade(
    userId: number,
    field: "gradeBasic" | "gradeRecital"
) {
    return db.playData.count({ where: { userId, [field]: { gt: 0 } } });
}

/** 점수가 있는 기록 수입니다. */
export function countPlayedRecords(userId: number) {
    return db.playData.count({ where: { userId, score: { gt: 0 } } });
}
