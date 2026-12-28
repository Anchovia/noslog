import { describe, expect, it } from "vitest";

import {
    getMissCount,
    getSJustRate,
    selectScoreImprovements,
} from "@/lib/music/score-trend";

describe("베스트 스코어 추이", () => {
    it("시간순 기록에서 최고점이 상승한 기록을 모두 남긴다", () => {
        const records = [
            { id: 1, score: 900000 },
            { id: 2, score: 920000 },
            { id: 3, score: 910000 },
            { id: 4, score: 920000 },
            { id: 5, score: 950000 },
        ];

        expect(selectScoreImprovements(records)).toEqual([
            { id: 1, score: 900000 },
            { id: 2, score: 920000 },
            { id: 5, score: 950000 },
        ]);
    });

    it("점수가 없는 기록은 추이에 포함하지 않는다", () => {
        expect(
            selectScoreImprovements([
                { id: 1, score: 0 },
                { id: 2, score: 0 },
            ])
        ).toEqual([]);
    });

    it("최근 판정 추이 MISS 는 NEAR 를 빼고 MISS 만 센다", () => {
        expect(getMissCount({ judge_miss: 15 })).toBe(15);
        expect(getMissCount({ judge_miss: null })).toBeNull();
    });

    it("전체 판정 중 S-Just 비율을 소수점 한 자리로 계산한다", () => {
        expect(
            getSJustRate({
                judge_sjust: 1485,
                judge_just: 77,
                judge_good: 27,
                judge_miss: 15,
                judge_near: 0,
            })
        ).toBe(92.6);
        expect(
            getSJustRate({
                judge_sjust: null,
                judge_just: 0,
                judge_good: 0,
                judge_miss: 0,
                judge_near: 0,
            })
        ).toBeNull();
    });
});
