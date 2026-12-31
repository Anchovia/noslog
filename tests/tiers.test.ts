import { describe, expect, it } from "vitest";

import { getJacketUrl } from "@/lib/music/jackets";
import {
    MAX_TIER_VALUE,
    MIN_TIER_VALUE,
    TIER_BAND_VALUES,
    formatTierValue,
    isTierGoalAchieved,
    formatOfficialChartLevel,
} from "@/lib/tiers/tier-scope";

describe("TIER_BAND_VALUES", () => {
    it("14.5부터 1.0까지 0.1 간격의 136개 서열 상수를 제공한다", () => {
        expect(TIER_BAND_VALUES).toHaveLength(136);
        expect(TIER_BAND_VALUES[0]).toBe(MAX_TIER_VALUE);
        expect(TIER_BAND_VALUES.at(-1)).toBe(MIN_TIER_VALUE);
        expect(
            TIER_BAND_VALUES.every(
                (value, index) =>
                    index === 0 ||
                    Math.round((TIER_BAND_VALUES[index - 1] - value) * 10) === 1
            )
        ).toBe(true);
    });
});

describe("formatTierValue", () => {
    it("서열표 상수를 소수점 한 자리로 표시한다", () => {
        expect(formatTierValue(14)).toBe("14.0");
        expect(formatTierValue(13.8)).toBe("13.8");
    });
});

describe("getJacketUrl", () => {
    it("로컬 자켓이 없으면 저장된 URL을 사용하고 HTTPS로 정규화한다", () => {
        expect(getJacketUrl("music-id", "http://example.com/jacket.jpg")).toBe(
            "https://example.com/jacket.jpg"
        );
    });

    it("로컬 자켓이 있으면 DB와 기존 매핑보다 우선 사용한다", () => {
        expect(
            getJacketUrl(
                "818b48940c2d17325904fbab68689046",
                "https://example.com/old-jacket.jpg"
            )
        ).toBe("/bg/818b48940c2d17325904fbab68689046.webp");
    });

    it("관리자가 직접 올린 자켓은 로컬 파일보다 먼저 사용한다", () => {
        const manual =
            "https://store.public.blob.vercel-storage.com/jackets/manual/818b48940c2d17325904fbab68689046/jacket-abc.png";
        expect(getJacketUrl("818b48940c2d17325904fbab68689046", manual)).toBe(
            manual
        );
    });

    it("수집한 자켓은 로컬 파일보다 뒤에 둔다", () => {
        expect(
            getJacketUrl(
                "818b48940c2d17325904fbab68689046",
                "https://store.public.blob.vercel-storage.com/jackets/818b48940c2d17325904fbab68689046-abc.png"
            )
        ).toBe("/bg/818b48940c2d17325904fbab68689046.webp");
    });

    it("저장된 자켓이 없으면 null을 반환한다 — 공식 jacket.html은 로그인이 필요해 후보가 아니다", () => {
        expect(getJacketUrl("unknown-music", null)).toBeNull();
    });
});

describe("목표별 서열표", () => {
    const sRecord = { score: 970_000, rank: "S", fc_type: 0 };
    const fcRecord = { score: 980_000, rank: "S", fc_type: 2 };
    const score990kRecord = { score: 990_000, rank: "S", fc_type: 0 };
    const pianistRecord = { score: 1_000_000, rank: "S", fc_type: 3 };

    it("각 목표의 달성 조건을 독립적으로 판정한다", () => {
        expect(isTierGoalAchieved(sRecord, "s")).toBe(true);
        expect(isTierGoalAchieved(sRecord, "990k")).toBe(false);
        // 990k는 점수만 봅니다. Full Combo 여부는 상관없습니다.
        expect(isTierGoalAchieved(fcRecord, "990k")).toBe(false);
        expect(isTierGoalAchieved(score990kRecord, "990k")).toBe(true);
        expect(isTierGoalAchieved(score990kRecord, "pianist")).toBe(false);
        expect(isTierGoalAchieved(pianistRecord, "990k")).toBe(true);
        expect(isTierGoalAchieved(pianistRecord, "pianist")).toBe(true);
    });

    it("Real과 일반 채보의 공식 레벨 표기를 구분한다", () => {
        expect(formatOfficialChartLevel("Expert", 12)).toBe("Lv.12");
        expect(formatOfficialChartLevel("Real", 2)).toBe("Real 2");
    });
});
