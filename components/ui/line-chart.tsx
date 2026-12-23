"use client";

import type { KeyboardEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import { readTokenPixels } from "@/lib/design-tokens";
import useElementWidth from "@/lib/hooks/use-element-width";
import { readMotion } from "@/lib/motion";

import {
    dimensionLabelIndices,
    nearestPointIndex,
    pointFraction,
    splitLineRuns,
    valueHeight,
    valueHeights,
    valueTicks,
} from "./line-chart-geometry";

export interface LineChartPoint {
    id: string | number;
    dimension: string;
    shortDimension: string;
    value: number;
    secondaryValue?: number;
    coordinate?: number;
    /** 툴팁 아래 줄입니다(예를 들어 3일 전). 주면 툴팁 위 날짜 줄 대신 씁니다. */
    detail?: string;
}

/** 플롯 높이이며 프로필 성장 추이와 같은 200입니다(가이드 선 그래프) */
const PLOT_HEIGHT = 200;
const GUIDE_LABEL_LINE = 16;

export interface LineChartGuide {
    value: number;
    label: string;
    tone?: "goal-s" | "goal-990k" | "goal-pianist";
}

export default function LineChart({
    points,
    label,
    dimensionLabel,
    valueLabel,
    formatValue,
    formatAxis,
    domain,
    emptyMessage,
    secondaryLabel,
    singleLegend = false,
    dimensionTickIndices,
    valueTickCount = 3,
    verticalInset = 0,
    showPoints = true,
    tableVisibility = "visible",
    showValueAxis = true,
    keepPlotGeometry = false,
    baselineOnly = false,
    tone,
    tooltipValueLabel = true,
    plotHeight = PLOT_HEIGHT,
    guides,
    lineSplit,
}: {
    points: LineChartPoint[];
    label: string;
    dimensionLabel: string;
    valueLabel: string;
    formatValue: (value: number) => string;
    formatAxis: (value: number) => string;
    domain: [number, number];
    emptyMessage: string;
    secondaryLabel?: string;
    singleLegend?: boolean;
    dimensionTickIndices?: number[];
    valueTickCount?: number;
    verticalInset?: number;
    showPoints?: boolean;
    tableVisibility?: "visible" | "screen-reader";
    showValueAxis?: boolean;
    /** 점이 없어도 플롯 틀(높이, 격자)을 그대로 두고 그 가운데 빈 상태 문구를 둡니다. */
    keepPlotGeometry?: boolean;
    /** 가로선을 맨 밑 바닥선 하나만 둡니다. 기록 추이 그래프(성장 추이, 최근 판정 추이)에 씁니다. */
    baselineOnly?: boolean;
    /** 선 색입니다. growth는 주황 local-data/categorical-2이며 성장 추이에 씁니다. */
    tone?: "growth";
    /** false면 툴팁 값 앞의 라벨과 가운뎃점을 뺍니다. 값 하나뿐인 그래프(성장 추이)에 씁니다. */
    tooltipValueLabel?: boolean;
    plotHeight?: number;
    guides?: LineChartGuide[];
    lineSplit?: number;
}) {
    const { ref, width } = useElementWidth<HTMLDivElement>();
    // 툴팁은 안쪽 여백까지 재야 오른쪽 끝에서 플롯 밖으로 삐져나가지 않습니다.
    const {
        ref: tooltipRef,
        width: tooltipWidth,
        height: tooltipHeight,
    } = useElementWidth<HTMLDivElement>("border-box");
    const [active, setActive] = useState<number | null>(null);
    // 툴팁은 사라지는 페이드가 끝날 때까지 마지막 점으로 그려 둡니다.
    const [tip, setTip] = useState<number | null>(null);
    if (active !== null && active !== tip) setTip(active);
    // 점과 툴팁 간격은 16이며 토큰을 점 버튼에서 읽습니다.
    const [tooltipGap, setTooltipGap] = useState(0);
    const show = (index: number, target: HTMLElement) => {
        setTooltipGap(readTokenPixels(target, "--nl-spacing-16"));
        setActive(index);
    };
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);
    const tooltipId = useId();
    const knots = guides?.map((guide) => guide.value);
    const frameHeight = plotHeight + verticalInset * 2;
    const frameStyle = { height: frameHeight };
    const fraction = (index: number) => pointFraction(points, index);
    // 움직임 중이면 이전 높이 비율에서 이 비율로 옮겨 갑니다.
    // 렌더마다 한 번만 계산해 점 위치마다 다시 만들지 않습니다(예전에는 점 수의 제곱이었습니다).
    const primaryHeights = valueHeights(points, domain, false, knots);
    const secondaryHeights = valueHeights(points, domain, true, knots);
    const signature = points.map((point) => point.id).join("|");
    const heightKey = [...primaryHeights, ...secondaryHeights].join(",");
    const figure = useRef<HTMLElement>(null);
    const morph = useMorph(figure, signature, heightKey);
    const position = (index: number, secondary = false) => {
        const target = (secondary ? secondaryHeights : primaryHeights)[index];
        const from = morph.from?.[secondary ? 1 : 0][index];
        const height =
            from === undefined
                ? target
                : from + (target - from) * morph.progress;
        return {
            x: 4 + fraction(index) * Math.max(0, width - 8),
            y: plotHeight + verticalInset - height * plotHeight,
        };
    };
    const pointLabel = (point: LineChartPoint) =>
        `${point.dimension} · ${valueLabel} · ${formatValue(point.value)}${secondaryLabel && point.secondaryValue !== undefined ? ` · ${secondaryLabel} · ${formatValue(point.secondaryValue)}` : ""}`;
    const ticks = knots
        ? [...knots].reverse()
        : valueTicks(domain, valueTickCount);
    const splitRuns =
        lineSplit !== undefined && points.length > 1
            ? splitLineRuns(
                  points.map((point, index) => ({
                      ...position(index),
                      value: point.value,
                  })),
                  lineSplit,
                  plotHeight +
                      verticalInset -
                      valueHeight(lineSplit, domain, knots) * plotHeight
              )
            : null;
    const labelIndices = dimensionLabelIndices(
        points,
        dimensionTickIndices,
        (index) => position(index).x
    );
    function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const next =
            event.key === "Home"
                ? 0
                : event.key === "End"
                  ? points.length - 1
                  : event.key === "ArrowRight" || event.key === "ArrowDown"
                    ? Math.min(points.length - 1, index + 1)
                    : event.key === "ArrowLeft" || event.key === "ArrowUp"
                      ? Math.max(0, index - 1)
                      : null;
        if (event.key === "Escape") {
            setActive(null);
            return;
        }
        if (next === null) return;
        event.preventDefault();
        setActive(next);
        buttons.current[next]?.focus();
    }
    return (
        <figure
            ref={figure}
            className="nl-line-chart"
            data-tone={tone}
            aria-label={label}
        >
            {secondaryLabel ? (
                <div className="nl-line-chart__legend nl-control">
                    <span>
                        <i data-series="fast" aria-hidden />
                        {valueLabel}
                    </span>
                    <span>
                        <i data-series="slow" aria-hidden />
                        {secondaryLabel}
                    </span>
                </div>
            ) : singleLegend ? (
                <div className="nl-line-chart__legend nl-control">
                    <span>
                        <i data-series="single" aria-hidden />
                        {valueLabel}
                    </span>
                </div>
            ) : null}
            {keepPlotGeometry && points.length === 0 ? (
                <div className={cn("nl-line-chart__plot")}>
                    <div className="nl-line-chart__area">
                        <div
                            ref={ref}
                            className="nl-line-chart__series nl-line-chart__series--placeholder"
                            style={frameStyle}
                        >
                            <svg
                                width="100%"
                                height={frameHeight}
                                aria-hidden="true"
                            >
                                {ticks.map((_, index) => {
                                    if (
                                        baselineOnly &&
                                        index !== ticks.length - 1
                                    )
                                        return null;
                                    // 비어 있으면 위와 아래 선만 그려 가운데 기록 없음 문구와 겹치지 않게 합니다.
                                    if (
                                        index !== 0 &&
                                        index !== ticks.length - 1
                                    )
                                        return null;
                                    const y =
                                        verticalInset +
                                        (index /
                                            Math.max(1, ticks.length - 1)) *
                                            plotHeight;
                                    return (
                                        <line
                                            key={index}
                                            x1="0"
                                            x2={width}
                                            y1={y}
                                            y2={y}
                                            className="nl-line-chart__grid"
                                        />
                                    );
                                })}
                            </svg>
                            <p
                                className="nl-line-chart__state nl-body-secondary nl-muted"
                                data-placement="center"
                            >
                                {emptyMessage}
                            </p>
                        </div>
                    </div>
                </div>
            ) : points.length === 0 ? (
                <p className="nl-body-secondary nl-muted">{emptyMessage}</p>
            ) : (
                <div className={cn("nl-line-chart__plot")}>
                    {showValueAxis ? (
                        <div
                            className="nl-line-chart__y nl-caption nl-muted"
                            data-guides={guides ? "" : undefined}
                            style={
                                guides
                                    ? { height: frameHeight + GUIDE_LABEL_LINE }
                                    : frameStyle
                            }
                            aria-hidden
                        >
                            {guides
                                ? [...guides].reverse().map((guide) => (
                                      <span
                                          key={guide.value}
                                          data-tone={guide.tone}
                                      >
                                          {guide.label}
                                      </span>
                                  ))
                                : ticks.map((tick, index) => (
                                      <span key={index}>
                                          {formatAxis(tick)}
                                      </span>
                                  ))}
                        </div>
                    ) : null}
                    <div className="nl-line-chart__area">
                        <div
                            ref={ref}
                            className="nl-line-chart__series"
                            style={frameStyle}
                            onPointerMove={(event) => {
                                const x =
                                    event.clientX -
                                    event.currentTarget.getBoundingClientRect()
                                        .left;
                                const nearest = nearestPointIndex(
                                    points.length,
                                    x,
                                    width,
                                    points[0]?.coordinate !== undefined,
                                    (index) => position(index).x
                                );
                                if (nearest === null) setActive(null);
                                else show(nearest, event.currentTarget);
                            }}
                            onPointerLeave={() => {
                                if (
                                    !buttons.current.includes(
                                        document.activeElement as HTMLButtonElement
                                    )
                                )
                                    setActive(null);
                            }}
                        >
                            <svg
                                width="100%"
                                height={frameHeight}
                                aria-hidden="true"
                            >
                                {ticks
                                    .map(
                                        (_, index) =>
                                            verticalInset +
                                            (index /
                                                Math.max(1, ticks.length - 1)) *
                                                plotHeight -
                                            (!verticalInset &&
                                            index === ticks.length - 1
                                                ? 1
                                                : 0)
                                    )
                                    .map((y, index) =>
                                        baselineOnly &&
                                        index !== ticks.length - 1 ? null : (
                                            <line
                                                key={index}
                                                x1="0"
                                                x2={width}
                                                y1={y}
                                                y2={y}
                                                className="nl-line-chart__grid"
                                            />
                                        )
                                    )}
                                {/* 선과 점은 나타날 때 왼쪽부터 드러납니다(점 구성이 바뀌면 다시 드러납니다). */}
                                <g
                                    key={signature}
                                    className="nl-line-chart__marks nl-chart-reveal"
                                >
                                    {splitRuns ? (
                                        splitRuns.map((run, index) => (
                                            <polyline
                                                key={index}
                                                points={run.path
                                                    .map(
                                                        ([x, y]) => `${x},${y}`
                                                    )
                                                    .join(" ")}
                                                className="nl-line-chart__line"
                                                data-series="personal"
                                                data-split={
                                                    run.high ? "high" : "low"
                                                }
                                            />
                                        ))
                                    ) : points.length > 1 ? (
                                        <polyline
                                            points={points
                                                .map((_, index) => {
                                                    const p = position(index);
                                                    return `${p.x},${p.y}`;
                                                })
                                                .join(" ")}
                                            className="nl-line-chart__line"
                                            data-series={
                                                secondaryLabel
                                                    ? "fast"
                                                    : "personal"
                                            }
                                        />
                                    ) : null}
                                    {secondaryLabel && points.length > 1 ? (
                                        <polyline
                                            points={points
                                                .map((_, index) => {
                                                    const p = position(
                                                        index,
                                                        true
                                                    );
                                                    return `${p.x},${p.y}`;
                                                })
                                                .join(" ")}
                                            className="nl-line-chart__line"
                                            data-series="slow"
                                        />
                                    ) : null}
                                    {showPoints && points.length > 1
                                        ? points.map((point, index) => {
                                              const p = position(index);
                                              return (
                                                  <circle
                                                      key={point.id}
                                                      cx={p.x}
                                                      cy={p.y}
                                                      r="3"
                                                      className="nl-line-chart__point"
                                                      data-series={
                                                          secondaryLabel
                                                              ? "fast"
                                                              : "personal"
                                                      }
                                                  />
                                              );
                                          })
                                        : null}
                                    {/* 점을 끈 그래프도 가리킨 자리에는 선 색으로 채운 점 4를 찍습니다. osu!처럼 보입니다. */}
                                    {/* 점이 하나뿐이면 선과 문장 없이 늘 그 점 하나를 같은 모양으로 보여 줍니다. */}
                                    {points.length === 1 ||
                                    (!showPoints &&
                                        active !== null &&
                                        points[active]) ? (
                                        <circle
                                            cx={
                                                position(
                                                    points.length === 1
                                                        ? 0
                                                        : active!
                                                ).x
                                            }
                                            cy={
                                                position(
                                                    points.length === 1
                                                        ? 0
                                                        : active!
                                                ).y
                                            }
                                            r="4"
                                            className="nl-line-chart__point"
                                            data-series="personal"
                                            data-split={
                                                lineSplit === undefined
                                                    ? undefined
                                                    : points[
                                                            points.length === 1
                                                                ? 0
                                                                : active!
                                                        ].value >= lineSplit
                                                      ? "high"
                                                      : "low"
                                            }
                                            data-active=""
                                        />
                                    ) : null}
                                    {secondaryLabel
                                        ? points.map((point, index) => {
                                              const p = position(index, true);
                                              return (
                                                  <rect
                                                      key={point.id}
                                                      x={p.x - 4}
                                                      y={p.y - 4}
                                                      width="8"
                                                      height="8"
                                                      className="nl-line-chart__point"
                                                      data-series="slow"
                                                  />
                                              );
                                          })
                                        : null}
                                </g>
                            </svg>
                            {points.map((point, index) => {
                                const p = position(index);
                                return (
                                    <button
                                        key={point.id}
                                        ref={(element) => {
                                            buttons.current[index] = element;
                                        }}
                                        type="button"
                                        className="nl-line-chart__target"
                                        style={{ left: p.x, top: p.y }}
                                        tabIndex={
                                            index ===
                                            (active ?? points.length - 1)
                                                ? 0
                                                : -1
                                        }
                                        aria-label={pointLabel(point)}
                                        aria-describedby={
                                            active === index
                                                ? tooltipId
                                                : undefined
                                        }
                                        onFocus={(event) =>
                                            show(index, event.currentTarget)
                                        }
                                        onBlur={() => setActive(null)}
                                        onClick={(event) =>
                                            show(index, event.currentTarget)
                                        }
                                        onKeyDown={(event) =>
                                            onKeyDown(event, index)
                                        }
                                    />
                                );
                            })}
                            {tip !== null && points[tip] ? (
                                <div
                                    id={tooltipId}
                                    role="tooltip"
                                    ref={tooltipRef}
                                    className="nl-line-chart__tooltip"
                                    data-state={
                                        active === null ? "closed" : "open"
                                    }
                                    data-side={
                                        position(tip).y <
                                        tooltipHeight + tooltipGap
                                            ? "bottom"
                                            : "top"
                                    }
                                    onAnimationEnd={() => {
                                        if (active === null) setTip(null);
                                    }}
                                    style={{
                                        left: Math.max(
                                            0,
                                            Math.min(
                                                width - tooltipWidth,
                                                position(tip).x -
                                                    tooltipWidth / 2
                                            )
                                        ),
                                        // 위에 자리가 모자라면 점 아래로 보냅니다.
                                        top:
                                            position(tip).y <
                                            tooltipHeight + tooltipGap
                                                ? position(tip).y + tooltipGap
                                                : position(tip).y -
                                                  tooltipHeight -
                                                  tooltipGap,
                                    }}
                                >
                                    {points[tip].detail ? null : (
                                        <span className="nl-caption nl-muted">
                                            {points[tip].dimension}
                                        </span>
                                    )}
                                    <span className="nl-control">
                                        {/* 이름과 값은 기본 글자색이고 이름 앞 선 색 점은 8입니다(선 색 글자는 대비 4.5에 못 미칩니다). */}
                                        {tooltipValueLabel ? (
                                            <>
                                                <span
                                                    className="nl-line-chart__series-name"
                                                    data-series={
                                                        secondaryLabel
                                                            ? "fast"
                                                            : "personal"
                                                    }
                                                >
                                                    <i aria-hidden />
                                                    {valueLabel}
                                                </span>
                                                {" · "}
                                            </>
                                        ) : null}
                                        {formatValue(points[tip].value)}
                                    </span>
                                    {secondaryLabel ? (
                                        <span className="nl-control">
                                            <span
                                                className="nl-line-chart__series-name"
                                                data-series="slow"
                                            >
                                                <i aria-hidden />
                                                {secondaryLabel}
                                            </span>
                                            {" · "}
                                            {formatValue(
                                                points[tip].secondaryValue!
                                            )}
                                        </span>
                                    ) : null}
                                    {points[tip].detail ? (
                                        <span className="nl-caption nl-muted">
                                            {points[tip].detail}
                                        </span>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                        <div
                            className="nl-line-chart__x nl-caption nl-muted"
                            data-ticks={dimensionTickIndices ? "" : undefined}
                            data-single={
                                !dimensionTickIndices && points.length === 1
                                    ? ""
                                    : undefined
                            }
                            aria-hidden
                        >
                            {labelIndices.map((index) => (
                                <span
                                    key={points[index].id}
                                    // 끝 라벨은 `right: 0`으로 둡니다. `left: 100%`는 가용 폭이 0이라 글자가 세로로 접힙니다.
                                    style={
                                        dimensionTickIndices
                                            ? index === points.length - 1 &&
                                              points.length > 1
                                                ? { right: 0 }
                                                : {
                                                      left: `${fraction(index) * 100}%`,
                                                      transform:
                                                          index === 0 &&
                                                          points.length > 1
                                                              ? undefined
                                                              : "translateX(-50%)",
                                                  }
                                            : undefined
                                    }
                                >
                                    {points[index].shortDimension}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>
            )}
            {points.length > 0 ? (
                <div
                    className={
                        tableVisibility === "screen-reader"
                            ? "sr-only"
                            : undefined
                    }
                >
                    <table className="nl-chart-table nl-body-secondary">
                        <caption className="sr-only">{label}</caption>
                        <thead>
                            <tr>
                                <th scope="col" className="nl-control nl-muted">
                                    {dimensionLabel}
                                </th>
                                <th scope="col" className="nl-control">
                                    {valueLabel}
                                </th>
                                {secondaryLabel ? (
                                    <th scope="col" className="nl-control">
                                        {secondaryLabel}
                                    </th>
                                ) : null}
                            </tr>
                        </thead>
                        <tbody>
                            {points.map((point) => (
                                <tr key={point.id}>
                                    <th scope="row" className="nl-muted">
                                        {point.dimension}
                                    </th>
                                    <td className="nl-metric-value">
                                        {formatValue(point.value)}
                                    </td>
                                    {secondaryLabel ? (
                                        <td className="nl-metric-value">
                                            {formatValue(point.secondaryValue!)}
                                        </td>
                                    ) : null}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : null}
        </figure>
    );
}

/**
 * 그래프 움직임입니다. 점 구성(id)이 바뀌면 선을 다시 드러내고(선 묶음의 key가 점 구성입니다),
 * 같은 점의 값만 바뀌면 이전 높이에서 새 높이로 옮겨 갑니다. 바뀐 그 렌더에서 곧바로 시작해야
 * 새 선이 한 프레임 먼저 보였다 가려지는 잔상이 없습니다. 시간과 곡선은 움직임 토큰에서 읽습니다(동작 줄이기면 0이라 곧바로 갑니다).
 */
function useMorph(
    figure: { current: HTMLElement | null },
    signature: string,
    heightKey: string
) {
    const [seen, setSeen] = useState({ signature, heightKey });
    const [from, setFrom] = useState<[number[], number[]] | null>(null);
    const [progress, setProgress] = useState(1);
    // 렌더 중에 바뀜을 알아채 같은 렌더에서 출발점을 정합니다(React의 이전 값으로 상태 맞추기 방식입니다).
    if (seen.signature !== signature || seen.heightKey !== heightKey) {
        const sameSet = seen.signature === signature;
        setSeen({ signature, heightKey });
        if (sameSet) {
            const values = seen.heightKey.split(",").map(Number);
            const half = values.length / 2;
            setFrom([values.slice(0, half), values.slice(half)]);
            setProgress(0);
        } else {
            setFrom(null);
            setProgress(1);
        }
    }
    useEffect(() => {
        if (!from) return;
        const { duration, ease } = figure.current
            ? readMotion(
                  figure.current,
                  "--nl-motion-duration-d6",
                  "--nl-ease-enter"
              )
            : { duration: 0, ease: (value: number) => value };
        let frame = 0;
        const start = performance.now();
        const step = (now: number) => {
            const elapsed = duration ? (now - start) / duration : 1;
            const done = elapsed >= 1;
            setProgress(done ? 1 : ease(elapsed));
            if (done) setFrom(null);
            else frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [figure, from]);
    return { from, progress };
}
