import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

interface StackedBarSegment {
    key: string;
    /** 0 이상이며 줄 안 합계 대비 비율로 그립니다. */
    value: number;
    /** 조각 색(CSS 색, 토큰 변수) */
    color: string;
    /** 거른 조각은 같은 색에 투명도 0.5를 씁니다. */
    dimmed?: boolean;
}

export interface StackedBarRow {
    key: string;
    /** 줄 라벨입니다. 모든 줄에 없으면 라벨 열 없이 막대만 그립니다(프로필 판정 요약 한 줄). */
    label?: string;
    /** 라벨 글자 색입니다(CSS 색, 토큰 변수). 없으면 subdued를 씁니다(프로필 레벨별 달성의 레벨 색). */
    labelColor?: string;
    segments: StackedBarSegment[];
    /** 줄 오른쪽 값(metric-value)입니다. 한 줄이라도 있으면 모든 줄에 값 칸이 생깁니다(프로필 레벨별 달성). */
    value?: ReactNode;
    /** 있으면 접고 펴는 줄이며 true면 접힘입니다. 펼침 판(`nl-disclosure-panel`)처럼 높이와 불투명도가 바뀝니다. */
    hidden?: boolean;
}

/**
 * 누적 막대는 전체 중 부분(판정 비율 등)을 한 줄로 보여 주고, 줄을 겹쳐 나와 평균을 비교합니다.
 * 줄은 라벨 metadata(최소 40), 트랙 8(모서리 4, track), 줄 사이 8, 열 사이 12이고 조각 사이 틈은 없습니다.
 * 줄 오른쪽 값 칸은 선택입니다(값 metric-value, 열 사이 12). 정확한 값은 곁의 목록이 말하므로 막대는 화면 읽기 프로그램에서 숨깁니다.
 */
export default function StackedBar({
    rows,
    className,
}: {
    rows: StackedBarRow[];
    className?: string;
}) {
    const valued = rows.some((row) => row.value !== undefined);
    const labeled = rows.some((row) => row.label !== undefined);
    return (
        <div
            className={cn("nl-stacked-bar", className)}
            data-valued={valued || undefined}
            data-unlabeled={!labeled || undefined}
            aria-hidden="true"
        >
            {rows.map((row) => {
                const total = row.segments.reduce(
                    (sum, segment) => sum + Math.max(0, segment.value),
                    0
                );
                return (
                    <div
                        key={row.key}
                        className={cn(
                            "nl-stacked-bar__row",
                            row.hidden !== undefined && "nl-disclosure-panel"
                        )}
                        hidden={row.hidden}
                    >
                        {labeled ? (
                            <span
                                className="nl-caption nl-muted"
                                style={
                                    row.labelColor
                                        ? { color: row.labelColor }
                                        : undefined
                                }
                            >
                                {row.label}
                            </span>
                        ) : null}
                        <span className="nl-stacked-bar__track">
                            {total > 0 ? (
                                <span className="nl-stacked-bar__fill nl-chart-reveal">
                                    {row.segments
                                        .filter((segment) => segment.value > 0)
                                        .map((segment) => (
                                            <span
                                                key={segment.key}
                                                className="nl-stacked-bar__segment nl-chart-bar"
                                                style={{
                                                    width: `${(segment.value / total) * 100}%`,
                                                    background: segment.color,
                                                    opacity: segment.dimmed
                                                        ? "var(--nl-disabled-opacity)"
                                                        : undefined,
                                                }}
                                            />
                                        ))}
                                </span>
                            ) : null}
                        </span>
                        {valued ? (
                            <span className="nl-stacked-bar__value nl-metric-value">
                                {row.value}
                            </span>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
}
