// 뷰어가 상수 때문에 zod 스키마까지 받지 않게 스키마 파일과 따로 둡니다.
export const CHART_LANE_COUNT = 28;
export const CHART_LANE_GROUP_BOUNDARIES = [
    0, 3, 6, 9, 12, 16, 19, 22, 25, 28,
] as const;
export const CHART_TICKS_PER_QUARTER = 480;

export function isChartLaneGroupBoundary(lane: number) {
    return CHART_LANE_GROUP_BOUNDARIES.some((boundary) => boundary === lane);
}
