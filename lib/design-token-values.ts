/** 글자 역할 값은 tokens/typography.css의 `.noslog-ui` 블록과 같습니다. 모든 언어가 같은 값이라 라틴과 CJK가 같습니다. */
const TYPE_ROLE = {
    pageTitleSize: 24,
    pageTitleLineHeight: 32,
    sectionTitleSize: 18,
    sectionTitleLineHeight: 24,
    lineHeightUi: 20,
    lineHeightBody: 22,
    dialogTitleLineHeight: 28,
    trackingDetailEm: 0,
    weightStrong: 700,
    weightHeading: 700,
} as const;

/**
 * CSS 변수를 읽지 못하는 그림(공유 카드 이미지, 캔버스)이 쓰는 토큰 값으로, `app/styles/tokens/`의 값을 옮긴 것입니다.
 * 토큰을 바꾸면 여기도 같이 바꿉니다. DOM이 있는 곳은 `readTokenPixels`로 토큰을 직접 읽습니다.
 */
export const TOKEN_VALUES = {
    spacing: {
        0: 0,
        2: 2,
        4: 4,
        6: 6,
        8: 8,
        12: 12,
        16: 16,
        20: 20,
        24: 24,
        32: 32,
        40: 40,
        48: 48,
        56: 56,
        64: 64,
    },
    typeSize: {
        12: 12,
        13: 13,
        14: 14,
        16: 16,
        18: 18,
        20: 20,
        24: 24,
        32: 32,
        40: 40,
    },
    lineHeight: {
        16: 16,
        18: 18,
        20: 20,
        22: 22,
        24: 24,
        28: 28,
        32: 32,
        48: 48,
    },
    weight: {
        regular: 400,
        medium: 500,
        semibold: 600,
        bold: 700,
    },
    radius: {
        small: 4,
        control: 8,
        large: 10,
        overlay: 16,
        box: 16,
        field: 12,
        full: 9999,
    },
    stroke: {
        default: 1,
        strong: 2,
    },
    typeRole: { latin: TYPE_ROLE, cjk: TYPE_ROLE },
} as const;
