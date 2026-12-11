import { describe, expect, it } from "vitest";

import {
    getGradeProgress,
    getMaxBasicGrade,
    getMaxRecitalGrade,
} from "@/lib/music/max-grade";

describe("getMaxBasicGrade", () => {
    it("matches recorded Pianist grades", () => {
        // 운영 기록의 Pianist(전부 JUST, 풀콤보) grade_basic입니다.
        expect(getMaxBasicGrade(6, 292, "Hard")).toBe(5927);
        expect(getMaxBasicGrade(6, 887, "Hard")).toBe(5963);
        expect(getMaxBasicGrade(7, 581, "Hard")).toBe(6935);
        expect(getMaxBasicGrade(7, 518, "Hard")).toBe(6930);
        expect(getMaxBasicGrade(5, 354, "Hard")).toBe(4942);
        expect(getMaxBasicGrade(7, 662, "Hard")).toBe(6941);
    });

    it("uses the Expert coefficient for Real and half-step constants", () => {
        expect(getMaxBasicGrade(13.5, 1000, "Real")).toBe(
            getMaxBasicGrade(13.5, 1000, "Expert")
        );
        // 13.5 x 1.5 x 9.9 x (95500 + 1000) / 1200 = 16121.53이고 정수로 16121입니다(1004의 1의 자리를 버리면 1000입니다)
        expect(getMaxBasicGrade(13.5, 1004, "Real")).toBe(16121);
        // 4 x 1 x 9.9 x (95500 + 300) / 1200 = 3161.4이고 정수로 3161입니다.
        expect(getMaxBasicGrade(4, 300, "Normal")).toBe(3161);
    });

    it("returns null when the constant or note count is unknown", () => {
        expect(getMaxBasicGrade(null, 500, "Real")).toBeNull();
        expect(getMaxBasicGrade(12, null, "Expert")).toBeNull();
        expect(getMaxBasicGrade(12, 0, "Expert")).toBeNull();
    });
});

describe("getGradeProgress", () => {
    it("fills the bar by the share of the maximum grade", () => {
        expect(getGradeProgress(9505, 14359)).toBeCloseTo(0.662, 3);
        expect(getGradeProgress(14359, 14359)).toBe(1);
    });

    it("stays empty without a record or a known maximum and never overflows", () => {
        expect(getGradeProgress(null, 14359)).toBe(0);
        expect(getGradeProgress(9505, null)).toBe(0);
        expect(getGradeProgress(15000, 14359)).toBe(1);
    });
});

describe("getMaxRecitalGrade", () => {
    it("식 값을 소수 둘째 자리 아래 버림으로 낸다", () => {
        expect(getMaxRecitalGrade(6, 300, "Normal")).toBe(
            Math.floor(9300 * (6 / 20 + (3 * 216) / 14000))
        );
    });
    it("Real 은 Expert 와 같고 Hard 는 1.25 배다", () => {
        expect(getMaxRecitalGrade(10, 800, "Real")).toBe(
            getMaxRecitalGrade(10, 800, "Expert")
        );
        expect(getMaxRecitalGrade(8, 600, "Hard")).toBe(
            Math.floor(1.25 * 9600 * (8 / 20 + (3 * 512) / 14000))
        );
    });
    it("상수나 노트 수를 모르면 null", () => {
        expect(getMaxRecitalGrade(null, 500, "Real")).toBeNull();
        expect(getMaxRecitalGrade(12, null, "Expert")).toBeNull();
    });
});
