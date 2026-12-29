import { CHART_TICKS_PER_QUARTER } from "./constants";
import type { ChartDocument, ChartTimingPoint } from "./schema";

const MINUTES_TO_MILLISECONDS = 60_000;

function stableFloat(value: number) {
    const rounded = Math.round(value * 1_000_000_000) / 1_000_000_000;
    return Object.is(rounded, -0) ? 0 : rounded;
}

export function sortTimingPoints(points: ChartTimingPoint[]) {
    return [...points].sort((a, b) => a.tick - b.tick || a.timeMs - b.timeMs);
}

export function activeTimingPoint(sorted: ChartTimingPoint[], tick: number) {
    let point = sorted[0];
    for (const candidate of sorted) {
        if (candidate.tick <= tick) point = candidate;
        else break;
    }
    return point;
}

export const beatTicksOf = (
    point: ChartTimingPoint,
    ticksPerQuarter: number = CHART_TICKS_PER_QUARTER
) => (ticksPerQuarter * 4) / point.denominator;

const pointsByTick = new WeakMap<ChartTimingPoint[], ChartTimingPoint[]>();
const pointsByTime = new WeakMap<ChartTimingPoint[], ChartTimingPoint[]>();

/** 정렬했을 때 조건을 만족하는 마지막 포인트를 찾습니다(없으면 맨 앞입니다). 노트, 트릴 조각, 패널마다 불려서 정렬은 배열마다 한 번만 합니다. */
function findAnchor(
    points: ChartTimingPoint[],
    cache: WeakMap<ChartTimingPoint[], ChartTimingPoint[]>,
    compare: (a: ChartTimingPoint, b: ChartTimingPoint) => number,
    reached: (point: ChartTimingPoint) => boolean
) {
    if (points.length === 1) return points[0];
    let sorted = cache.get(points);
    if (!sorted) {
        sorted = [...points].sort(compare);
        cache.set(points, sorted);
    }
    let low = 0;
    let high = sorted.length;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (reached(sorted[middle])) low = middle + 1;
        else high = middle;
    }
    return sorted[Math.max(0, low - 1)];
}

export function tickToMilliseconds(
    tick: number,
    points: ChartTimingPoint[],
    ticksPerQuarter: number
) {
    const anchor = findAnchor(
        points,
        pointsByTick,
        (a, b) => a.tick - b.tick || a.timeMs - b.timeMs,
        (point) => point.tick <= tick
    );
    return stableFloat(
        anchor.timeMs +
            ((tick - anchor.tick) * MINUTES_TO_MILLISECONDS) /
                anchor.bpm /
                ticksPerQuarter
    );
}

/** 마지막으로 끝나는 노트의 시각(ms)입니다. 노트가 없으면 0입니다. */
export function getLastNoteEndMs(
    document: Pick<ChartDocument, "notes" | "timingPoints" | "ticksPerQuarter">
) {
    return document.notes.reduce(
        (latest, note) =>
            Math.max(
                latest,
                tickToMilliseconds(
                    note.tick + note.durationTicks,
                    document.timingPoints,
                    document.ticksPerQuarter
                )
            ),
        0
    );
}

export function millisecondsToTick(
    timeMs: number,
    points: ChartTimingPoint[],
    ticksPerQuarter: number
) {
    const anchor = findAnchor(
        points,
        pointsByTime,
        (a, b) => a.timeMs - b.timeMs || a.tick - b.tick,
        (point) => point.timeMs <= timeMs
    );
    return stableFloat(
        anchor.tick +
            ((timeMs - anchor.timeMs) * anchor.bpm * ticksPerQuarter) /
                MINUTES_TO_MILLISECONDS
    );
}

export function snapTick(
    tick: number,
    divisor: number,
    ticksPerQuarter: number
) {
    const step = (ticksPerQuarter * 4) / divisor;
    return Math.round(tick / step) * step;
}

export function moveTickBySnapSteps(
    tick: number,
    divisor: number,
    ticksPerQuarter: number,
    steps: number
) {
    const step = (ticksPerQuarter * 4) / divisor;
    const wholeSteps = Math.trunc(steps);
    if (wholeSteps === 0) return stableFloat(tick);
    const position = tick / step;
    const baseIndex =
        wholeSteps > 0
            ? Math.floor(position + 0.000000001)
            : Math.ceil(position - 0.000000001);
    return stableFloat((baseIndex + wholeSteps) * step);
}

interface BeatMarker {
    tick: number;
    timeMs: number;
    accent: boolean;
}

interface SnapGridMarker {
    tick: number;
    timeMs: number;
    subdivision: number;
}

interface MeasurePanel {
    index: number;
    startMs: number;
    endMs: number;
}

export interface MeasureMarker extends BeatMarker {
    measureNumber: number;
    bpm: number;
    numerator: number;
    denominator: number;
    showBpm: boolean;
    showTimeSignature: boolean;
}

export function greatestCommonDivisor(first: number, second: number) {
    let left = Math.abs(Math.round(first));
    let right = Math.abs(Math.round(second));
    while (right !== 0) {
        const remainder = left % right;
        left = right;
        right = remainder;
    }
    return Math.max(1, left);
}

export function getSnapGridSubdivision(snapIndex: number, divisor: number) {
    const safeDivisor = Math.max(1, Math.round(divisor));
    const position =
        ((Math.round(snapIndex) % safeDivisor) + safeDivisor) % safeDivisor;
    if (position === 0) return 1;
    return safeDivisor / greatestCommonDivisor(position, safeDivisor);
}

export function getSnapGridMarkers(
    points: ChartTimingPoint[],
    ticksPerQuarter: number,
    divisor: number,
    startMs: number,
    endMs: number
) {
    if (
        endMs <= startMs ||
        points.length === 0 ||
        !Number.isFinite(divisor) ||
        divisor <= 0
    ) {
        return [] satisfies SnapGridMarker[];
    }

    const sorted = sortTimingPoints(points);
    const stepTicks = (ticksPerQuarter * 4) / divisor;
    const markers: SnapGridMarker[] = [];

    for (let index = 0; index < sorted.length; index += 1) {
        const point = sorted[index];
        const nextPoint = sorted[index + 1];
        const segmentStartMs = Math.max(startMs, point.timeMs);
        const segmentEndMs = Math.min(endMs, nextPoint?.timeMs ?? endMs);
        if (segmentEndMs < segmentStartMs) continue;

        const firstVisibleTick = millisecondsToTick(
            segmentStartMs,
            [point],
            ticksPerQuarter
        );
        const firstSnapIndex = Math.ceil(
            (firstVisibleTick - 0.000001) / stepTicks
        );

        for (let snapIndex = firstSnapIndex; ; snapIndex += 1) {
            const tick = stableFloat(snapIndex * stepTicks);
            const timeMs = tickToMilliseconds(tick, [point], ticksPerQuarter);
            if (timeMs > segmentEndMs + 0.001) break;
            if (
                timeMs >= startMs - 0.001 &&
                timeMs <= endMs + 0.001 &&
                (!nextPoint || timeMs < nextPoint.timeMs - 0.001)
            ) {
                markers.push({
                    tick,
                    timeMs,
                    subdivision: getSnapGridSubdivision(snapIndex, divisor),
                });
            }
        }
    }

    return markers;
}

export function getBeatMarkers(
    points: ChartTimingPoint[],
    ticksPerQuarter: number,
    startMs: number,
    endMs: number
) {
    if (endMs <= startMs || points.length === 0) return [];

    const sorted = sortTimingPoints(points);
    const markers: BeatMarker[] = [];

    for (let index = 0; index < sorted.length; index += 1) {
        const point = sorted[index];
        const nextPoint = sorted[index + 1];
        const segmentStartMs = Math.max(startMs, point.timeMs);
        const segmentEndMs = Math.min(endMs, nextPoint?.timeMs ?? endMs);
        if (segmentEndMs < segmentStartMs) continue;

        const beatTicks = beatTicksOf(point, ticksPerQuarter);
        const firstBeatIndex = Math.ceil(
            (millisecondsToTick(segmentStartMs, [point], ticksPerQuarter) -
                point.tick) /
                beatTicks
        );

        for (let beatIndex = Math.max(0, firstBeatIndex); ; beatIndex += 1) {
            const tick = point.tick + beatIndex * beatTicks;
            const timeMs = tickToMilliseconds(tick, [point], ticksPerQuarter);
            if (timeMs > segmentEndMs + 0.001) break;
            if (
                timeMs >= startMs - 0.001 &&
                timeMs <= endMs + 0.001 &&
                (!nextPoint || timeMs < nextPoint.timeMs - 0.001)
            ) {
                markers.push({
                    tick,
                    timeMs,
                    accent: beatIndex % point.numerator === 0,
                });
            }
        }
    }

    return markers;
}

export function getMeasureMarkers(
    points: ChartTimingPoint[],
    ticksPerQuarter: number,
    endMs: number
) {
    if (points.length === 0) {
        return [] satisfies MeasureMarker[];
    }

    const sorted = sortTimingPoints(points);
    if (endMs <= sorted[0].timeMs) {
        return [] satisfies MeasureMarker[];
    }
    const rangeStartMs = Math.min(0, sorted[0].timeMs);
    const boundaries = getBeatMarkers(
        sorted,
        ticksPerQuarter,
        rangeStartMs,
        endMs
    ).filter((marker) => marker.accent);

    return boundaries.map((marker, index) => {
        const timingPointIndex = sorted.findIndex(
            (point) =>
                Math.abs(point.tick - marker.tick) <= 0.000001 &&
                Math.abs(point.timeMs - marker.timeMs) <= 0.001
        );
        const activePoint =
            timingPointIndex >= 0
                ? sorted[timingPointIndex]
                : (sorted.findLast((point) => point.tick <= marker.tick) ??
                  sorted[0]);
        const previousPoint =
            timingPointIndex > 0 ? sorted[timingPointIndex - 1] : null;
        const isTimingPoint = timingPointIndex >= 0;

        return {
            ...marker,
            measureNumber: index + 1,
            bpm: activePoint.bpm,
            numerator: activePoint.numerator,
            denominator: activePoint.denominator,
            showBpm:
                isTimingPoint &&
                (previousPoint === null ||
                    activePoint.bpm !== previousPoint.bpm),
            showTimeSignature:
                isTimingPoint &&
                (previousPoint === null ||
                    activePoint.numerator !== previousPoint.numerator ||
                    activePoint.denominator !== previousPoint.denominator),
        };
    });
}

const VIEWER_LAST_PANEL_MEASURES = 4;

function getMeasureDurationMs(point: ChartTimingPoint) {
    return (
        (MINUTES_TO_MILLISECONDS / point.bpm) *
        ((4 * point.numerator) / point.denominator)
    );
}

/** 뷰어가 만드는 마디 표시 수를 셉니다. 표시를 만들지 않고 타이밍 구간마다 나눗셈으로 셉니다. */
export function countChartMeasures(document: ChartDocument) {
    const sorted = sortTimingPoints(document.timingPoints);
    const endTicks = document.notes
        .map((note) => note.tick + note.durationTicks)
        .sort((first, second) => first - second);
    let contentEndMs = 0;
    let anchorIndex = 0;
    for (const tick of endTicks) {
        while (sorted[anchorIndex + 1]?.tick <= tick) anchorIndex += 1;
        const anchor = sorted[anchorIndex];
        contentEndMs = Math.max(
            contentEndMs,
            anchor.timeMs +
                ((tick - anchor.tick) * MINUTES_TO_MILLISECONDS) /
                    anchor.bpm /
                    document.ticksPerQuarter
        );
    }
    // 뷰어는 마지막 패널을 채우려고 내용 끝의 박자로 4마디 뒤까지 표시를 만들고 그 구간의 다음 포인트 박자도 씁니다.
    const active =
        sorted.findLast((point) => point.timeMs <= contentEndMs + 0.001) ??
        sorted[0];
    const endMs = Math.max(
        document.durationMs,
        Math.max(contentEndMs, active.timeMs, sorted[0].timeMs) +
            getMeasureDurationMs(active) * VIEWER_LAST_PANEL_MEASURES +
            1
    );
    return sorted.reduce((count, point, index) => {
        const segmentEndMs = Math.min(
            endMs,
            sorted[index + 1]?.timeMs ?? endMs
        );
        if (segmentEndMs <= point.timeMs) return count;
        return (
            count + (segmentEndMs - point.timeMs) / getMeasureDurationMs(point)
        );
    }, 0);
}

export function getMeasurePanels(
    points: ChartTimingPoint[],
    ticksPerQuarter: number,
    durationMs: number,
    measuresPerPanel = 4,
    { completeLastPanel = false }: { completeLastPanel?: boolean } = {}
) {
    const chartEndMs = Math.max(0, durationMs);
    if (
        (chartEndMs === 0 && !completeLastPanel) ||
        points.length === 0 ||
        !Number.isFinite(ticksPerQuarter) ||
        ticksPerQuarter <= 0
    ) {
        return [
            {
                index: 0,
                startMs: 0,
                endMs: chartEndMs,
            },
        ] satisfies MeasurePanel[];
    }

    const allSorted = sortTimingPoints(points);
    const sorted = completeLastPanel
        ? allSorted.filter((point) => point.timeMs <= chartEndMs + 0.001)
        : allSorted;
    if (sorted.length === 0) {
        sorted.push(allSorted[0]);
    }
    const panelMeasureCount = Math.max(1, Math.round(measuresPerPanel));
    const activePoint =
        sorted.findLast((point) => point.timeMs <= chartEndMs + 0.001) ??
        sorted[0];
    const measureDurationMs = getMeasureDurationMs(activePoint);
    const boundarySearchEndMs = completeLastPanel
        ? Math.max(chartEndMs, activePoint.timeMs, sorted[0].timeMs) +
          measureDurationMs * panelMeasureCount +
          1
        : chartEndMs;
    const rangeStartMs = Math.min(0, sorted[0].timeMs);
    const measureBoundaries: number[] = [];

    for (let index = 0; index < sorted.length; index += 1) {
        const point = sorted[index];
        const nextPoint = sorted[index + 1];
        const segmentStartMs = Math.max(rangeStartMs, point.timeMs);
        const segmentEndMs = Math.min(
            boundarySearchEndMs,
            nextPoint?.timeMs ?? boundarySearchEndMs
        );
        if (segmentEndMs < segmentStartMs) continue;

        const beatTicks = beatTicksOf(point, ticksPerQuarter);
        const measureTicks = beatTicks * point.numerator;
        const firstVisibleTick = millisecondsToTick(
            segmentStartMs,
            [point],
            ticksPerQuarter
        );
        const firstMeasureIndex = Math.max(
            0,
            Math.ceil((firstVisibleTick - point.tick - 0.000001) / measureTicks)
        );

        for (let measureIndex = firstMeasureIndex; ; measureIndex += 1) {
            const tick = point.tick + measureIndex * measureTicks;
            const timeMs = tickToMilliseconds(tick, [point], ticksPerQuarter);
            if (timeMs > segmentEndMs + 0.001) break;
            if (
                timeMs >= rangeStartMs - 0.001 &&
                (!nextPoint || timeMs < nextPoint.timeMs - 0.001)
            ) {
                measureBoundaries.push(timeMs);
            }
        }
    }

    const boundaries = measureBoundaries
        .sort((first, second) => first - second)
        .filter(
            (timeMs, index, values) =>
                index === 0 || Math.abs(timeMs - values[index - 1]) > 0.001
        );
    if (boundaries.length === 0) {
        return [
            {
                index: 0,
                startMs: 0,
                endMs: chartEndMs,
            },
        ] satisfies MeasurePanel[];
    }

    const lastBoundaryAtOrBeforeStart = boundaries.findLastIndex(
        (timeMs) => timeMs <= 0.001
    );
    const anchorIndex =
        lastBoundaryAtOrBeforeStart >= 0 ? lastBoundaryAtOrBeforeStart : 0;
    const panels: MeasurePanel[] = [];
    let panelStartMs = 0;
    let measureCount = 0;

    for (let index = anchorIndex + 1; index < boundaries.length; index += 1) {
        const boundaryMs = boundaries[index];
        if (boundaryMs <= 0.001) continue;
        measureCount += 1;
        if (measureCount < panelMeasureCount) continue;

        const panelEndMs = completeLastPanel
            ? boundaryMs
            : Math.min(chartEndMs, boundaryMs);
        if (panelEndMs > panelStartMs + 0.001) {
            panels.push({
                index: panels.length,
                startMs: panelStartMs,
                endMs: panelEndMs,
            });
            panelStartMs = panelEndMs;
        }
        measureCount = 0;
        if (panelStartMs >= chartEndMs - 0.001) break;
    }

    if (
        (!completeLastPanel && panelStartMs < chartEndMs - 0.001) ||
        panels.length === 0
    ) {
        panels.push({
            index: panels.length,
            startMs: panelStartMs,
            endMs: chartEndMs,
        });
    }

    return panels;
}

export function formatEditorTime(timeMs: number) {
    const safe = Math.max(0, Math.round(timeMs));
    const minutes = Math.floor(safe / 60_000);
    const seconds = Math.floor((safe % 60_000) / 1_000);
    const milliseconds = safe % 1_000;
    return `${minutes}:${String(seconds).padStart(2, "0")}.${String(
        milliseconds
    ).padStart(3, "0")}`;
}

export function formatRevisionDateTime(value: string | number | Date) {
    const timestamp =
        value instanceof Date ? value.getTime() : new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return "-";

    // KST는 일광 절약 시간이 없으므로 실행 환경의 로케일에 맡기지 않고
    // UTC 기준으로 9시간을 더해 항상 같은 24시간 문자열을 만듭니다.
    const kst = new Date(timestamp + 9 * 60 * 60 * 1_000);
    const month = String(kst.getUTCMonth() + 1).padStart(2, "0");
    const day = String(kst.getUTCDate()).padStart(2, "0");
    const hour = String(kst.getUTCHours()).padStart(2, "0");
    const minute = String(kst.getUTCMinutes()).padStart(2, "0");

    return `${month}. ${day}. ${hour}:${minute}`;
}

export function formatBpm(bpm: number) {
    return bpm.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}
