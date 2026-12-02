import type {
    PatternRatings,
    PatternSummary,
} from "@/features/music/schemas/community-schema";
import { PATTERN_AXES } from "@/features/music/schemas/community-schema";
import type { TierGoal, TierMode, TierRecord } from "@/lib/tiers/tier-scope";
import { isTierGoalAchieved, isTierModeGoal } from "@/lib/tiers/tier-scope";

// 지금 기록(Prisma 이름, 2026-10-16 D1-B) — 달성 판정은 서열표 응답과 같은 TierRecord 모양으로 본다
export function canContributeGoalVote(
    record: {
        score: number;
        rank: string;
        fcType: number;
        gradeRecital: number | null;
    } | null,
    mode: TierMode,
    goal: TierGoal
) {
    const tierRecord: TierRecord | null = record && {
        score: record.score,
        rank: record.rank,
        fc_type: record.fcType,
    };
    return (
        isTierModeGoal(mode, goal) &&
        isTierGoalAchieved(tierRecord, goal) &&
        (mode === "basic" || (record?.gradeRecital ?? 0) > 0)
    );
}

export function aggregatePatternRatings(
    evaluations: PatternRatings[]
): PatternSummary {
    return Object.fromEntries(
        PATTERN_AXES.map((axis) => {
            const values = evaluations.flatMap((evaluation) =>
                evaluation[axis] === null ? [] : [evaluation[axis]]
            );
            return [
                axis,
                {
                    count: values.length,
                    weak: values.filter((value) => value === 0).length,
                    strong: values.filter((value) => value === 2).length,
                },
            ];
        })
    ) as PatternSummary;
}

export function summarizeGoalVotes(values: number[]) {
    const sorted = [...values].sort((a, b) => a - b);
    const quantile = (position: number) => {
        const index = (sorted.length - 1) * position;
        const lower = Math.floor(index);
        return (
            sorted[lower] +
            (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower)
        );
    };
    const distribution = Array.from(new Set(sorted)).map((value) => ({
        value,
        count: sorted.filter((item) => item === value).length,
    }));
    return {
        count: sorted.length,
        mean: sorted.length
            ? sorted.reduce((sum, value) => sum + value, 0) / sorted.length
            : null,
        median: sorted.length ? quantile(0.5) : null,
        lowerQuartile: sorted.length ? quantile(0.25) : null,
        upperQuartile: sorted.length ? quantile(0.75) : null,
        distribution,
    };
}
