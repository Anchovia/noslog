import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// 서열 밴드 글자 토큰 규칙(docs/design/pages/tiers.md)은 밴드 색과 같은 색상을 쓰고 채도에서 OKLCH 명도만 0.30으로 두며 sRGB 밖이면 채도를 줄입니다.
const css = readFileSync(
    join(process.cwd(), "app/styles/tokens/colors.css"),
    "utf8"
);
const dark = css.slice(0, css.indexOf("html[data-theme"));
function token(name: string) {
    const match = dark.match(new RegExp(`--nl-${name}: (#[0-9a-f]{6});`));
    if (!match) throw new Error(`토큰 없음: ${name}`);
    return match[1];
}
const BANDS = [
    ["difficulty-normal", "normal"],
    ["tier-value-normal-hard", "normal-hard"],
    ["difficulty-hard", "hard"],
    ["tier-value-hard-expert", "hard-expert"],
    ["difficulty-expert", "expert"],
    ["tier-value-expert-real", "expert-real"],
    ["difficulty-real", "real"],
    ["tier-value-real-end", "real-end"],
    ["tier-value-end", "end"],
] as const;
const TEXT_LIGHTNESS = 0.3;

const toRgb = (hex: string) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const toLinear = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const fromLinear = (c: number) =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;

function toOklab([r, g, b]: number[]) {
    const [lr, lg, lb] = [r, g, b].map(toLinear);
    const l = Math.cbrt(
        0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb
    );
    const m = Math.cbrt(
        0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb
    );
    const s = Math.cbrt(
        0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb
    );
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}
function fromOklab(L: number, a: number, b: number) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
}
function deriveText(bandHex: string) {
    const [, a, b] = toOklab(toRgb(bandHex));
    const hue = Math.atan2(b, a);
    let chroma = Math.hypot(a, b);
    for (;;) {
        const linear = fromOklab(
            TEXT_LIGHTNESS,
            chroma * Math.cos(hue),
            chroma * Math.sin(hue)
        );
        if (linear.every((x) => x >= -1e-6 && x <= 1 + 1e-6)) {
            return (
                "#" +
                linear
                    .map((x) =>
                        Math.round(
                            fromLinear(Math.min(1, Math.max(0, x))) * 255
                        )
                            .toString(16)
                            .padStart(2, "0")
                    )
                    .join("")
            );
        }
        chroma *= 0.98;
    }
}
function luminance(hex: string) {
    const [r, g, b] = toRgb(hex).map(toLinear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

describe("서열 밴드 글자 토큰", () => {
    it.each(BANDS)(
        "%s 밴드의 글자 토큰은 규칙으로 계산한 값과 같다",
        (band, text) => {
            expect(token(`tier-text-${text}`)).toBe(deriveText(token(band)));
        }
    );
    it.each(BANDS)("%s 밴드 위 글자 대비가 4.5 이상이다", (band, text) => {
        expect(
            contrast(token(`tier-text-${text}`), token(band))
        ).toBeGreaterThanOrEqual(4.5);
    });
    it.each(BANDS)(
        "%s 밴드 위 달성 글자(primary/on-primary)도 4.5 이상이다",
        (band) => {
            expect(
                contrast(token("gray-100"), token(band))
            ).toBeGreaterThanOrEqual(4.5);
        }
    );
});
