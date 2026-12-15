/**
 * 공유 카드(이미지) 색은 tokens/colors.css의 다크 값입니다. 카드는 CSS 변수를 못 읽어 값을 옮겨 둡니다.
 * 값이 토큰과 같은지는 tests/profile-card-colors.test.ts가 tokens/colors.css를 읽어 확인합니다.
 * 값 색(Grd 구간, 순위)과 검정 명판은 lib/music/score-tone.ts의 STAT_TONE_DARK_HEX와 EXAM_TIER_DARK_HEX를 씁니다.
 */
export const PROFILE_CARD_DARK_HEX = {
    /** 기본 글자 */
    // content-default
    ink: "#dcdee3",
    /** 국기 테두리 */
    // content-default
    flagBorder: "#dcdee3",
    /** 라벨, 모드, 기준일, 아래 줄 글자, 지구본 */
    // content-subdued
    subdued: "#b0b3ba",
    /** 칸 사이 세로선 */
    // border-divider
    divider: "#ffffff0d",
    /** 사진 없는 아바타 면 */
    // surface-surface
    emptySurface: "#16171b",
    /** 아바타 링과 장식입니다. 금색 테두리는 토큰 값이 아니라 지금 hex 그대로 씁니다. */
    gold: "#d6b56d",
    /** 아래 줄 FC */
    // achievement-full-combo
    fullCombo: "#d4f6ef",
    /** 아래 줄 S(score-goal-s) */
    // score-goal-s
    s: "#e3cb53",
} as const;

/** 아래 줄 P와 Pianist 구간 숫자입니다. score-goal-pianist-1/2/3 세 색 그라데이션 글자를 씁니다. */
export const PROFILE_CARD_PIANIST_STOPS = [
    "#e9bcf2",
    "#eab7d4",
    "#f7c6ad",
] as const;
export const PROFILE_CARD_PIANIST_TEXT = {
    backgroundImage: `linear-gradient(90deg, ${PROFILE_CARD_PIANIST_STOPS.join(", ")})`,
    backgroundClip: "text",
    color: "transparent",
} as const;

/** 카드 장식의 반투명 색입니다. 다크 값 hex에 투명도만 더합니다. */
export function profileCardAlpha(hex: string, alpha: number) {
    const [red, green, blue] = [1, 3, 5].map((index) =>
        parseInt(hex.slice(index, index + 2), 16)
    );
    return `rgba(${red},${green},${blue},${alpha})`;
}
