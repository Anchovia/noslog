import "server-only";

import db from "@/lib/db";
import { getMaxBasicGrade } from "@/lib/music/max-grade";

type Difficulty = Parameters<typeof getMaxBasicGrade>[2];

type ChartLimit = {
    id: number;
    noteCount: number | null;
    levelConstant: number | null;
};

/** 곡 index:난이도, 노트 수, 상수입니다. 모르는 값은 null이고 판정과 콤보 검사를 건너뜁니다. */
export type ChartLimitMap = Map<string, ChartLimit>;

type SyncedChartValues = {
    difficulty: Difficulty;
    score: number;
    rank: string;
    judge: [number, number, number, number, number];
    maxCombo: number;
    gradeBasic: number;
    // 최근 플레이에는 없고 전체 기록에만 있습니다.
    gradeRecital?: number;
};

// Recital 최대 Grd 식은 확인되지 않았습니다. 운영 기록 11,751건에서 Basic 최대의 1.181배까지 나와 여유를 두고 잡습니다.
const RECITAL_GRADE_LIMIT_RATIO = 1.25;
// 값이 비어 있어도 Grd 상한은 적용되게 합니다. 공식 레벨 최고 14의 상수보다 크고, 제안 칸의 노트 수 상한과 같습니다.
const UNKNOWN_LEVEL_CONSTANT = 15;
const UNKNOWN_NOTE_COUNT = 9999;

export async function loadChartLimits(): Promise<ChartLimitMap> {
    const charts = await db.musicChart.findMany({
        select: {
            id: true,
            musicIdx: true,
            difficulty: true,
            noteCount: true,
            levelConstant: true,
        },
    });
    return new Map(
        charts.map((chart) => [
            `${chart.musicIdx}:${chart.difficulty}`,
            {
                id: chart.id,
                noteCount: chart.noteCount ?? null,
                levelConstant: chart.levelConstant ?? null,
            },
        ])
    );
}

// 북마클릿이 보내는 값은 사용자가 꾸밀 수 있습니다. 그 채보로 낼 수 없는 값이면 그 줄을 저장하지 않습니다.
// 판정이 모두 0인 줄은 플레이하지 않은 채보라 판정 합은 보지 않습니다.
export function isWithinChartLimits(
    limit: ChartLimit | undefined,
    values: SyncedChartValues
) {
    if (!isRankConsistent(values.score, values.rank)) return false;
    if (!limit) return true;
    const { noteCount } = limit;
    if (noteCount != null) {
        const judged = values.judge.reduce((sum, count) => sum + count, 0);
        if (judged !== 0 && judged !== noteCount) return false;
        if (values.maxCombo > noteCount) return false;
    }
    return isGradeWithinLimit(limit, values);
}

// 등급은 점수로 정해집니다(P = 1,000,000, S = 950,000 이상). 점수와 어긋난 등급은 꾸민 값으로 봅니다.
function isRankConsistent(score: number, rank: string) {
    const top = rank.toUpperCase();
    if (score === 1_000_000) return top === "P";
    if (score >= 950_000) return top === "S";
    return top !== "P" && top !== "S";
}

function isGradeWithinLimit(
    { noteCount, levelConstant }: Omit<ChartLimit, "id">,
    values: Pick<
        SyncedChartValues,
        "difficulty" | "gradeBasic" | "gradeRecital"
    >
) {
    const maxGrade =
        getMaxBasicGrade(
            levelConstant || UNKNOWN_LEVEL_CONSTANT,
            noteCount || UNKNOWN_NOTE_COUNT,
            values.difficulty
        ) ?? 0;
    return (
        values.gradeBasic <= maxGrade &&
        (values.gradeRecital ?? 0) <= maxGrade * RECITAL_GRADE_LIMIT_RATIO
    );
}

/** 값 검사에 걸린 채보 중 저장된 기록이 범위 안인 것만 남깁니다. 값이 빈 동안 들어온 위조 기록은 남기지 않습니다. */
export async function selectKeptChartIds(userId: number, chartIds: number[]) {
    const records = await db.playData.findMany({
        where: { userId, chartId: { in: chartIds } },
        select: {
            chartId: true,
            gradeBasic: true,
            gradeRecital: true,
            chart: {
                select: {
                    difficulty: true,
                    noteCount: true,
                    levelConstant: true,
                },
            },
        },
    });
    return records
        .filter(({ chart, gradeBasic, gradeRecital }) =>
            isGradeWithinLimit(chart, {
                difficulty: chart.difficulty,
                gradeBasic,
                gradeRecital: gradeRecital ?? undefined,
            })
        )
        .map((record) => record.chartId);
}
