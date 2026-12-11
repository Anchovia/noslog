import {
    ACHIEVEMENT_SONG_SETS,
    type AchievementSongSet,
    type AchievementSongSetKey,
} from "@/features/achievements/achievement-song-sets";

/**
 * 동기화한 기록과 활동으로 자동 판정하는 단계형 업적입니다.
 * 한 업적은 동 I, 은 II, 금 III, 플래티넘 IV, 다이아 V 다섯 단계입니다. 숨긴 업적, 플레이 횟수, 연속 일수, 운 조건은 두지 않습니다
 * (오락실은 한 판이 돈이라 반복을 부르는 조건은 금지입니다). 얻은 단계는 기준 아래로 내려가도 지우지 않습니다.
 *
 * 기준 수치는 운영 분포를 보고 다시 조정할 수 있습니다.
 */
export const ACHIEVEMENT_CATEGORIES = [
    "skill",
    "collection",
    "songSet",
    "season",
    "challenge",
    "community",
] as const;
export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];

const BASE_ACHIEVEMENT_METRICS = [
    "sRankCharts",
    "score990kCharts",
    "fullComboCharts",
    "pianistCharts",
    "realSRankCharts",
    "basicGrade",
    "examBasic",
    "examRecital",
    "opinions",
    "helpfulReceived",
    "patternEvaluations",
    "categoryBM",
    "categoryOrg",
    "categoryClJz",
    "categoryVar",
    "allDifficultySongs",
    "levelLadder",
    "revivedOpinions",
] as const;

export const ACHIEVEMENT_SONG_SET_KEYS = Object.keys(
    ACHIEVEMENT_SONG_SETS
) as AchievementSongSetKey[];
export type AchievementSongSetMetric = `songSet:${AchievementSongSetKey}`;
function songSetMetric(key: AchievementSongSetKey) {
    return `songSet:${key}` as const;
}
export type AchievementMetric =
    (typeof BASE_ACHIEVEMENT_METRICS)[number] | AchievementSongSetMetric;
/** 판정에 쓰는 값이며 서버가 한 번에 모아 옵니다. */
export const ACHIEVEMENT_METRICS: readonly AchievementMetric[] = [
    ...BASE_ACHIEVEMENT_METRICS,
    ...ACHIEVEMENT_SONG_SET_KEYS.map(songSetMetric),
];

/** 값 하나입니다. total이 있으면 기준이 비율(0부터 1)입니다. 카테고리처럼 곡 수가 바뀌는 값에 씁니다. */
export interface AchievementMetricValue {
    value: number;
    total?: number;
}
export type AchievementMetrics = Record<
    AchievementMetric,
    AchievementMetricValue
>;

/** 등급입니다. 1은 동, 2는 은, 3은 금, 4는 플래티넘, 5는 다이아입니다. 알약 숫자 I부터 V는 등급을 뜻합니다. */
export const ACHIEVEMENT_TIERS = [1, 2, 3, 4, 5] as const;
export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];

export interface AchievementDefinition {
    key: string;
    category: AchievementCategory;
    metric: AchievementMetric;
    /**
     * 이 업적이 가진 등급과 기준이며 업적마다 다릅니다. 다섯 단계를 모두 가질 수도 있고, 동과 은과 금 셋만 가질 수도 있고,
     * 아주 드문 업적은 다이아 하나만(`{ 5: 1 }`) 가질 수도 있습니다. 높은 등급일수록 기준도 높습니다. 비율 업적은 0부터 1입니다.
     */
    thresholds: Readonly<Partial<Record<AchievementTier, number>>>;
    /** 검정처럼 급으로 읽는 값이며 화면에서 기준을 급수로 보여 줍니다. */
    unit?: "count" | "grade" | "ratio" | "exam" | "lamp";
}

/** 검정 급수(10, 1)를 올라가는 값으로 바꿉니다. 7급은 4, 5급은 6, 3급은 8, 2급은 9, 1급은 10입니다(업적 기준 7, 5, 3, 2, 1급) */
export function examGradeScore(grade: number | null): number {
    return grade === null ? 0 : 11 - grade;
}
export function examGradeFromScore(score: number): number {
    return 11 - score;
}

/** 한 곡 업적의 램프입니다. 1은 S 이상, 2는 풀콤보, 3은 Pianist입니다. */
const ACHIEVEMENT_LAMPS = { s: 1, fullCombo: 2, pianist: 3 } as const;

/**
 * 곡 묶음 업적의 등급은 곡 수로 정합니다. 10곡 이상은 I부터 V(20, 40, 60, 80, 100%)이고,
 * 5부터 9곡은 I부터 III(1/3, 2/3, 전부)입니다. 2부터 4곡은 전부 채운 금 III 하나이고, 한 곡은 S, 풀콤보, Pianist입니다.
 */
export function songSetThresholds(
    count: number
): Partial<Record<AchievementTier, number>> {
    if (count === 1)
        return {
            1: ACHIEVEMENT_LAMPS.s,
            2: ACHIEVEMENT_LAMPS.fullCombo,
            3: ACHIEVEMENT_LAMPS.pianist,
        };
    if (count >= 10) {
        const [t1, t2, t3, t4] = [0.2, 0.4, 0.6, 0.8].map((ratio) =>
            Math.ceil(count * ratio)
        );
        return { 1: t1, 2: t2, 3: t3, 4: t4, 5: count };
    }
    if (count >= 5)
        return {
            1: Math.ceil(count / 3),
            2: Math.ceil((count * 2) / 3),
            3: count,
        };
    return { 3: count };
}

/** 한 곡을 S, 풀콤보, Pianist로 올리는 업적인지 판단합니다. 기준을 따로 정한 한 곡 묶음은 그 기준 하나뿐입니다. */
function isLampSongSet(set: AchievementSongSet) {
    return set.songs.length === 1 && !set.everyChart && !set.lamp;
}

const SONG_SET_DEFINITIONS: AchievementDefinition[] =
    ACHIEVEMENT_SONG_SET_KEYS.map((key) => {
        const set: AchievementSongSet = ACHIEVEMENT_SONG_SETS[key];
        const lamp = isLampSongSet(set);
        return {
            key,
            category: set.category,
            metric: songSetMetric(key),
            thresholds:
                lamp || set.songs.length > 1
                    ? songSetThresholds(set.songs.length)
                    : { 3: 1 },
            ...(lamp ? { unit: "lamp" as const } : {}),
        };
    });

export const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] = [
    // 실력
    {
        key: "s-rank",
        category: "skill",
        metric: "sRankCharts",
        thresholds: { 1: 10, 2: 50, 3: 200, 4: 500, 5: 1000 },
    },
    {
        key: "score-990k",
        category: "skill",
        metric: "score990kCharts",
        thresholds: { 1: 10, 2: 50, 3: 200, 4: 500, 5: 1000 },
    },
    {
        key: "full-combo",
        category: "skill",
        metric: "fullComboCharts",
        thresholds: { 1: 10, 2: 50, 3: 200, 4: 500, 5: 1000 },
    },
    {
        key: "pianist",
        category: "skill",
        metric: "pianistCharts",
        thresholds: { 1: 10, 2: 50, 3: 200, 4: 500, 5: 1000 },
    },
    {
        key: "real-s-rank",
        category: "skill",
        metric: "realSRankCharts",
        thresholds: { 1: 1, 2: 10, 3: 50, 4: 150, 5: 300 },
    },
    {
        key: "basic-grade",
        category: "skill",
        metric: "basicGrade",
        thresholds: { 1: 6000, 2: 6500, 3: 7000, 4: 7500, 5: 8000 },
    },
    // 한 곡의 모든 난이도를 S 이상으로 채운 곡 수입니다.
    {
        key: "all-difficulty",
        category: "skill",
        metric: "allDifficultySongs",
        thresholds: { 1: 1, 2: 10, 3: 50, 4: 150, 5: 300 },
    },
    // Lv.1부터 이어서 레벨마다 S 이상 채보가 있는 가장 높은 레벨입니다(Real의 마름모는 레벨이 아니라서 뺍니다)
    {
        key: "level-ladder",
        category: "skill",
        metric: "levelLadder",
        thresholds: { 1: 4, 2: 8, 3: 10, 4: 11, 5: 12 },
    },
    // 수집은 카테고리 곡 중 S 이상을 받은 곡(난이도 무관)의 비율입니다.
    {
        key: "category-bm",
        category: "collection",
        metric: "categoryBM",
        thresholds: { 1: 0.1, 2: 0.25, 3: 0.5, 4: 0.75, 5: 1 },
        unit: "ratio",
    },
    {
        key: "category-org",
        category: "collection",
        metric: "categoryOrg",
        thresholds: { 1: 0.1, 2: 0.25, 3: 0.5, 4: 0.75, 5: 1 },
        unit: "ratio",
    },
    {
        key: "category-cljz",
        category: "collection",
        metric: "categoryClJz",
        thresholds: { 1: 0.1, 2: 0.25, 3: 0.5, 4: 0.75, 5: 1 },
        unit: "ratio",
    },
    {
        key: "category-var",
        category: "collection",
        metric: "categoryVar",
        thresholds: { 1: 0.1, 2: 0.25, 3: 0.5, 4: 0.75, 5: 1 },
        unit: "ratio",
    },
    ...SONG_SET_DEFINITIONS,
    // 도전
    {
        key: "exam-basic",
        category: "challenge",
        metric: "examBasic",
        thresholds: { 1: 4, 2: 6, 3: 8, 4: 9, 5: 10 },
        unit: "exam",
    },
    {
        key: "exam-recital",
        category: "challenge",
        metric: "examRecital",
        thresholds: { 1: 4, 2: 6, 3: 8, 4: 9, 5: 10 },
        unit: "exam",
    },
    // 커뮤니티
    {
        key: "opinion",
        category: "community",
        metric: "opinions",
        thresholds: { 1: 1, 2: 10, 3: 30, 4: 50, 5: 100 },
    },
    {
        key: "helpful",
        category: "community",
        metric: "helpfulReceived",
        thresholds: { 1: 5, 2: 20, 3: 50, 4: 100, 5: 200 },
    },
    {
        key: "pattern-evaluation",
        category: "community",
        metric: "patternEvaluations",
        thresholds: { 1: 10, 2: 50, 3: 100, 4: 200, 5: 500 },
    },
    // 30일 넘게 의견이 없던 채보에 단 첫 의견 가운데 좋아요를 받은 것입니다.
    {
        key: "revived-opinion",
        category: "community",
        metric: "revivedOpinions",
        thresholds: { 1: 1, 2: 10, 3: 30 },
    },
];

/** 카테고리 업적이 보는 악곡 카테고리(`Music.category_short`)입니다. 곡이 한두 곡뿐인 카테고리는 넣지 않습니다. */
export const ACHIEVEMENT_MUSIC_CATEGORIES = {
    categoryBM: "BM",
    categoryOrg: "Org",
    categoryClJz: "Cl/Jz",
    categoryVar: "Var",
} as const satisfies Partial<Record<AchievementMetric, string>>;

const definitionByKey = new Map(
    ACHIEVEMENT_DEFINITIONS.map((definition) => [definition.key, definition])
);

export function getAchievementDefinition(key: string) {
    return definitionByKey.get(key) ?? null;
}

/** 비교할 값입니다. 비율 업적은 value / total이고 곡이 없으면 0입니다. */
function achievementScore(
    definition: AchievementDefinition,
    metric: AchievementMetricValue
) {
    if (definition.unit !== "ratio") return metric.value;
    return metric.total ? metric.value / metric.total : 0;
}

export interface AchievementStep {
    tier: AchievementTier;
    threshold: number;
}

/** 이 업적의 단계들을 등급 순으로 돌려줍니다(가진 등급만) */
export function achievementSteps(
    definition: AchievementDefinition
): AchievementStep[] {
    return ACHIEVEMENT_TIERS.flatMap((tier) => {
        const threshold = definition.thresholds[tier];
        return threshold === undefined ? [] : [{ tier, threshold }];
    });
}

/** 지금 값으로 닿은 가장 높은 등급을 돌려줍니다. 0이면 아직 없습니다. */
export function achievementTierFor(
    definition: AchievementDefinition,
    metric: AchievementMetricValue
): 0 | AchievementTier {
    const score = achievementScore(definition, metric);
    let tier: 0 | AchievementTier = 0;
    for (const step of achievementSteps(definition))
        if (score >= step.threshold) tier = step.tier;
    return tier;
}

/** 이미 얻은 등급 위로 이번 값으로 새로 닿은 단계들입니다. */
export function newAchievementTiers(
    definition: AchievementDefinition,
    metric: AchievementMetricValue,
    earnedTier: number
): AchievementTier[] {
    const score = achievementScore(definition, metric);
    return achievementSteps(definition)
        .filter((step) => step.tier > earnedTier && score >= step.threshold)
        .map((step) => step.tier);
}

export interface AchievementProgress {
    /** 다음 단계의 등급입니다. 가진 단계를 다 얻었으면 null입니다. */
    nextTier: AchievementTier | null;
    /** 다음 단계 기준입니다(비율 업적은 곡 수로 바꾼 값) */
    target: number | null;
    /** 지금 값입니다(비율 업적은 곡 수) */
    current: number;
    /** 진행 막대 0부터 1입니다. 0에서 다음 기준까지 차며 osu!와 Steam처럼 단계마다 0부터 다시 시작하지 않고 누적합니다. */
    ratio: number;
}

/** 목록과 상세의 진행 줄입니다. 얻은 단계 기준으로 그리며 값이 내려가도 얻은 단계는 유지합니다. */
export function achievementProgress(
    definition: AchievementDefinition,
    metric: AchievementMetricValue,
    earnedTier: number
): AchievementProgress {
    const next = achievementSteps(definition).find(
        (step) => step.tier > earnedTier
    );
    const current = metric.value;
    if (!next) {
        return { nextTier: null, target: null, current, ratio: 1 };
    }
    const nextTier = next.tier;
    const threshold = next.threshold;
    const target =
        definition.unit === "ratio"
            ? Math.ceil(threshold * (metric.total ?? 0))
            : threshold;
    const ratio =
        definition.unit === "exam" || definition.unit === "lamp"
            ? current >= threshold
                ? 1
                : 0
            : target > 0
              ? Math.min(1, Math.max(0, current / target))
              : 0;
    return { nextTier, target, current, ratio };
}

/** 채보 한 줄입니다. 그 사람의 기록이 없으면 셋 다 false입니다. */
export interface AchievementChartRow {
    musicIndex: string;
    difficulty: string;
    level: number;
    sRank: boolean;
    fullCombo: boolean;
    pianist: boolean;
}

function chartLamp(row: AchievementChartRow) {
    if (row.pianist) return ACHIEVEMENT_LAMPS.pianist;
    if (row.fullCombo) return ACHIEVEMENT_LAMPS.fullCombo;
    return row.sRank ? ACHIEVEMENT_LAMPS.s : 0;
}

/** 모든 채보와 그 사람의 램프로 곡 묶음, 한 곡 완주, 레벨 사다리 값을 냅니다. */
export function chartAchievementMetrics(
    rows: readonly AchievementChartRow[]
): Pick<
    AchievementMetrics,
    AchievementSongSetMetric | "allDifficultySongs" | "levelLadder"
> {
    const songs = new Map<string, AchievementChartRow[]>();
    for (const row of rows)
        songs.set(row.musicIndex, [...(songs.get(row.musicIndex) ?? []), row]);
    const songSets = Object.fromEntries(
        ACHIEVEMENT_SONG_SET_KEYS.map((key) => {
            const set: AchievementSongSet = ACHIEVEMENT_SONG_SETS[key];
            const charts = (musicIndex: string) =>
                (songs.get(musicIndex) ?? []).filter(
                    (row) =>
                        !set.difficulty || row.difficulty === set.difficulty
                );
            const passes = (row: AchievementChartRow) =>
                set.lamp === "fullCombo"
                    ? row.fullCombo || row.pianist
                    : row.sRank;
            const counts = (musicIndex: string) => {
                const list = charts(musicIndex);
                return set.everyChart
                    ? list.length > 0 && list.every(passes)
                    : list.some(passes);
            };
            const value = isLampSongSet(set)
                ? Math.max(0, ...charts(set.songs[0]).map(chartLamp))
                : set.songs.filter(counts).length;
            return [songSetMetric(key), { value }];
        })
    ) as Record<AchievementSongSetMetric, AchievementMetricValue>;
    const levels = new Set(
        rows
            .filter((row) => row.sRank && row.difficulty !== "Real")
            .map((row) => row.level)
    );
    let ladder = 0;
    while (levels.has(ladder + 1)) ladder += 1;
    return {
        ...songSets,
        allDifficultySongs: {
            value: [...songs.values()].filter((charts) =>
                charts.every((row) => row.sRank)
            ).length,
        },
        levelLadder: { value: ladder },
    };
}

/** 프로필 머리 자동 진열입니다. 고른 것이 없을 때 높은 단계와 달성 인원이 적은 순으로 3개를 고릅니다. */
export const ACHIEVEMENT_SHOWCASE_SIZE = 3;

export interface EarnedAchievement {
    key: string;
    tier: number;
    recipients?: number;
}

export function autoShowcase(earned: readonly EarnedAchievement[]) {
    return [...earned]
        .filter((item) => getAchievementDefinition(item.key))
        .sort(
            (a, b) =>
                b.tier - a.tier ||
                (a.recipients ?? Number.MAX_SAFE_INTEGER) -
                    (b.recipients ?? Number.MAX_SAFE_INTEGER) ||
                ACHIEVEMENT_DEFINITIONS.findIndex((d) => d.key === a.key) -
                    ACHIEVEMENT_DEFINITIONS.findIndex((d) => d.key === b.key)
        )
        .slice(0, ACHIEVEMENT_SHOWCASE_SIZE);
}

/** 업적들이 가진 단계 수의 합입니다. 업적 42 / 80 꼴 표시의 분모이며 업적마다 단계 수가 다릅니다. */
export function achievementStepTotal(
    definitions: readonly AchievementDefinition[]
) {
    return definitions.reduce(
        (sum, definition) => sum + achievementSteps(definition).length,
        0
    );
}
export const ACHIEVEMENT_TIER_TOTAL = achievementStepTotal(
    ACHIEVEMENT_DEFINITIONS
);

/**
 * 점수 비공개 프로필을 남이 볼 때는 점수에서 나온 업적(실력, 수집, 곡 묶음, 계절)을 보이지 않습니다.
 * 단계만으로도 기록 범위가 드러나기 때문입니다. 도전과 커뮤니티는 기여처럼 그대로 보입니다.
 */
const SCORE_BASED_ACHIEVEMENT_CATEGORIES: readonly AchievementCategory[] = [
    "skill",
    "collection",
    "songSet",
    "season",
];

export function visibleAchievementDefinitions(scoresHidden: boolean) {
    return scoresHidden
        ? ACHIEVEMENT_DEFINITIONS.filter(
              (definition) =>
                  !SCORE_BASED_ACHIEVEMENT_CATEGORIES.includes(
                      definition.category
                  )
          )
        : ACHIEVEMENT_DEFINITIONS;
}

/** 얻은 단계 한 줄입니다. 날짜는 NosLog가 확인한 때입니다. */
export interface AchievementRecord {
    key: string;
    tier: number;
    /** 플레이 활동 비공개를 남이 볼 때는 없습니다. */
    achievedAt?: string;
}

/** 한 사람의 업적 원자료입니다. 프로필 캐시에 싣고 요약과 목록은 여기서 계산합니다. */
export interface AchievementRecords {
    earned: AchievementRecord[];
    /** 프로필 머리에 건 업적 키입니다(칸 순서) */
    pins: string[];
    /** `${key}:${tier}` 키마다 그 단계를 얻은 사람 수입니다. */
    recipients: Record<string, number>;
}

export function recipientKey(key: string, tier: number) {
    return `${key}:${tier}`;
}

/** 달성일은 그날 동기화했다는 뜻이라 날짜를 빼고, 줄 순서로도 드러나지 않게 다시 놓습니다. */
function withoutAchievementDates(
    records: AchievementRecords
): AchievementRecords {
    return {
        ...records,
        earned: records.earned
            .map(({ key, tier }) => ({ key, tier }))
            .sort((a, b) => b.tier - a.tier || a.key.localeCompare(b.key)),
    };
}

/** 보는 사람에게 넘길 자료만 남깁니다. 점수 비공개면 실력과 수집 줄을 뺍니다. */
export function achievementRecordsForViewer(
    records: AchievementRecords,
    scoresHidden: boolean,
    activityHidden = false
): AchievementRecords {
    if (activityHidden)
        return achievementRecordsForViewer(
            withoutAchievementDates(records),
            scoresHidden
        );
    if (!scoresHidden) return records;
    const visible = new Set(
        visibleAchievementDefinitions(true).map((definition) => definition.key)
    );
    return {
        earned: records.earned.filter((item) => visible.has(item.key)),
        pins: records.pins.filter((key) => visible.has(key)),
        recipients: Object.fromEntries(
            Object.entries(records.recipients).filter(([key]) =>
                visible.has(key.split(":")[0])
            )
        ),
    };
}

/** 업적 키별로 얻은 가장 높은 단계입니다. */
export function highestAchievementTiers(earned: readonly AchievementRecord[]) {
    const tiers = new Map<string, number>();
    for (const item of earned)
        if (getAchievementDefinition(item.key))
            tiers.set(item.key, Math.max(tiers.get(item.key) ?? 0, item.tier));
    return tiers;
}

export interface AchievementSummary {
    /** 얻은 단계 수와 전체 단계 수입니다. 업적 23 / 51 꼴 표시에 씁니다. */
    earned: number;
    total: number;
    /** 머리 진열입니다. 고른 것이 있으면 그것을, 없으면 자동 진열을 씁니다. 배지 도움말용 달성일과 달성 인원도 포함합니다. */
    showcase: AchievementShowcaseItem[];
    /** 세는 단계 줄 전부입니다(보이는 업적, 가진 등급만). 분류 칩 수에 씁니다. */
    earnedRecords: AchievementRecord[];
    /** `${key}:${tier}` 키별로 그 단계를 얻은 사람 수입니다. 프로필 구역 육각 정보 카드에 씁니다. */
    recipients: Record<string, number>;
}

interface AchievementShowcaseItem {
    key: string;
    tier: number;
    achievedAt?: string;
    recipients?: number;
}

/** 새 소식 점을 다는 기간입니다. 한국 시간 날짜로 오늘 포함 7일입니다. */
const ACHIEVEMENT_RECENT_DAYS = 7;
const KST_OFFSET_MS = 9 * 3_600_000;
const DAY_MS = 86_400_000;

/** 얻은 날(한국 시간 날짜)이 오늘 포함 7일 안인지 판단합니다. 미래 시각은 안으로 봅니다. */
export function isRecentAchievement(achievedAt: string | undefined, now: Date) {
    if (!achievedAt) return false;
    const at = new Date(achievedAt).getTime();
    if (!Number.isFinite(at)) return false;
    const day = (time: number) => Math.floor((time + KST_OFFSET_MS) / DAY_MS);
    return day(now.getTime()) - day(at) < ACHIEVEMENT_RECENT_DAYS;
}

export function summarizeAchievements(
    records: AchievementRecords,
    scoresHidden = false
): AchievementSummary {
    const definitions = visibleAchievementDefinitions(scoresHidden);
    const visible = new Set(definitions.map((definition) => definition.key));
    // 정의에 없는 업적과 그 업적이 갖지 않은 등급의 줄은 세지 않습니다(단계 구성을 바꿔도 분모와 맞습니다)
    const earned = records.earned.filter(
        (item) =>
            visible.has(item.key) &&
            getAchievementDefinition(item.key)?.thresholds[
                item.tier as AchievementTier
            ] !== undefined
    );
    const highest = highestAchievementTiers(earned);
    const pinned = records.pins
        .filter((key) => highest.has(key))
        .map((key) => ({ key, tier: highest.get(key) ?? 0 }));
    const chosen = pinned.length
        ? pinned
        : autoShowcase(
              [...highest].map(([key, tier]) => ({
                  key,
                  tier,
                  recipients: records.recipients[recipientKey(key, tier)],
              }))
          ).map(({ key, tier }) => ({ key, tier }));
    const showcase: AchievementShowcaseItem[] = chosen.map(({ key, tier }) => ({
        key,
        tier,
        achievedAt: earned.find(
            (item) => item.key === key && item.tier === tier
        )?.achievedAt,
        recipients: records.recipients[recipientKey(key, tier)],
    }));
    return {
        earned: earned.length,
        earnedRecords: earned,
        recipients: records.recipients,
        total: achievementStepTotal(definitions),
        showcase,
    };
}

/**
 * 기준에 못 미치는 단계도 빼는 판정에서 지울 줄은 없어진 업적(예를 들어 빙고)과 그 업적이 갖지 않은 등급,
 * 지금 값이 그 등급 기준에 못 미치는 단계입니다. 관리자가 켤 때만 씁니다(평소 판정은 빼지 않습니다)
 */
export function staleAchievementRows<T extends { key: string; tier: number }>(
    rows: readonly T[],
    metrics: AchievementMetrics
): T[] {
    return rows.filter((row) => {
        const definition = getAchievementDefinition(row.key);
        if (!definition) return true;
        const threshold = definition.thresholds[row.tier as AchievementTier];
        if (threshold === undefined) return true;
        return (
            achievementScore(definition, metrics[definition.metric]) < threshold
        );
    });
}
