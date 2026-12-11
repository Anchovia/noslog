import type { PatternMetricRow } from "@/features/music/lib/pattern-tendency";
import {
    PROFILE_PATTERN_AXES,
    type ProfilePatternSkill,
} from "@/features/profile/schemas/profile-pattern-schema";
import {
    patternReference,
    patternStrength,
} from "@/lib/chart-pattern/patternMetrics";
import { calculateBasicGrade } from "@/lib/music/basic-grade";

// 공식 Grd는 x100 정수로 저장합니다.
export const PEER_GRADE_RANGE = 100 * 100;
// 기여가 큰 순으로 한 곡씩 내려갈 때마다 곱하는 값입니다(osu! 성능 점수 합산과 같은 꼴입니다).
export const PATTERN_SKILL_DECAY = 0.95;
// 만점 기여가 끝없이 이어질 때의 합(1 / (1 - 감쇠))입니다. 값을 0 부터 100으로 바꾸는 기준으로 씁니다.
const PATTERN_SKILL_CEILING = 1 / (1 - PATTERN_SKILL_DECAY);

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

export interface PatternPlay {
    chartId: number;
    gradeBasic: number;
    notes: number | null;
    levelConstant: number | null;
    difficulty: string;
}

/** 이 채보에서 낼 수 있는 최대 Basic Grd 대비 낸 Grd입니다(0 부터 1). 최대를 알 수 없으면 null입니다. */
export function gradeAchievement(play: PatternPlay) {
    const notes = play.notes;
    if (!notes || notes <= 0) return null;
    const max = calculateBasicGrade(
        {
            rank: "P",
            maxCombo: notes,
            isOnehand: false,
            judgeSjust: notes,
            judgeJust: 0,
            judgeGood: 0,
            judgeNear: 0,
            judgeMiss: 0,
        },
        {
            difficulty: play.difficulty,
            levelConstant: play.levelConstant,
            noteCount: notes,
        }
    );
    if (!max) return null;
    return Math.min(1, play.gradeBasic / max);
}

/**
 * 칸마다 기록의 기여(칸 세기 x Grd 달성률)를 구해 큰 순으로 줄 세웁니다. 순서대로 0.95씩 줄여 가며 더한 값을
 * 0 부터 100으로 바꿉니다. 기록을 자르지 않고 전부 씁니다.
 */
export function personAxisValues(
    plays: readonly PatternPlay[],
    strengths: Map<number, Strengths>
): (number | null)[] {
    const rated = plays
        .map((play) => ({
            chartId: play.chartId,
            achievement: gradeAchievement(play),
        }))
        .filter(
            (play): play is { chartId: number; achievement: number } =>
                play.achievement !== null
        );
    return PROFILE_PATTERN_AXES.map((_, index) => {
        const contributions = rated
            .map((play) => {
                const strength = strengths.get(play.chartId)?.[index] ?? null;
                return strength === null ? null : strength * play.achievement;
            })
            .filter((value): value is number => value !== null)
            .sort((a, b) => b - a);
        if (!contributions.length) return null;
        const total = contributions.reduce(
            (sum, value, order) => sum + value * PATTERN_SKILL_DECAY ** order,
            0
        );
        return Math.round((total / PATTERN_SKILL_CEILING) * 100);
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
