import type { Prisma } from "@prisma/client";

/*
 * 동기화가 계산한 사람별 값은 player_stats에서 읽습니다.
 * User의 같은 이름 열(grade_*, score_*, play_count ...)은 뒤 단계에서 지웁니다. 새 코드는 User에서 읽지 않습니다.
 */
export type StatsMode = "basic" | "recital";

export const STATS_GRADE_SELECT = {
    gradeBasic: true,
    gradeRecital: true,
} satisfies Prisma.PlayerStatsSelect;

export const STATS_RANK_COUNT_SELECT = {
    scoreP: true,
    scoreF: true,
    scoreS: true,
    scoreA2: true,
    scoreA: true,
    scoreB2: true,
    scoreB: true,
    scoreC: true,
    scoreD: true,
} satisfies Prisma.PlayerStatsSelect;

export function statsGradeField(mode: StatsMode) {
    return mode === "basic"
        ? ("gradeBasic" as const)
        : ("gradeRecital" as const);
}

type GradeStats = {
    gradeBasic: number | null;
    gradeRecital: number | null;
} | null;

export function statsGrade(stats: GradeStats, mode: StatsMode) {
    return stats?.[statsGradeField(mode)] ?? null;
}

/** User 행의 stats를 예전 이름(grade_basic, grade_recital)으로 펼칩니다. 그 이름을 받는 함수와 화면은 그대로 둡니다. */
export function withStatsGrades<T extends { stats: GradeStats }>(row: T) {
    const { stats, ...rest } = row;
    return {
        ...rest,
        grade_basic: stats?.gradeBasic ?? null,
        grade_recital: stats?.gradeRecital ?? null,
    };
}

/** 공식 사이트 표기와 같은 `YYYY-MM-DD HH:MM`(KST)을 만듭니다. timestamptz로 옮긴 시각을 예전 글자 그대로 보일 때 씁니다. */
export function formatKstMinute(value: Date): string;
export function formatKstMinute(value: Date | null | undefined): string | null;
export function formatKstMinute(value: Date | null | undefined) {
    if (!value) return null;
    return new Date(value.getTime() + 9 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16)
        .replace("T", " ");
}

// 예전 문자열 besttime의 `시각 없음` 자리표시입니다. bestAt이 NULL인 기록을 응답에서 예전 값 그대로 보일 때 씁니다.
const LEGACY_EMPTY_BESTTIME = "1970-01-01 09:00";

/** 응답의 besttime 글자입니다. 화면과 API가 받던 값과 같게 만듭니다(bestAt이 없으면 옛 자리표시를 씁니다). */
export function legacyBesttime(bestAt: Date | null | undefined) {
    return formatKstMinute(bestAt) ?? LEGACY_EMPTY_BESTTIME;
}

/** 최근 플레이 시각 글자입니다. 공식 플레이 이력 표기 그대로 `YYYY/MM/DD HH:MM`(KST)이며 옛 source_play_time과 같은 값입니다. */
export function formatKstPlayTime(value: Date): string;
export function formatKstPlayTime(
    value: Date | null | undefined
): string | null;
export function formatKstPlayTime(value: Date | null | undefined) {
    return formatKstMinute(value)?.replaceAll("-", "/") ?? null;
}
