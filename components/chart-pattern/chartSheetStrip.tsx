"use client";

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import type {
    KeyboardEvent,
    PointerEvent as ReactPointerEvent,
    ReactNode,
} from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import type { ChartDocument } from "@/lib/chart-pattern/schema";
import {
    formatBpm,
    formatEditorTime,
    type MeasureMarker,
} from "@/lib/chart-pattern/timing";
import useMediaQuery from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/cn";
import { readTokenPixels } from "@/lib/design-tokens";

import {
    PADDING_BOTTOM,
    PADDING_TOP,
    PANEL_HEIGHT,
    PANEL_MEASURE_EDGE_INSET,
    PANEL_WIDTH,
    drawPanel,
    type SheetPanel,
} from "./chartSheetDraw";
import ChartViewerHead from "./chartViewerHead";
import { useFullscreen } from "./useFullscreen";

/**
 * 전체 악보는 열을 아래에서 위로 이어 붙인 세로 띠 하나와 같은 띠의 축소판(미니맵)으로 이룹니다.
 * 가로 스크롤을 없애고 열 안 읽기 방향(아래에서 위)과 열 사이 이동 방향을 같게 합니다.
 * 열 그리기(drawPanel)는 문서 07에 따라 손대지 않고 배치와 스크롤과 탐색만 담당합니다.
 *
 * - 본문은 보이는 열 +-1만 캔버스로 그립니다(가상화). 배율은 폭에서 구하며(안쪽 폭 / 276, 상한 2.0) 전 폭에서 같습니다.
 * - 이음새는 열 그림의 위 30과 아래 34 여백(시각 라벨 자리)을 안쪽 이음새에서 잘라 마디선이 이어지게 합니다.
 *   첫 열 아래(BPM, 박자 띠)와 마지막 열 위(끝 시각 띠)도 자릅니다. 전체 길이는 읽기 줄에 있고,
 *   시작 BPM과 박자는 뷰어가 첫 마디선 아래에 라벨로 얹습니다. 경계 시각도 같은 방식입니다.
 * - 미니맵은 열마다 저해상도 썸네일 하나를 둡니다. Compact에서는 오버레이이며 평상시 높이는 40%이고 썸네일 투명도는 0.25입니다.
 *   탭하면 높이가 전체로 늘고 투명도가 1이 되며 바깥을 탭하면 닫힙니다.
 *   672 이상에서는 옆 레일 96을 씁니다. 뷰포트 사각형을 끌거나 아무 데나 누르면 본문이 이동합니다.
 * - 읽기 한 줄은 현재 시각과 전체 길이를 aria-live로 알립니다(보이는 영역 아래 끝이 가장 이른 지점이며 osu! 재생 헤드 기준입니다).
 *   열 단위는 4마디라는 구현 사정이라 밖으로 내지 않습니다. PageUp과 PageDown은 화면 높이만큼, Home과 End는 양 끝으로 움직입니다.
 */

const MINI_SCALE_COMPACT = 0.16;
const MAIN_SCALE_MAX = 2;

export default function ChartSheetStrip({
    panels,
    document,
    measureMarkers,
    durationMs,
    toolsStart,
    toolsEnd,
    resumeFullscreen,
    onTimeChange,
}: {
    panels: SheetPanel[];
    document: ChartDocument;
    measureMarkers: MeasureMarker[];
    durationMs: number;
    /** 도구 줄 오른쪽(전체화면 단추 바로 앞)에 보기 전환과 의견 말풍선을 놓습니다. 전체화면에서도 같이 보입니다. */
    toolsStart?: ReactNode;
    toolsEnd?: ReactNode;
    /** 시간 칩이 보여 주는 위치(보는 줄 아래 끝의 시각)가 바뀔 때마다 부릅니다. 의견 쓰기 창이 같은 값을 읽습니다. */
    onTimeChange?: (timeMs: number) => void;
    /** 보기를 전환할 때 전체화면을 이어 갑니다. */
    resumeFullscreen?: { start: boolean; onChange: (active: boolean) => void };
}) {
    const t = useTranslations();
    // 레일 배치는 Intermediate(672 이상)부터 씁니다. 본문 414와 레일 96과 여백이 624 안에 들어오기 때문입니다.
    const wide = useMediaQuery("(min-width: 672px)");
    const mainRef = useRef<HTMLDivElement | null>(null);
    const stripRef = useRef<HTMLDivElement | null>(null);
    const fullscreen = useFullscreen(stripRef, resumeFullscreen);
    const miniRef = useRef<HTMLDivElement | null>(null);
    const [mainWidth, setMainWidth] = useState(PANEL_WIDTH);
    // 둘 다 첫 레이아웃(그리기 전)에서 실제 요소와 CSS 변수로 읽습니다.
    const [viewportHeight, setViewportHeight] = useState(0);
    const [miniWidth, setMiniWidth] = useState(0);
    // 미니맵 보이는 영역 틀의 최소 높이이고 자동 추종 때 틀 위아래로 남기는 여유입니다.
    const [miniGap, setMiniGap] = useState({ minHeight: 0, margin: 0 });
    const [scrollTop, setScrollTop] = useState<number | null>(null);
    // Compact 오버레이는 탭으로 열고 바깥을 탭하면 닫힙니다(누르는 동안만 열리던 방식은 손가락이 노트를 가려서 쓰지 않습니다).
    const [miniOpen, setMiniOpen] = useState(false);
    const dragging = useRef(false);
    const gesture = useRef({ startY: 0, moved: false, wasOpen: false });

    // 본문 배율은 프레임 안쪽 폭에서 구하고 상한을 2.0으로 둡니다(그 위는 한 화면에 1.5마디뿐입니다).
    const mainScale = Math.min(MAIN_SCALE_MAX, mainWidth / PANEL_WIDTH);
    // 열의 마디 영역 높이입니다(위아래 여백을 뺀 값)
    // viewer와 strip이 서로 import하는 순환이라 모듈 수준에서 viewer 상수를 계산하면 TDZ 오류가 납니다. 그래서 렌더 시점에 계산합니다.
    const contentHeight = PANEL_HEIGHT - PADDING_TOP - PADDING_BOTTOM;
    const columnHeight = Math.round(contentHeight * mainScale);
    const padTop = Math.round(PADDING_TOP * mainScale);
    const columnWidth = Math.round(PANEL_WIDTH * mainScale);
    const miniScale = wide ? miniWidth / PANEL_WIDTH : MINI_SCALE_COMPACT;
    const miniColumnHeight = Math.round(PANEL_HEIGHT * miniScale);
    // 첫 열은 마디선 아래 inset(5)만큼 더 잘라 그 밑의 BPM 글자 윗부분이 비치지 않게 합니다.
    const firstColumnCrop = Math.round(PANEL_MEASURE_EDGE_INSET * mainScale);
    const totalHeight = columnHeight * panels.length - firstColumnCrop;
    const miniTotalHeight = miniColumnHeight * panels.length;

    const startMarker = measureMarkers[0];
    // 띠는 위가 곡의 끝이고 아래가 시작이라 DOM 순서는 마지막 열부터 시작합니다.
    const reversed = useMemo(() => [...panels].reverse(), [panels]);

    // 미니맵 폭은 폭 단계마다 CSS(--nl-chart-mini-width)가 정합니다.
    useLayoutEffect(() => {
        const strip = stripRef.current;
        if (!strip) return;
        setMiniWidth(readTokenPixels(strip, "--nl-chart-mini-width"));
        setMiniGap({
            minHeight: readTokenPixels(strip, "--nl-spacing-12"),
            margin: readTokenPixels(strip, "--nl-spacing-8"),
        });
    }, [wide]);

    // 폭은 첫 레이아웃에서 동기로 읽고 이후 변화는 ResizeObserver로 따라갑니다.
    useLayoutEffect(() => {
        const main = mainRef.current;
        if (!main) return;
        setMainWidth(Math.max(1, main.clientWidth));
        setViewportHeight(Math.max(1, main.clientHeight));
        const observer = new ResizeObserver(([entry]) => {
            setMainWidth(Math.max(1, Math.round(entry.contentRect.width)));
            setViewportHeight(
                Math.max(1, Math.round(entry.contentRect.height))
            );
        });
        observer.observe(main);
        return () => observer.disconnect();
    }, []);

    // 열 높이가 바뀌면(배율 변경) 곡 기준 위치를 유지합니다. 뷰포트 아래 끝이 가리키던 지점을 같은 비율로 옮깁니다.
    const previousTotal = useRef(totalHeight);
    useLayoutEffect(() => {
        const main = mainRef.current;
        const before = previousTotal.current;
        previousTotal.current = totalHeight;
        if (!main || before === totalHeight || before === 0) return;
        const bottomFromStart = before - (main.scrollTop + main.clientHeight);
        main.scrollTop =
            totalHeight -
            main.clientHeight -
            bottomFromStart * (totalHeight / before);
        setScrollTop(main.scrollTop);
    }, [totalHeight]);

    // 첫 진입에서는 곡의 시작(맨 아래)을 보여 줍니다.
    useLayoutEffect(() => {
        const main = mainRef.current;
        if (!main || scrollTop !== null) return;
        main.scrollTop = main.scrollHeight;
        setScrollTop(main.scrollTop);
    }, [scrollTop, totalHeight]);

    const top = scrollTop ?? Math.max(0, totalHeight - viewportHeight);
    const viewportBottomFromStart = totalHeight - (top + viewportHeight);
    // 보이는 영역 아래 끝의 시각은 열 안에서 선형 보간으로 구합니다(첫 열 아래 여백은 0초입니다).
    const bottomFromStart = Math.max(
        0,
        viewportBottomFromStart + firstColumnCrop
    );
    const bottomIndex = Math.min(
        panels.length - 1,
        Math.floor(bottomFromStart / columnHeight)
    );
    const bottomPanel = panels[bottomIndex];
    const currentMs = bottomPanel
        ? Math.min(
              durationMs,
              bottomPanel.startMs +
                  ((bottomFromStart - bottomIndex * columnHeight) /
                      columnHeight) *
                      (bottomPanel.endMs - bottomPanel.startMs)
          )
        : 0;

    useEffect(() => {
        onTimeChange?.(currentMs);
    }, [currentMs, onTimeChange]);

    // 가상화를 위해 보이는 열 +-1만 그립니다.
    const firstVisible = Math.max(
        0,
        Math.floor(bottomFromStart / columnHeight) - 1
    );
    const lastVisible = Math.min(
        panels.length - 1,
        Math.floor((bottomFromStart + viewportHeight) / columnHeight) + 1
    );

    // 스크롤 이벤트를 기다리지 않고 상태를 바로 맞춥니다.
    function scrollMainTo(top: number) {
        const main = mainRef.current;
        if (!main) return;
        main.scrollTop = top;
        setScrollTop(main.scrollTop);
    }

    // 미니맵에서 뷰포트 사각형 위치를 정하고 자동으로 따라갑니다.
    const miniViewportTop = (top / totalHeight) * miniTotalHeight;
    const miniViewportHeight = Math.max(
        miniGap.minHeight,
        (viewportHeight / totalHeight) * miniTotalHeight
    );
    useEffect(() => {
        const mini = miniRef.current;
        if (!mini || dragging.current) return;
        const visibleTop = mini.scrollTop;
        const visibleBottom = visibleTop + mini.clientHeight;
        if (miniViewportTop < visibleTop)
            mini.scrollTop = miniViewportTop - miniGap.margin;
        else if (miniViewportTop + miniViewportHeight > visibleBottom)
            mini.scrollTop =
                miniViewportTop +
                miniViewportHeight -
                mini.clientHeight +
                miniGap.margin;
    }, [miniViewportTop, miniViewportHeight, miniGap.margin]);

    // 바깥 탭(포인터 다운)이면 닫습니다. 본문 스크롤은 닫지 않습니다(옮긴 뒤 계속 볼 수 있어야 합니다).
    useEffect(() => {
        if (!miniOpen) return;
        const close = (event: PointerEvent) => {
            const mini = miniRef.current;
            if (
                mini &&
                event.target instanceof Node &&
                mini.contains(event.target)
            )
                return;
            setMiniOpen(false);
        };
        window.document.addEventListener("pointerdown", close, true);
        return () =>
            window.document.removeEventListener("pointerdown", close, true);
    }, [miniOpen]);

    const seekFromMini = useCallback(
        (clientY: number) => {
            const mini = miniRef.current;
            const main = mainRef.current;
            if (!mini || !main) return;
            const rect = mini.getBoundingClientRect();
            const y = clientY - rect.top + mini.scrollTop;
            const fraction = Math.min(1, Math.max(0, y / miniTotalHeight));
            main.scrollTop = fraction * totalHeight - viewportHeight / 2;
            setScrollTop(main.scrollTop);
        },
        [viewportHeight, miniTotalHeight, totalHeight]
    );
    // 제스처는 닫힌 상태의 탭이면 열기만 하고, 열린 상태의 탭이면 그 지점으로 이동하며, 끌기는 열고 이동합니다(끝나도 열림을 유지합니다).
    function onMiniPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.button !== 0) return;
        dragging.current = true;
        gesture.current = {
            startY: event.clientY,
            moved: false,
            wasOpen: miniOpen || wide,
        };
        try {
            event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
            // 합성 이벤트와 이미 끝난 포인터는 캡처할 수 없으므로 끌기는 이동 이벤트로 이어 갑니다.
        }
        if (gesture.current.wasOpen) seekFromMini(event.clientY);
    }
    function onMiniPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        if (!dragging.current) return;
        const g = gesture.current;
        if (!g.moved && Math.abs(event.clientY - g.startY) < 4) return;
        if (!g.moved) {
            g.moved = true;
            setMiniOpen(true);
        }
        seekFromMini(event.clientY);
    }
    function onMiniPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
        if (!dragging.current) return;
        dragging.current = false;
        if (!gesture.current.moved && !gesture.current.wasOpen)
            setMiniOpen(true);
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const main = mainRef.current;
        if (!main) return;
        const map: Record<string, number> = {
            PageUp: main.scrollTop - main.clientHeight,
            PageDown: main.scrollTop + main.clientHeight,
            Home: totalHeight,
            End: 0,
        };
        const target = map[event.key];
        if (target === undefined) return;
        event.preventDefault();
        scrollMainTo(target);
    }

    return (
        <div
            ref={stripRef}
            className="nl-chart-strip"
            data-layout={wide ? "wide" : "compact"}
            data-fullscreen={fullscreen.active ? fullscreen.mode : undefined}
        >
            {/* 읽기 줄 오른쪽 끝은 전체화면 단추입니다. 전체화면이면 띠가 화면 높이를 채워 한 번에 보이는 마디가 늘어납니다. */}
            <ChartViewerHead
                currentMs={currentMs}
                durationMs={durationMs}
                fullscreen={fullscreen}
                toolsStart={toolsStart}
                toolsEnd={toolsEnd}
            />
            <div className="nl-chart-strip__frame">
                <div
                    ref={mainRef}
                    tabIndex={0}
                    role="region"
                    aria-label={t("chart.sheetScroll")}
                    className="nl-chart-strip__main nl-focus-inset"
                    onScroll={(event) =>
                        setScrollTop(event.currentTarget.scrollTop)
                    }
                    onKeyDown={onKeyDown}
                >
                    <div
                        className="nl-chart-strip__columns"
                        style={{ width: columnWidth }}
                    >
                        {reversed.map((panel) => {
                            const mounted =
                                panel.index >= firstVisible &&
                                panel.index <= lastVisible;
                            return (
                                <div
                                    key={panel.index}
                                    className="nl-chart-strip__column"
                                    style={{
                                        height:
                                            columnHeight -
                                            (panel.index === 0
                                                ? firstColumnCrop
                                                : 0),
                                    }}
                                >
                                    {mounted ? (
                                        <SheetCanvas
                                            panel={panel}
                                            document={document}
                                            measureMarkers={measureMarkers}
                                            scale={mainScale}
                                            offsetTop={-padTop}
                                            startDetails={false}
                                            label={t("chart.columnAria", {
                                                count: panel.index + 1,
                                                start: formatEditorTime(
                                                    panel.startMs
                                                ),
                                                end: formatEditorTime(
                                                    panel.endMs
                                                ),
                                            })}
                                        />
                                    ) : null}
                                    {panel.index ===
                                    panels.length - 1 ? null : (
                                        <SeamLabel
                                            timeMs={panel.endMs}
                                            marker={measureMarkers.find(
                                                (marker) =>
                                                    Math.abs(
                                                        marker.timeMs -
                                                            panel.endMs
                                                    ) <= 0.001 &&
                                                    (marker.showBpm ||
                                                        marker.showTimeSignature)
                                            )}
                                        />
                                    )}
                                </div>
                            );
                        })}
                        {startMarker ? (
                            <span
                                className="nl-metadata nl-chart-strip__seam nl-chart-strip__seam--start"
                                aria-hidden
                            >
                                BPM {formatBpm(startMarker.bpm)} ·{" "}
                                {startMarker.numerator}/
                                {startMarker.denominator}
                            </span>
                        ) : null}
                    </div>
                </div>
                <div
                    ref={miniRef}
                    className={cn(
                        "nl-chart-strip__mini",
                        miniOpen && "nl-chart-strip__mini--active"
                    )}
                    aria-hidden
                    onPointerDown={onMiniPointerDown}
                    onPointerMove={onMiniPointerMove}
                    onPointerUp={onMiniPointerUp}
                    onPointerCancel={onMiniPointerUp}
                >
                    <div
                        className="nl-chart-strip__mini-columns"
                        style={{ height: miniTotalHeight }}
                    >
                        {reversed.map((panel) => (
                            <div
                                key={panel.index}
                                className="nl-chart-strip__mini-column"
                                style={{ height: miniColumnHeight }}
                            >
                                <SheetCanvas
                                    panel={panel}
                                    document={document}
                                    measureMarkers={measureMarkers}
                                    scale={miniScale}
                                />
                            </div>
                        ))}
                        <div
                            className="nl-chart-strip__viewport"
                            style={{
                                top: miniViewportTop,
                                height: miniViewportHeight,
                            }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

/** 열 캔버스입니다. drawPanel을 주어진 배율로 그립니다(CSS 확대가 아니라 재렌더) */
/**
 * 열 이음새 라벨은 이 열 맨 위(윗열과의 경계) 시각을 보여 줍니다. 경계에서 BPM과 박자가 바뀌면 그 글자를 먼저 쓰고 시각을 아래에 씁니다.
 * 캔버스가 그리면 열 아래 여백과 함께 잘려 반만 보이고 시각과 겹치므로 글자로 옮겼습니다.
 */
function SeamLabel({
    timeMs,
    marker,
}: {
    timeMs: number;
    marker: MeasureMarker | undefined;
}) {
    const detail = marker
        ? [
              marker.showBpm ? `BPM ${formatBpm(marker.bpm)}` : null,
              marker.showTimeSignature
                  ? `${marker.numerator}/${marker.denominator}`
                  : null,
          ]
              .filter(Boolean)
              .join(" · ")
        : "";
    return (
        <span className="nl-metadata nl-chart-strip__seam" aria-hidden>
            {detail ? (
                <span className="nl-chart-strip__seam-change">{detail}</span>
            ) : null}
            <span>{formatEditorTime(timeMs)}</span>
        </span>
    );
}

function SheetCanvas({
    panel,
    document,
    measureMarkers,
    scale,
    offsetTop = 0,
    label,
    startDetails = true,
}: {
    panel: SheetPanel;
    document: ChartDocument;
    measureMarkers: MeasureMarker[];
    scale: number;
    /** 이음새 여백을 감추기 위한 위쪽 오프셋(음수)입니다. 그림은 그대로 두고 보여 줄 범위만 바꿉니다. */
    offsetTop?: number;
    label?: string;
    /** 열 맨 아래 마디선의 BPM과 박자 글자를 그릴지 정합니다. 본 띠는 이음새 라벨로 따로 씁니다. */
    startDetails?: boolean;
}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const width = Math.round(PANEL_WIDTH * scale);
    const height = Math.round(PANEL_HEIGHT * scale);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        const context = canvas.getContext("2d");
        if (!context) return;
        context.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0);
        drawPanel(context, {
            startMs: panel.startMs,
            endMs: panel.endMs,
            document,
            measureMarkers,
            startDetails,
        });
    }, [
        document,
        height,
        measureMarkers,
        panel.endMs,
        panel.startMs,
        scale,
        startDetails,
        width,
    ]);
    return (
        <canvas
            ref={canvasRef}
            role={label ? "img" : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
            className="nl-chart-strip__canvas"
            style={{ width, height, marginTop: offsetTop }}
        />
    );
}
