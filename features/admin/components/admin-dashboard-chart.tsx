"use client";

import {
    Bar,
    BarChart,
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { TOKEN_VALUES } from "@/lib/design-token-values";

// 툴팁은 떠 있는 창 규격(면 elevated, 모서리 large, 그림자, 안쪽 8)이고 본문은 14입니다.
const TOOLTIP_STYLE = {
    background: "var(--nl-surface-elevated)",
    borderRadius: "var(--nl-radius-large)",
    boxShadow: "var(--nl-overlay-shadow)",
    padding: "var(--nl-spacing-8)",
    color: "var(--nl-content-default)",
    fontSize: "var(--nl-type-size-14)",
};

// recharts는 여백과 축 폭을 숫자로만 받으므로 토큰 값을 옮긴 상수에서 읽습니다.
const { spacing: space } = TOKEN_VALUES;
const CHART_MARGIN = { top: space[8], right: space[12], bottom: 0, left: 0 };
const AXIS_WIDTH = space[32] + space[8];

const NO_RECORD = "기록 없음";

// 대시보드 추이 그래프는 한 계열 선과 격자 border/divider(공용 선 그래프와 같은 값)로 그립니다.
// 선 색은 보고 있는 수치의 색이고 움직임은 공용 그래프 클래스만 씁니다.
export default function AdminDashboardChart({
    data,
    label,
    color = "var(--nl-local-data-single)",
}: {
    // null은 기록이 없는 날(수집 시작 전)입니다. 0으로 그리지 않고 선을 끊습니다.
    data: { date: string; label: string; value: number | null }[];
    label: string;
    color?: string;
}) {
    return (
        <div
            className="nl-dashboard__chart"
            role="img"
            aria-label={`${label} 날짜별 추이 — ${data
                .map((point) => `${point.label} ${point.value ?? NO_RECORD}`)
                .join(", ")}`}
        >
            <ResponsiveContainer width="100%" height="100%">
                <LineChart
                    data={data}
                    accessibilityLayer={false}
                    margin={CHART_MARGIN}
                >
                    <CartesianGrid
                        stroke="var(--nl-border-divider)"
                        vertical={false}
                    />
                    <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        interval="preserveStartEnd"
                        minTickGap={space[16]}
                        tick={{
                            fill: "var(--nl-content-subdued)",
                            fontSize: "var(--nl-type-size-12)",
                        }}
                    />
                    <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        width={AXIS_WIDTH}
                        tick={{
                            fill: "var(--nl-content-subdued)",
                            fontSize: "var(--nl-type-size-12)",
                        }}
                    />
                    <Tooltip
                        cursor={{ stroke: "var(--nl-border-input)" }}
                        contentStyle={TOOLTIP_STYLE}
                        labelStyle={{ color: "var(--nl-content-subdued)" }}
                        formatter={(value) => [
                            value === null || value === undefined
                                ? NO_RECORD
                                : Number(value).toLocaleString("ko-KR"),
                            label,
                        ]}
                    />
                    <Line
                        className="nl-chart-reveal"
                        type="linear"
                        dataKey="value"
                        stroke={color}
                        // 선과 점 테두리 두께는 admin.css(--nl-stroke-strong)에서 정합니다. 점은 가리킨 자리에만 바탕색 채움과 테두리로 그립니다(공용 선 그래프와 같은 규격)
                        dot={false}
                        activeDot={{
                            r: 4,
                            fill: "var(--nl-surface-canvas)",
                            stroke: color,
                        }}
                        isAnimationActive={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}

/**
 * 오늘 시간대별 막대는 0~23시입니다. 아직 오지 않은 시각은 빈 칸으로 둡니다.
 * 색은 보고 있는 수치의 색(페이지뷰, 가입, 동기화)입니다.
 * 시각별로 세지 않는 수치(방문자)는 같은 틀을 비워 두고 가운데 안내를 보여 주므로 수치를 바꿔도 높이가 같습니다.
 */
export function AdminDashboardHours({
    data,
    label,
    color,
    emptyMessage,
}: {
    data: { hour: string; label: string; value: number; future: boolean }[];
    label: string;
    color: string;
    emptyMessage?: string;
}) {
    return (
        <div
            className="nl-dashboard__chart"
            role="img"
            aria-label={
                emptyMessage
                    ? `오늘 시간대별 ${label} — ${emptyMessage}`
                    : `오늘 시간대별 ${label} — ${data
                          .filter((point) => !point.future)
                          .map((point) => `${point.label} ${point.value}`)
                          .join(", ")}`
            }
        >
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={data}
                    accessibilityLayer={false}
                    margin={CHART_MARGIN}
                >
                    <CartesianGrid
                        stroke="var(--nl-border-divider)"
                        vertical={false}
                        // 빈 틀은 위아래 선만 그려서 가운데 안내와 겹치지 않게 합니다(공용 선 그래프 빈 틀과 같습니다)
                        horizontalCoordinatesGenerator={
                            emptyMessage
                                ? ({ offset }) => [
                                      offset.top,
                                      offset.top + offset.height,
                                  ]
                                : undefined
                        }
                    />
                    <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        interval={5}
                        tick={{
                            fill: "var(--nl-content-subdued)",
                            fontSize: "var(--nl-type-size-12)",
                        }}
                    />
                    <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        width={AXIS_WIDTH}
                        // 빈 틀은 숫자를 비우되 자리(폭)는 남겨 수치를 바꿔도 막대 틀이 옆으로 밀리지 않게 합니다.
                        tick={
                            emptyMessage
                                ? false
                                : {
                                      fill: "var(--nl-content-subdued)",
                                      fontSize: "var(--nl-type-size-12)",
                                  }
                        }
                    />
                    {emptyMessage ? null : (
                        <Tooltip
                            cursor={{ fill: "var(--nl-surface-surface)" }}
                            contentStyle={TOOLTIP_STYLE}
                            labelStyle={{ color: "var(--nl-content-subdued)" }}
                            formatter={(value) => [
                                Number(value).toLocaleString("ko-KR"),
                                label,
                            ]}
                        />
                    )}
                    <Bar
                        className="nl-chart-reveal"
                        dataKey="value"
                        fill={color}
                        isAnimationActive={false}
                    />
                </BarChart>
            </ResponsiveContainer>
            {emptyMessage ? (
                <p
                    className="nl-line-chart__state nl-body-secondary nl-muted"
                    data-placement="center"
                    aria-hidden
                >
                    {emptyMessage}
                </p>
            ) : null}
        </div>
    );
}
