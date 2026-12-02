import type { PatternMetricRow } from "@/features/music/lib/pattern-tendency";
import {
    PROFILE_PATTERN_AXES,
    type ProfilePatternSkill,
} from "@/features/profile/schemas/profile-pattern-schema";
import {
    patternReference,
    patternStrength,
} from "@/lib/chart-pattern/patternMetrics";

// 공식 Grd 는 ×100 정수로 저장한다
export const PEER_GRADE_RANGE = 200 * 100;
export const PATTERN_SKILL_RECORDS = 50;

type Strengths = (number | null)[];

export function chartStrengths(rows: PatternMetricRow[]) {
    const references = {
        stairs: patternReference(rows.map((row) => row.stairs)),
        repetition: patternReference(rows.map((row) => row.repetition)),
        polyrhythm: patternReference(rows.map((row) => row.polyrhythm)),
        offset: patternReference(rows.map((row) => row.offset)),
    };
    return new Map<number, Strengths>(
        rows.map((row) => [
            row.chartId,
            PROFILE_PATTERN_AXES.map((axis) =>
                axis === "chords"
                    ? row.chords === null
                        ? null
                        : row.chords / 3
                    : patternStrength(row[axis], references[axis])
            ),
        ])
    );
}

export function personAxisValues(
    chartIds: readonly number[],
    strengths: Map<number, Strengths>
): (number | null)[] {
    return PROFILE_PATTERN_AXES.map((_, index) => {
        const values = chartIds
            .map((chartId) => strengths.get(chartId)?.[index] ?? null)
            .filter((value): value is number => value !== null);
        return values.length
            ? Math.round(
                  (values.reduce((sum, value) => sum + value, 0) /
                      values.length) *
                      100
              )
            : null;
    });
}

export interface PatternPerson {
    grade: number;
    axes: (number | null)[];
}

export function buildPatternSkill(
    mine: PatternPerson,
    others: readonly PatternPerson[]
): ProfilePatternSkill {
    return {
        axes: PROFILE_PATTERN_AXES.map((key, index) => {
            const value = mine.axes[index];
            const comparable = others.filter(
                (other) => other.axes[index] !== null
            );
            const higher = comparable.filter(
                (other) => (other.axes[index] as number) > (value ?? 0)
            ).length;
            const near = comparable.filter(
                (other) =>
                    Math.abs(other.grade - mine.grade) <= PEER_GRADE_RANGE
            );
            return {
                key,
                mine: value,
                topPercent:
                    value === null
                        ? null
                        : Math.max(
                              1,
                              Math.ceil(
                                  ((higher + 1) / (comparable.length + 1)) * 100
                              )
                          ),
                peers: near.length
                    ? near.reduce(
                          (sum, other) => sum + (other.axes[index] as number),
                          0
                      ) / near.length
                    : null,
            };
        }),
    };
}
