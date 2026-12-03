/**
 * 서열 값(1.0 부터 14.5), 글자 색. 아홉 칸 계단, 칸 안은 단색이다.
 * 칸마다 아래 끝은 포함하고 위 끝은 포함하지 않는다. 1 아래는 Normal.
 * Normal 1 부터 4.5, N-H 4.5 부터 8, Hard 8 부터 9.625, H-E 9.625 부터 11.25, Expert 11.25 부터 12.15,
 * E-R 12.15 부터 13.05, Real 13.05 부터 13.775, R-끝 13.775 부터 14.5, 끝 14.5 이상
 */
const STEPS: [number, string, string][] = [
    [4.5, "var(--nl-difficulty-normal)", "var(--nl-tier-text-normal)"],
    [8, "var(--nl-tier-value-normal-hard)", "var(--nl-tier-text-normal-hard)"],
    [9.625, "var(--nl-difficulty-hard)", "var(--nl-tier-text-hard)"],
    [
        11.25,
        "var(--nl-tier-value-hard-expert)",
        "var(--nl-tier-text-hard-expert)",
    ],
    [12.15, "var(--nl-difficulty-expert)", "var(--nl-tier-text-expert)"],
    [
        13.05,
        "var(--nl-tier-value-expert-real)",
        "var(--nl-tier-text-expert-real)",
    ],
    [13.775, "var(--nl-difficulty-real)", "var(--nl-tier-text-real)"],
    [14.5, "var(--nl-tier-value-real-end)", "var(--nl-tier-text-real-end)"],
];

export function tierValueColor(value: number) {
    return (
        STEPS.find(([limit]) => value < limit)?.[1] ??
        "var(--nl-tier-value-end)"
    );
}

/** 밴드 색 위에 올리는 글자 색: 밴드 색마다 짝이 되는 토큰 */
export function tierValueTextColor(value: number) {
    return (
        STEPS.find(([limit]) => value < limit)?.[2] ?? "var(--nl-tier-text-end)"
    );
}
