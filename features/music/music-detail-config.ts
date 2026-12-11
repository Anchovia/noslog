export const rankAssetNames: Record<string, string> = {
    P: "p",
    S: "s",
    A2: "a2",
    "A+": "a2",
    A: "a",
    B2: "b2",
    "B+": "b2",
    B: "b",
    C: "c",
    D: "d",
};

/** 게임 등급 코드와 화면 표기(A2, A+, B2, B+)입니다. DB는 A2, B2로 저장합니다. */
export function rankDisplayName(rank: string) {
    const upper = rank.toUpperCase();
    return upper === "A2" ? "A+" : upper === "B2" ? "B+" : upper;
}
