import "server-only";

import { unstable_cache } from "next/cache";

import { getCachedPatternMetricRows } from "@/features/music/server/pattern-metrics";
import {
    buildPatternSkill,
    chartStrengths,
    PATTERN_SKILL_RECORDS,
    type PatternPerson,
    personAxisValues,
} from "@/features/profile/lib/pattern-skill";
import { PUBLIC_DATA_REVALIDATE_SECONDS } from "@/lib/cache-policy";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";

interface BestRow {
    user_id: number;
    chart_id: number;
    grade: number;
}

/** 점수 비공개 사람은 비교 대상에서 뺀다 */
async function loadPopulation(): Promise<
    { userId: number; grade: number; axes: (number | null)[] }[]
> {
    const [metrics, rows] = await Promise.all([
        getCachedPatternMetricRows(),
        db.$queryRaw<BestRow[]>`
            SELECT ranked.user_id, ranked.chart_id, stats.grade_basic AS grade
            FROM (
                SELECT play.user_id, play.chart_id,
                       row_number() OVER (
                           PARTITION BY play.user_id
                           ORDER BY play.grade_basic DESC, play.score DESC, play.chart_id ASC, play.id ASC
                       ) AS position
                FROM play_data play
                WHERE play.grade_basic > 0
            ) ranked
            JOIN users u ON u.id = ranked.user_id AND u.hide_play_scores = false
            JOIN player_stats stats ON stats.user_id = ranked.user_id AND stats.grade_basic > 0
            WHERE ranked.position <= ${PATTERN_SKILL_RECORDS}
        `,
    ]);
    const strengths = chartStrengths(metrics);
    const byUser = new Map<number, { grade: number; charts: number[] }>();
    for (const row of rows) {
        const person = byUser.get(row.user_id) ?? {
            grade: row.grade,
            charts: [],
        };
        person.charts.push(row.chart_id);
        byUser.set(row.user_id, person);
    }
    return [...byUser].map(([userId, person]) => ({
        userId,
        grade: person.grade,
        axes: personAxisValues(person.charts, strengths),
    }));
}

const getCachedPopulation = unstable_cache(
    loadPopulation,
    ["profile-pattern-population-v1"],
    {
        tags: [CACHE_TAGS.patternMetrics],
        revalidate: PUBLIC_DATA_REVALIDATE_SECONDS,
    }
);

export async function getProfilePatternSkill(userId: number) {
    const [population, own] = await Promise.all([
        getCachedPopulation(),
        db.playerStats.findUnique({
            where: { userId },
            select: { gradeBasic: true },
        }),
    ]);
    const grade = own?.gradeBasic ?? 0;
    if (grade <= 0) return null;
    const chartIds = (
        await db.playData.findMany({
            where: { userId, gradeBasic: { gt: 0 } },
            select: { chartId: true },
            orderBy: [
                { gradeBasic: "desc" },
                { score: "desc" },
                { chartId: "asc" },
                { id: "asc" },
            ],
            take: PATTERN_SKILL_RECORDS,
        })
    ).map((row) => row.chartId);
    const strengths = chartStrengths(await getCachedPatternMetricRows());
    const mine: PatternPerson = {
        grade,
        axes: personAxisValues(chartIds, strengths),
    };
    if (mine.axes.every((value) => value === null)) return null;
    return buildPatternSkill(
        mine,
        population.filter((person) => person.userId !== userId)
    );
}
