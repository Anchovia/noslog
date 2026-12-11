/**
 * 스냅 확인은 에디터 스냅(1/1 ~ 1/32) 어느 격자에도 올라가지 않은 노트를 찾습니다.
 * osu! 에디터 검사 Unsnapped hitobjects와 같은 생각으로, 가장 가까운 격자에서 벗어난 노트를 목록으로 보이고 한 번에 맞춥니다.
 * 영상 추출은 박마다 격자를 골라 맞추고, 어느 격자에도 안 맞는 노트만 영상 위치 그대로 넣습니다. 그 노트가 여기 걸립니다.
 * 노트 시작만 봅니다(길이는 가져올 때 격자 단위로 맞춥니다)
 */
import type { ChartDocument, ChartNote, ChartTimingPoint } from "./schema";
import {
    activeTimingPoint,
    beatTicksOf,
    sortTimingPoints,
    tickToMilliseconds,
} from "./timing";

/** 에디터 스냅 선택지와 같은 격자입니다. */
const CHART_SNAP_CHECK_DIVISORS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32] as const;

export interface OffGridNote {
    id: string;
    tick: number;
    /** 가장 가까운 격자 자리입니다(같은 거리면 성긴 격자) */
    nearestTick: number;
    divisor: number;
    /** 가장 가까운 격자와 어긋난 정도입니다(ms, 양수는 늦습니다) */
    offsetMs: number;
}

function nearestGrid(
    tick: number,
    sorted: ChartTimingPoint[],
    ticksPerQuarter: number
) {
    const point = activeTimingPoint(sorted, tick);
    const beatTicks = beatTicksOf(point, ticksPerQuarter);
    const offset = tick - point.tick;
    let best = { tick, divisor: 1, distance: Number.POSITIVE_INFINITY };
    for (const divisor of CHART_SNAP_CHECK_DIVISORS) {
        const step = beatTicks / divisor;
        const snapped = point.tick + Math.round(offset / step) * step;
        const distance = Math.abs(tick - snapped);
        if (distance < best.distance - 1e-9) {
            best = { tick: snapped, divisor, distance };
        }
    }
    return best;
}

/** 격자에서 반 틱 넘게 벗어난 노트입니다(틱 순) */
export function findOffGridNotes(
    document: Pick<ChartDocument, "notes" | "timingPoints" | "ticksPerQuarter">
): OffGridNote[] {
    const sorted = sortTimingPoints(document.timingPoints);
    if (sorted.length === 0) return [];
    const result: OffGridNote[] = [];
    for (const note of document.notes) {
        const nearest = nearestGrid(
            note.tick,
            sorted,
            document.ticksPerQuarter
        );
        if (nearest.distance <= 0.5) continue;
        const nearestTick = Math.round(nearest.tick);
        result.push({
            id: note.id,
            tick: note.tick,
            nearestTick,
            divisor: nearest.divisor,
            offsetMs:
                tickToMilliseconds(
                    note.tick,
                    document.timingPoints,
                    document.ticksPerQuarter
                ) -
                tickToMilliseconds(
                    nearestTick,
                    document.timingPoints,
                    document.ticksPerQuarter
                ),
        });
    }
    return result.sort((a, b) => a.tick - b.tick || a.id.localeCompare(b.id));
}

/** 고른 노트를 가장 가까운 격자로 맞춥니다(길이와 칸은 그대로 둡니다) */
export function snapNotesToNearestGrid(
    document: Pick<ChartDocument, "notes" | "timingPoints" | "ticksPerQuarter">,
    ids: ReadonlySet<string>
): ChartNote[] {
    const nearest = new Map(
        findOffGridNotes(document).map((item) => [item.id, item.nearestTick])
    );
    return document.notes.map((note) => {
        const tick = ids.has(note.id) ? nearest.get(note.id) : undefined;
        return tick === undefined ? note : { ...note, tick };
    });
}
