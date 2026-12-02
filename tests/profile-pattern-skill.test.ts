import { describe, expect, it } from "vitest";

import {
    buildPatternSkill,
    PEER_GRADE_RANGE,
    personAxisValues,
} from "@/features/profile/lib/pattern-skill";

describe("프로필 패턴 실력", () => {
    it("베스트 채보의 칸별 세기 평균을 0–100 으로, 계산할 수 없는 칸은 null", () => {
        const strengths = new Map<number, (number | null)[]>([
            [1, [1, 0.5, 0, 0.2, null]],
            [2, [0, 0.5, 0, 0.4, null]],
        ]);
        expect(personAxisValues([1, 2, 99], strengths)).toEqual([
            50,
            50,
            0,
            30,
            null,
        ]);
    });

    it("상위 %는 나보다 높은 사람 수, 비교 값은 Grd ±200 안 평균", () => {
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
