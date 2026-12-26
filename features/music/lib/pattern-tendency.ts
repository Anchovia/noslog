import {
    type MeterLevel,
    PATTERN_STRENGTH_AXES,
    type PatternMetrics,
    patternReference,
    patternStrength,
    type PatternStrengthAxis,
} from "@/lib/chart-pattern/patternMetrics";

/** 항목별 세기입니다(0 부터 1, 100%는 기준 안 상위 1% 중앙값). null은 계산할 수 없다는 뜻입니다. */
export type PatternStrengths = Record<PatternStrengthAxis, number | null>;

export interface PatternTendency {
    /** 같은 난이도 공개 채보를 기준으로 합니다. */
    difficulty: PatternStrengths;
    /** 모든 공개 채보를 기준으로 합니다. */
    all: PatternStrengths;
    /** 변박 단계입니다. 기준과 상관없이 같고 null은 기록이 없다는 뜻입니다. */
    meter: MeterLevel | null;
    /** 채보 정보 줄에 쓰는 변속 횟수와 노트 종류별 개수입니다. 기준과 상관없이 같습니다. */
    tempoChanges: number;
    tenutoCount: number;
    glissandoCount: number;
    trillCount: number;
}

export interface PatternMetricRow extends PatternMetrics {
    chartId: number;
    difficulty: string;
}

type AxisReferences = Record<PatternStrengthAxis, number | null>;

/** 100%로 보는 값입니다. 난이도별과 전곡 두 벌입니다. 캐시에 담으므로 JSON 모양입니다. */
export interface PatternReferences {
    difficulty: Record<string, AxisReferences>;
    all: AxisReferences;
}

export function buildPatternReferences(
    rows: PatternMetricRow[]
): PatternReferences {
    const references = (peers: PatternMetricRow[]) =>
        Object.fromEntries(
            PATTERN_STRENGTH_AXES.map((axis) => [
                axis,
                patternReference(peers.map((peer) => peer[axis])),
            ])
        ) as AxisReferences;
    return {
        difficulty: Object.fromEntries(
            [...new Set(rows.map((row) => row.difficulty))].map(
                (difficulty) => [
                    difficulty,
                    references(
                        rows.filter((row) => row.difficulty === difficulty)
                    ),
                ]
            )
        ),
        all: references(rows),
    };
}

/** 그 채보의 원점수를 같은 난이도와 전곡 두 기준으로 바꿉니다. 원점수가 없으면(공개 채보가 없으면) null입니다. */
export function buildPatternTendency(
    rows: PatternMetricRow[],
    chartId: number,
    references: PatternReferences = buildPatternReferences(rows)
): PatternTendency | null {
    const row = rows.find((candidate) => candidate.chartId === chartId);
    if (!row) return null;
    const strengths = (peers: AxisReferences) =>
        Object.fromEntries(
            PATTERN_STRENGTH_AXES.map((axis) => [
                axis,
                patternStrength(row[axis], peers[axis]),
            ])
        ) as PatternStrengths;
    return {
        difficulty: strengths(references.difficulty[row.difficulty]),
        all: strengths(references.all),
        meter: row.chords,
        tempoChanges: row.tempoChanges,
        tenutoCount: row.tenutoCount,
        glissandoCount: row.glissandoCount,
        trillCount: row.trillCount,
    };
}
