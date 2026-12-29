// 기간은 기본 7일이고 통계 날짜는 서울 기준입니다.
export const DASHBOARD_RANGES = {
    today: { days: 1, label: "오늘" },
    "7d": { days: 7, label: "7일" },
    "28d": { days: 28, label: "28일" },
    "90d": { days: 90, label: "90일" },
} as const;
export type DashboardRange = keyof typeof DASHBOARD_RANGES;

export const DASHBOARD_METRICS = {
    visitors: "방문자",
    pageviews: "페이지뷰",
    signups: "가입",
    syncs: "동기화한 사람",
} as const;
export type DashboardMetric = keyof typeof DASHBOARD_METRICS;

export function parseDashboardParams(params: {
    range?: string | string[];
    metric?: string | string[];
}) {
    const range: DashboardRange =
        typeof params.range === "string" &&
        Object.hasOwn(DASHBOARD_RANGES, params.range)
            ? (params.range as DashboardRange)
            : "7d";
    const metric: DashboardMetric =
        typeof params.metric === "string" &&
        Object.hasOwn(DASHBOARD_METRICS, params.metric)
            ? (params.metric as DashboardMetric)
            : "visitors";
    return { range, metric };
}

export function dashboardHref(range: DashboardRange, metric: DashboardMetric) {
    return `/admin?range=${range}&metric=${metric}`;
}

// 기존 데이터 색 토큰을 지표 수치 칸과 그래프에서 함께 사용합니다.
export const DASHBOARD_METRIC_COLORS: Record<DashboardMetric, string> = {
    visitors: "var(--nl-local-data-categorical-1)",
    pageviews: "var(--nl-local-data-categorical-2)",
    signups: "var(--nl-local-data-categorical-3)",
    syncs: "var(--nl-local-data-categorical-5)",
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function shiftKey(key: string, days: number) {
    return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS)
        .toISOString()
        .slice(0, 10);
}

export function shortDate(key: string) {
    return `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;
}

// 대기 건이 있는 종류를 앞에 둡니다.
export function orderTodo<T extends { count: number }>(todo: T[]) {
    return [
        ...todo.filter((item) => item.count > 0),
        ...todo.filter((item) => item.count === 0),
    ];
}

// 전환 흐름과 기여 활동을 목록 줄 모양으로 바꿉니다.
export function toDashboardRows(
    rows: { key?: string; label: string; count: number }[]
) {
    return rows.map((row) => ({ key: row.label, ...row, detail: "" }));
}
