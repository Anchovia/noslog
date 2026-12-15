import "server-only";

import db from "@/lib/db";

/** `곡 index:난이도` 꼴의 채보 id 입니다. 동기화 한 번에 여러 단계가 같이 씁니다. */
export type ChartIdMap = Map<string, number>;

export async function loadChartIds(): Promise<ChartIdMap> {
    const charts = await db.musicChart.findMany({
        select: { id: true, musicIdx: true, difficulty: true },
    });
    return new Map(
        charts.map((chart) => [
            `${chart.musicIdx}:${chart.difficulty}`,
            chart.id,
        ])
    );
}
