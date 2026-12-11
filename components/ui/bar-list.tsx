import type { ReactNode } from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

export interface BarListRow {
    key: string;
    label: ReactNode;
    /** 0 ~ max입니다. null이면 막대 없이 값 자리에 빈 값 표시를 둡니다. */
    value: number | null;
    /** 화면에 보이는 값 글자입니다(없으면 value를 소수 1자리로) */
    display?: ReactNode;
    /** 막대 채움 색입니다(CSS 색, 토큰 변수). 없으면 차트 단일 색을 씁니다. */
    color?: string;
    /** 순서 있는 단계를 칸 막대로 그릴 때의 칸 수입니다. value는 채운 칸 수(0부터 steps)이고 max는 쓰지 않습니다. */
    steps?: number;
}

/**
 * 가로 막대 목록입니다. 항목 몇 개의 크기를 길이로 비교합니다(레이더 대신).
 * 줄은 라벨 control, 트랙 8(모서리 4, surface/control 면), 값 metric-value, 줄 사이 8입니다. 색은 차트 단일 색이며 줄마다 color로 바꿀 수 있습니다.
 * steps 줄은 같은 트랙을 칸 사이 2로 나눈 칸 막대입니다(Apple HIG level indicator, Ant Design Progress steps)
 */
export default function BarList({
    rows,
    max,
    label,
    className,
}: {
    rows: BarListRow[];
    max: number;
    label?: string;
    className?: string;
}) {
    return (
        <dl className={cn("nl-bar-list", className)} aria-label={label}>
            {rows.map((row) => (
                <div key={row.key} className="nl-bar-list__row">
                    <dt className="nl-control">{row.label}</dt>
                    {row.steps ? (
                        <dd
                            className="nl-bar-list__track nl-bar-list__track--steps"
                            aria-hidden
                        >
                            {Array.from({ length: row.steps }, (_, step) => (
                                <span key={step} />
                            ))}
                            {row.value !== null && row.value > 0 ? (
                                <span
                                    className="nl-bar-list__steps-fill nl-chart-reveal"
                                    style={{
                                        gridTemplateColumns: `repeat(${row.steps}, minmax(0, 1fr))`,
                                    }}
                                >
                                    {Array.from(
                                        { length: row.value },
                                        (_, step) => (
                                            <span
                                                key={step}
                                                className="nl-bar-list__fill"
                                                style={{
                                                    background: row.color,
                                                }}
                                            />
                                        )
                                    )}
                                </span>
                            ) : null}
                        </dd>
                    ) : (
                        <dd className="nl-bar-list__track" aria-hidden>
                            {row.value !== null ? (
                                <span
                                    className="nl-bar-list__fill nl-chart-reveal nl-chart-bar"
                                    style={{
                                        width: `${Math.min(100, Math.max(0, (row.value / max) * 100))}%`,
                                        background: row.color,
                                    }}
                                />
                            ) : null}
                        </dd>
                    )}
                    <dd
                        className={cn(
                            "nl-bar-list__value nl-metric-value",
                            row.value === null && "nl-muted"
                        )}
                    >
                        {row.display ?? (row.value === null ? "—" : row.value)}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/**
 * 막대 목록 스켈레톤입니다. 항목 이름은 고정 글자라 실제 글자 그대로 쓰고 막대 트랙은 빈 채로 두며,
 * 값 자리만 스켈레톤으로 둡니다.
 */
export function BarListSkeleton({
    labels,
    className,
}: {
    labels: ReactNode[];
    className?: string;
}) {
    return (
        <dl className={cn("nl-bar-list", className)} aria-hidden="true">
            {labels.map((label, index) => (
                <div key={index} className="nl-bar-list__row">
                    <dt className="nl-control">{label}</dt>
                    <dd className="nl-bar-list__track" />
                    <dd className="nl-bar-list__value">
                        <SkeletonText className="nl-metric-value" />
                    </dd>
                </div>
            ))}
        </dl>
    );
}
