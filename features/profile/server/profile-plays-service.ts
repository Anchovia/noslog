import "server-only";

import type {
    ProfileListQuery,
    ProfileMode,
} from "@/features/profile/schemas/public-profile-schema";
import {
    PROFILE_BATCH_SIZE,
    profileListPayloadSchema,
} from "@/features/profile/schemas/public-profile-schema";
import {
    getChartRanks,
    recordPlayedAt,
} from "@/features/profile/server/profile-records-service";
import {
    type ProfileVisibility,
    readProfileVisibility,
} from "@/features/profile/server/score-visibility";
import { calculateUserRating } from "@/features/rankings/server/player-rating-service";
import db from "@/lib/db";
import { hasFullComboLamp } from "@/lib/music/clear-mark";
import { formatKstPlayTime } from "@/lib/profile/player-stats";
import { BASIC_RATING_MAX } from "@/lib/tiers/basic-rating";

const musicFields = { title: true, background: true } as const;
const playFields = {
    id: true,
    chartId: true,
    level: true,
    score: true,
    rank: true,
    fcType: true,
    gradeBasic: true,
    gradeRecital: true,
    bestAt: true,
    // 곡과 난이도는 채보 연결에서 가져옵니다.
    chart: {
        select: {
            musicIdx: true,
            difficulty: true,
            music: { select: musicFields },
        },
    },
} as const;

/** 프로필 레이팅(기여 목록, 이력)은 랭킹과 같은 계산 한 벌을 씁니다. 0이면 레이팅이 없는 것으로 봅니다. */
export function getProfileRating(userId: number, mode: ProfileMode) {
    return calculateUserRating(userId, mode);
}

export async function getPublicProfilePlays(
    userId: number,
    query: ProfileListQuery,
    /** 본인이 자기 프로필을 볼 때입니다. 숨긴 플레이 활동도 본인에게는 보입니다. */
    {
        owner = false,
        visibility,
    }: { owner?: boolean; visibility?: ProfileVisibility } = {}
) {
    // 추가 요청마다 공개 여부를 다시 확인합니다. 이미 열려 있던
    // 탭도 같습니다. 숨긴 기록은 다른 사람에게 가져오거나 돌려주지 않습니다.
    const user = visibility ?? (await readProfileVisibility(userId));
    if (!user) return null;
    // 플레이 활동이 비공개면 남에게는 최근 플레이를 주지 않고 베스트 줄의 달성일도 뺍니다.
    const activityHidden = user.hidePlayActivity && !owner;
    if (query.kind === "recent") {
        if (activityHidden)
            return profileListPayloadSchema.parse({
                query,
                status: "hidden",
                items: [],
                hasMore: false,
            });
        const plays = await db.chartPlayHistory.findMany({
            where: { userId: userId },
            select: {
                id: true,
                playedAt: true,
                score: true,
                bestScore: true,
                rank: true,
                maxCombo: true,
                judgeNear: true,
                chart: {
                    select: {
                        difficulty: true,
                        level: true,
                        musicIdx: true,
                        noteCount: true,
                        music: { select: musicFields },
                    },
                },
            },
            orderBy: [{ playedAt: "desc" }, { id: "desc" }],
            skip: query.offset,
            take: query.limit + 1,
        });
        return profileListPayloadSchema.parse({
            query,
            status: "available",
            hasMore: plays.length > query.limit,
            items: plays.slice(0, query.limit).map((play) => ({
                id: play.id,
                musicIndex: play.chart.musicIdx,
                title: play.chart.music.title,
                background: play.chart.music.background,
                difficulty: play.chart.difficulty,
                level: play.chart.level,
                score: play.score,
                rank: play.rank,
                // FC는 NEAR 없는 풀콤보(무지개 F)입니다. NEAR가 섞인 풀콤보는 세지 않습니다.
                fullCombo:
                    play.rank === "P" ||
                    (play.chart.noteCount !== null &&
                        play.chart.noteCount > 0 &&
                        play.maxCombo >= play.chart.noteCount &&
                        (play.judgeNear ?? 0) === 0),
                contribution: null,
                playedAt: formatKstPlayTime(play.playedAt),
                // best_score는 그 판 직전까지의 최고 점수입니다(첫 플레이는 0). 모르면 표시하지 않습니다.
                newBest: play.bestScore !== null && play.score > play.bestScore,
            })),
        });
    }
    const field = query.mode === "basic" ? "gradeBasic" : "gradeRecital";
    if (query.metric === "grade") {
        const limit = 50;
        const plays =
            query.offset >= limit
                ? []
                : await db.playData.findMany({
                      where: { userId: userId, [field]: { gt: 0 } },
                      select: playFields,
                      orderBy: [
                          { [field]: "desc" },
                          { score: "desc" },
                          { chartId: "asc" },
                          { id: "asc" },
                      ],
                      skip: query.offset,
                      take: Math.min(
                          PROFILE_BATCH_SIZE + 1,
                          limit - query.offset
                      ),
                  });
        const shown = plays.slice(0, PROFILE_BATCH_SIZE);
        const ranks = await getChartRanks(shown.map((play) => play.id));
        return profileListPayloadSchema.parse({
            query,
            status: "available",
            hasMore: plays.length > PROFILE_BATCH_SIZE,
            items: shown.map((play, index) => ({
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
                contribution: (play[field] ?? 0) / 100,
                playedAt: activityHidden ? null : recordPlayedAt(play.bestAt),
                chartRank: ranks.get(play.id) ?? null,
                position: query.offset + index + 1,
            })),
        });
    }
    const rating = await getProfileRating(userId, query.mode);
    if (!rating)
        return profileListPayloadSchema.parse({
            query,
            status: "unavailable",
            items: [],
            hasMore: false,
        });
    const selected = rating.contributions.slice(
        query.offset,
        query.offset + PROFILE_BATCH_SIZE
    );
    const plays = selected.length
        ? await db.playData.findMany({
              where: {
                  userId: userId,
                  chartId: { in: selected.map((item) => item.chartId) },
              },
              select: playFields,
          })
        : [];
    const byChart = new Map(plays.map((play) => [play.chartId, play]));
    const ranks = await getChartRanks(plays.map((play) => play.id));
    return profileListPayloadSchema.parse({
        query,
        status: "available",
        hasMore:
            query.offset + PROFILE_BATCH_SIZE < rating.contributions.length,
        items: selected.flatMap((item) => {
            const play = byChart.get(item.chartId);
            return play
                ? [
                      {
                          id: play.chartId,
                          musicIndex: play.chart.musicIdx,
                          title: play.chart.music.title,
                          background: play.chart.music.background,
                          difficulty: play.chart.difficulty,
                          level: play.level,
                          score: play.score,
                          rank: play.rank,
                          fullCombo: hasFullComboLamp(play.fcType),
                          contribution:
                              (item.points / rating.theoreticalMax) *
                              BASIC_RATING_MAX,
                          playedAt: activityHidden
                              ? null
                              : recordPlayedAt(play.bestAt),
                          chartRank: ranks.get(play.id) ?? null,
                      },
                  ]
                : [];
        }),
    });
}
