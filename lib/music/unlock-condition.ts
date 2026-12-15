import { type Difficulty, DIFFICULTY_ORDER } from "@/lib/music/difficulty";

/**
 * 해금 조건 원문(BEMANIWiki의 Op.3での解禁方法 문서, 일본어)을 해석합니다.
 * 줄마다 이벤트 이름(별조각 수)이 있습니다. `, `로 시작하는 줄은 앞 이벤트가 끝난 뒤 옮겨 간 곳입니다.
 * 괄호 숫자가 4개면 Normal/Hard/Expert/Real, 3개면 Normal/Hard/Expert, 1개면 곡 전체입니다.
 * 숫자 3개 줄과 1개 줄이 같이 있으면 1개 줄이 Real 몫입니다(예를 들어 第四章 (19/29/33), 第八章 (20)).
 * 괄호 설명문은 버립니다(解禁不要(誰でもプレー可能), 解禁不要). 줄 전체가 곡 이름 뒤 [난이도]解禁で出現 꼴이면 앞 곡 조건으로 봅니다.
 */
export interface UnlockStep {
    /** 이벤트나 곡 묶음 이름(원문)입니다. 번역 사전의 source_text입니다. */
    name: string;
    /** 이 난이도의 필요 별조각 수입니다. 원문에 없으면 null입니다. */
    stardust: number | null;
    /** 앞 이벤트가 끝난 뒤 옮겨 간 곳입니다. */
    moved: boolean;
    /** 다른 곡의 이 난이도를 해금해야 나타납니다. */
    requires: { title: string; difficulty: string } | null;
}

interface ParsedLine {
    name: string;
    counts: number[] | null;
    moved: boolean;
    requires: UnlockStep["requires"];
}

function parseLine(line: string): ParsedLine | null {
    let text = line.trim();
    if (!text) return null;
    const moved = text.startsWith("→");
    if (moved) text = text.slice(1).trim();
    const match = text.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    if (!match) return { name: text, counts: null, moved, requires: null };
    const name = match[1].trim();
    const inside = match[2].trim();
    if (/^\d+(\s*\/\s*\d+)*$/.test(inside))
        return {
            name,
            counts: inside.split("/").map((value) => Number(value.trim())),
            moved,
            requires: null,
        };
    const requires = inside.match(/^「(.+)」\[(\w+)\]解禁で出現$/);
    if (!name && requires)
        return {
            name: "",
            counts: null,
            moved,
            requires: { title: requires[1], difficulty: requires[2] },
        };
    // 모르는 설명문은 이름이 없으면 원문 그대로 이름으로 씁니다.
    return { name: name || text, counts: null, moved, requires: null };
}

/** 이 난이도에 해당하는 해금 단계입니다. 원문이 없으면 빈 배열입니다. */
export function unlockStepsFor(
    raw: string | null | undefined,
    difficulty: Difficulty
): UnlockStep[] {
    if (!raw?.trim()) return [];
    const lines = raw
        .split("\n")
        .map(parseLine)
        .filter((line): line is ParsedLine => line !== null);
    const index = DIFFICULTY_ORDER[difficulty];
    const splitReal =
        lines.some((line) => line.counts?.length === 3) &&
        lines.some((line) => line.counts?.length === 1);
    return lines
        .filter((line) => {
            if (!splitReal || !line.counts) return true;
            if (line.counts.length === 3) return index < 3;
            if (line.counts.length === 1) return index === 3;
            return true;
        })
        .map((line) => ({
            name: line.name,
            stardust: !line.counts
                ? null
                : line.counts.length === 1
                  ? line.counts[0]
                  : (line.counts[index] ?? null),
            moved: line.moved,
            requires: line.requires,
        }));
}
