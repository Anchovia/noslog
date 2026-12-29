import "server-only";

import { unstable_cache } from "next/cache";

import { getCachedPatternMetricRows } from "@/features/music/server/pattern-metrics";
import {
    buildPatternSkill,
    chartStrengths,
    type PatternPerson,
    type PatternPlay,
    personAxisValues,
} from "@/features/profile/lib/pattern-skill";
import { PUBLIC_DATA_REVALIDATE_SECONDS } from "@/lib/cache-policy";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";

interface PlayRow {
    user_id: number;
    chart_id: number;
    grade_basic: number;
    notes: number | null;
    level_constant: number | null;
    difficulty: string;
    grade: number;
}

/** 점수 비공개 사람은 비교 대상에서 뺍니다. */
async function loadPopulation(): Promise<
    { userId: number; grade: number; axes: (number | null)[] }[]
> {
    const [metrics, rows] = await Promise.all([
        getCachedPatternMetricRows(),
        db.$queryRaw<PlayRow[]>`
            SELECT play.user_id, play.chart_id, play.grade_basic,
                   COALESCE(
                       chart.note_count,
                       play.judge_sjust + play.judge_just + play.judge_good + play.judge_near + play.judge_miss
                   ) AS notes,
                   chart.level_constant, chart.difficulty::text AS difficulty,
                   stats.grade_basic AS grade
            FROM play_data play
            JOIN music_charts chart ON chart.id = play.chart_id
            JOIN users u ON u.id = play.user_id AND u.hide_play_scores = false
            JOIN player_stats stats ON stats.user_id = play.user_id AND stats.grade_basic > 0
            WHERE play.grade_basic > 0
        `,
    ]);
    const strengths = chartStrengths(metrics);
    const byUser = new Map<number, { grade: number; plays: PatternPlay[] }>();
    for (const row of rows) {
        const person = byUser.get(row.user_id) ?? {
            grade: row.grade,
            plays: [],
        };
        person.plays.push({
            chartId: row.chart_id,
            gradeBasic: row.grade_basic,
            notes: row.notes,
            levelConstant: row.level_constant,
            difficulty: row.difficulty,
        });
        byUser.set(row.user_id, person);
    }
    return [...byUser].map(([userId, person]) => ({
        userId,
        grade: person.grade,
        axes: personAxisValues(person.plays, strengths),
    }));
}

const getCachedPopulation = unstable_cache(
    loadPopulation,
    ["profile-pattern-population-v2"],
    {
        // 점수 비공개 전환과 계정 삭제는 비교 대상만 바꿔 patternPopulation만 비웁니다.
        tags: [CACHE_TAGS.patternMetrics, CACHE_TAGS.patternPopulation],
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
    const [rows, metrics] = await Promise.all([
        db.playData.findMany({
            where: { userId, gradeBasic: { gt: 0 } },
            select: {
                chartId: true,
                gradeBasic: true,
                judgeSjust: true,
                judgeJust: true,
                judgeGood: true,
                judgeNear: true,
                judgeMiss: true,
                chart: {
                    select: {
                        noteCount: true,
                        levelConstant: true,
                        difficulty: true,
                    },
                },
            },
        }),
        getCachedPatternMetricRows(),
    ]);
    const plays: PatternPlay[] = rows.map((play) => {
        const judges = [
            play.judgeSjust,
            play.judgeJust,
            play.judgeGood,
            play.judgeNear,
            play.judgeMiss,
        ];
        return {
            chartId: play.chartId,
            gradeBasic: play.gradeBasic,
            notes:
                play.chart.noteCount ??
                (judges.every((value) => value !== null)
                    ? judges.reduce((sum, value) => sum + value, 0)
                    : null),
            levelConstant: play.chart.levelConstant,
            difficulty: play.chart.difficulty,
        };
    });
    const strengths = chartStrengths(metrics);
    const mine: PatternPerson = {
        grade,
        axes: personAxisValues(plays, strengths),
    };
    if (mine.axes.every((value) => value === null)) return null;
    return buildPatternSkill(
        mine,
        population.filter((person) => person.userId !== userId)
    );
}
