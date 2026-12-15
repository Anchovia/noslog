/**
 * 기여 등급은 반영되고 처리된 기여의 점수 합으로 Lv.1 부터 6 까지 정합니다. 권한은 열지 않는 보상 라벨입니다.
 * 점수는 곡 정보 반영, 오락실 제보 처리, 기체 확인(하루)이 각 1점이고 채보 공개는 20점입니다.
 * `chart_comment`는 없앤 해결된 채보 의견 1점으로 이미 쌓인 기록을 읽기 위해서만 남깁니다.
 */
const CONTRIBUTION_LEVEL_THRESHOLDS = [1, 10, 30, 100, 300, 1000] as const;

/** 이름 옆(랭킹, 의견)에는 이 등급부터 붙입니다. 막 시작한 사람까지 붙이면 소음이 됩니다(Google 지역 가이드 레벨 4 방식) */
const CONTRIBUTION_NAME_MIN_LEVEL = 3;

export const CONTRIBUTION_KINDS = [
    "chart_field",
    "chart",
    "chart_comment",
    "arcade_report",
    "cabinet_check",
] as const;

/** 종류별 점수입니다. 채보 공개는 20, 나머지는 1 이고 채보 의견은 더 주지 않습니다. */
export const CONTRIBUTION_POINTS: Record<ContributionKindName, number> = {
    chart_field: 1,
    chart: 20,
    arcade_report: 1,
    cabinet_check: 1,
};
type ContributionKindName =
    "chart_field" | "chart" | "arcade_report" | "cabinet_check";
export type ContributionKind = (typeof CONTRIBUTION_KINDS)[number];

/** 기체 확인은 검토 없이 쌓이므로 이것만으로 이름 옆 라벨(Lv.3, 30점)에 닿지 않게 합니다. */
export const CABINET_CHECK_MAX_POINTS = 29;

/** 한 사람의 기여 점수 합과 종류별 반영 수입니다. */
export type ContributionTotals = Record<ContributionKind, number> & {
    points: number;
};

interface ContributionLevel {
    /** 0 은 아직 기여가 없다는 뜻입니다. */
    level: number;
    points: number;
    /** 다음 등급 기준 점수입니다. 마지막 등급이면 null 입니다. */
    next: number | null;
    /** 지금 등급 시작 점수로, 진행 막대의 왼쪽 끝입니다. */
    floor: number;
}

export function contributionLevel(points: number): ContributionLevel {
    const safe = Math.max(0, Math.floor(points));
    let level = 0;
    for (const threshold of CONTRIBUTION_LEVEL_THRESHOLDS) {
        if (safe >= threshold) level += 1;
    }
    return {
        level,
        points: safe,
        next: CONTRIBUTION_LEVEL_THRESHOLDS[level] ?? null,
        floor: level ? CONTRIBUTION_LEVEL_THRESHOLDS[level - 1] : 0,
    };
}

/** 진행 막대 값으로 0 부터 1 까지이며, 지금 등급 시작에서 다음 등급까지를 잽니다. */
export function contributionProgress(value: ContributionLevel) {
    if (value.next === null) return 1;
    return Math.min(
        1,
        Math.max(0, (value.points - value.floor) / (value.next - value.floor))
    );
}

/** 이름 옆 라벨은 기준 등급 이상일 때만 붙습니다. */
export type NameLabel = { kind: "level"; level: number; points: number };

export function nameLabelFor(
    points: number,
    minLevel = CONTRIBUTION_NAME_MIN_LEVEL
): NameLabel | null {
    const value = contributionLevel(points);
    return value.level >= minLevel
        ? { kind: "level", level: value.level, points: value.points }
        : null;
}

const seoulDateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

/** 서울 기준 YYYY-MM-DD 날짜 키입니다. */
export function seoulDateKey(date: Date) {
    return seoulDateKeyFormatter.format(date);
}
