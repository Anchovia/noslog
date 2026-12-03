import { describe, expect, it } from "vitest";

import {
    buildPatternSkill,
    gradeAchievement,
    PEER_GRADE_RANGE,
    type PatternPlay,
    personAxisValues,
} from "@/features/profile/lib/pattern-skill";
import { calculateBasicGrade } from "@/lib/music/basic-grade";

const NOTES = 1000;
const MAX_GRADE = calculateBasicGrade(
    {
        rank: "P",
        maxCombo: NOTES,
        isOnehand: false,
        judgeSjust: NOTES,
        judgeJust: 0,
        judgeGood: 0,
        judgeNear: 0,
        judgeMiss: 0,
    },
    { difficulty: "Expert", levelConstant: 12, noteCount: NOTES }
) as number;

function play(chartId: number, share: number): PatternPlay {
    return {
        chartId,
        gradeBasic: Math.round(MAX_GRADE * share),
        notes: NOTES,
        levelConstant: 12,
        difficulty: "Expert",
    };
}

describe("프로필 패턴 실력", () => {
    it("Grd 달성률은 그 채보 최대 Grd 대비, 최대를 알 수 없으면 null", () => {
        expect(gradeAchievement(play(1, 1))).toBe(1);
        expect(gradeAchievement(play(1, 0.5))).toBeCloseTo(0.5, 3);
        expect(gradeAchievement({ ...play(1, 1), notes: null })).toBeNull();
        expect(
            gradeAchievement({ ...play(1, 1), levelConstant: null })
        ).toBeNull();
    });

    it("칸마다 기여(세기 × 달성률)를 큰 순으로 0.95 씩 줄여 더해 0–100 으로, 계산할 수 없는 칸은 null", () => {
        const strengths = new Map<number, (number | null)[]>([
            [1, [1, 1, 0, 0.2, null]],
            [2, [1, 0, 0, 0.4, null]],
        ]);
        expect(
            personAxisValues([play(1, 1), play(2, 1), play(99, 1)], strengths)
        ).toEqual([10, 5, 0, 3, null]);
    });

    it("기록이 적으면 합이 작고, 낮은 기여는 순서만 뒤로 밀린다", () => {
        const strengths = new Map<number, (number | null)[]>([
            [1, [1, 0, 0, 0, 0]],
            [2, [0.5, 0, 0, 0, 0]],
        ]);
        expect(personAxisValues([play(1, 1)], strengths)[0]).toBe(5);
        expect(personAxisValues([play(2, 1), play(1, 1)], strengths)[0]).toBe(
            7
        );
    });

    it("상위 %는 나보다 높은 사람 수, 비교 값은 Grd ±100 안 평균", () => {
        const mine = { grade: 500000, axes: [40, null, 0, 0, 0] };
        const others = [
            { grade: 500000 + PEER_GRADE_RANGE, axes: [60, 10, 0, 0, 0] },
            { grade: 500000 + PEER_GRADE_RANGE + 1, axes: [80, 10, 0, 0, 0] },
            { grade: 500000, axes: [20, 10, 0, 0, 0] },
        ];
        const skill = buildPatternSkill(mine, others);
        expect(skill.axes[0]).toMatchObject({
            key: "stairs",
            mine: 40,
            topPercent: 75,
            peers: 40,
        });
        expect(skill.axes[1]).toMatchObject({ mine: null, topPercent: null });
    });
});
