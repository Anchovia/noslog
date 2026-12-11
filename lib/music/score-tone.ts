export type StatTone =
    | "rank-1"
    | "rank-2"
    | "rank-3"
    | "rank"
    | "s"
    | "990k"
    | "pianist"
    | "fc"
    | "grade-1"
    | "grade-2"
    | "grade-3"
    | "grade-4"
    | "grade-5";

/** 점수와 목표 색 구간(S 950k, 990k, Pianist)입니다. FC 여부는 보지 않습니다. */
export function scoreTone(score: number): StatTone | undefined {
    if (score >= 1_000_000) return "pianist";
    if (score >= 990_000) return "990k";
    if (score >= 950_000) return "s";
    return undefined;
}

/** 스코어 등급과 색입니다. 등급 글자에는 990k가 없어 S와 P만 칠합니다. */
export function gradeTone(
    grade: string | null | undefined
): StatTone | undefined {
    if (grade === "P") return "pianist";
    if (grade === "S") return "s";
    return undefined;
}

/** 순위와 순위표가 같은 색을 씁니다(1, 2, 3은 시상 색, 그 밖은 subdued) */
export function rankTone(
    rank: number | null | undefined
): StatTone | undefined {
    if (!rank) return undefined;
    return rank === 1
        ? "rank-1"
        : rank === 2
          ? "rank-2"
          : rank === 3
            ? "rank-3"
            : "rank";
}

/**
 * Grd와 레이팅 구간 색입니다. 두 모드와 두 값이 같은 기준을 씁니다. 6,000 아래는 기본 글자색입니다.
 * 6,000은 등급 B, 6,500은 등급 A, 7,000은 S, 7,500은 990k, 8,000은 Pianist입니다.
 */
const GRADE_BAND_CUTS = [6000, 6500, 7000, 7500, 8000] as const;
export function gradeBandTone(
    value: number | null | undefined
): StatTone | undefined {
    if (value === null || value === undefined) return undefined;
    const band = GRADE_BAND_CUTS.filter((cut) => value >= cut).length;
    return band ? (`grade-${band}` as StatTone) : undefined;
}

/**
 * 이미지(공유 카드)용 검정 명판 다크 값입니다. 카드는 CSS 변수를 못 읽어 tokens/colors.css 다크 값을 옮겨 둡니다.
 * 값이 토큰과 같은지는 tests/grade-band-tone.test.ts가 확인합니다. 키는 exam-tier-low처럼 같은 이름의 토큰에 대응합니다.
 */
export const EXAM_TIER_DARK_HEX = {
    low: "#b6720d",
    mid: "#b0b3ba",
    high: "#dab156",
    top: "#36cfb0",
    peak: "#b9f2ff",
    // exam-badge-ground 토큰이며 surface-canvas와 같은 값입니다.
    ground: "#000000",
} as const;

/**
 * 이미지(공유 카드)용 다크 값입니다. 카드는 CSS 변수를 못 읽어 tokens/colors.css 다크 값을 그대로 옮겨 둡니다.
 * 값이 토큰과 같은지는 tests/grade-band-tone.test.ts가 tokens/colors.css를 읽어 확인합니다.
 */
export const STAT_TONE_DARK_HEX: Partial<Record<StatTone, string>> = {
    // content-subdued이며 1부터 3위도 같은 글자 단계입니다.
    "rank-1": "#b0b3ba",
    // content-subdued
    "rank-2": "#b0b3ba",
    // content-subdued
    "rank-3": "#b0b3ba",
    // content-subdued
    rank: "#b0b3ba",
    // score-grade-b
    "grade-1": "#459fbe",
    // score-grade-a
    "grade-2": "#f56757",
    // score-goal-s
    "grade-3": "#e3cb53",
    // score-goal-990k
    "grade-4": "#f7c481",
};
