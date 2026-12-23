export const CACHE_TAGS = {
    musicCatalog: "music-catalog",
    musicDetails: "music-details",
    chartRankings: "chart-rankings",
    chartEvaluations: "chart-evaluations",
    patternMetrics: "pattern-metrics",
    patternPopulation: "pattern-population",
    tierLists: "tier-lists",
    userRankings: "user-rankings",
    exams: "exams",
    bingos: "bingos",
    userProfiles: "user-profiles",
    arcades: "arcades",
    announcements: "announcements",
    events: "events",
} as const;

export function getUserProfileTag(userId: number) {
    return `user-profile-${userId}`;
}

// 채보 하나의 커뮤니티 공용 캐시(패턴 요약, 목표 투표)는 평가와 투표를 쓰면 그 채보만 비웁니다.
// 계정 삭제처럼 여러 채보에 걸친 쓰기는 CACHE_TAGS.chartEvaluations로 전부 비웁니다.
export function getChartEvaluationTag(chartId: number) {
    return `chart-evaluations-${chartId}`;
}

// 채보 하나의 순위와 점수 분포는 동기화가 바뀐 채보만 비웁니다(전체는 CACHE_TAGS.chartRankings).
export function getChartRankingTag(chartId: number) {
    return `chart-ranking-${chartId}`;
}

// 뮤즈캣 오락실 하나(상세, 공지)는 이 오락실에 NosLog에서 쓴 동작만 비웁니다.
export function getMusecatArcadeTag(musecatArcadeId: string) {
    return `musecat-arcade-${musecatArcadeId}`;
}
