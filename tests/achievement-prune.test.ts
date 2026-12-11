import { describe, expect, it } from "vitest";

import {
    examGradeScore,
    staleAchievementRows,
    type AchievementMetrics,
} from "@/features/achievements/achievement-definitions";

const metrics = {
    pianistCharts: { value: 6 },
    sRankCharts: { value: 686 },
    examBasic: { value: examGradeScore(4) },
    categoryBM: { value: 30, total: 222 },
} as AchievementMetrics;

describe("기준에 못 미치는 단계 빼기(2026-09-25 R1)", () => {
    it("없어진 업적 · 없는 등급 · 기준 미달 단계만 고른다", () => {
        const rows = [
            // 새 기준 10곡에 6곡이라 미달입니다.
            { id: 1, key: "pianist", tier: 1 },
            // 없어진 업적입니다.
            { id: 2, key: "bingo", tier: 1 },
            // 기준 500은 686 이하라 남깁니다.
            { id: 3, key: "s-rank", tier: 4 },
            // 기준 1000은 686보다 커서 미달입니다.
            { id: 4, key: "s-rank", tier: 5 },
            // 5급 이상 단계는 4급 합격이라 남깁니다.
            { id: 5, key: "exam-basic", tier: 2 },
            // 3급 이상 단계는 미달입니다.
            { id: 6, key: "exam-basic", tier: 3 },
            // 25%는 56곡인데 30곡이라 미달입니다.
            { id: 7, key: "category-bm", tier: 2 },
            // 10%는 23곡이라 남깁니다.
            { id: 8, key: "category-bm", tier: 1 },
            // 없는 등급입니다.
            { id: 9, key: "s-rank", tier: 7 },
        ];
        expect(
            staleAchievementRows(rows, metrics).map((row) => row.id)
        ).toEqual([1, 2, 4, 6, 7, 9]);
    });
});
