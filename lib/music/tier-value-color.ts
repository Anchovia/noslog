/**
 * 서열 값(1.0부터 14.5)의 글자 색입니다. 아홉 칸 계단이고 칸 안은 단색입니다.
 * 칸마다 아래 끝은 포함하고 위 끝은 포함하지 않습니다. 1 아래는 Normal입니다.
 * Normal 1부터 4.5, N-H 4.5부터 8, Hard 8부터 9.625, H-E 9.625부터 11.25, Expert 11.25부터 12.15,
 * E-R 12.15부터 13.05, Real 13.05부터 13.775, R-끝 13.775부터 14.5, 끝 14.5 이상입니다.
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

/** 밴드 색 위에 올리는 글자 색이며 밴드 색마다 짝이 되는 토큰입니다. */
export function tierValueTextColor(value: number) {
    return (
        STEPS.find(([limit]) => value < limit)?.[2] ?? "var(--nl-tier-text-end)"
    );
}
