import type { PatternTendency } from "@/features/music/lib/pattern-tendency";
import type {
    ChartRankingRow,
    ChartScorePlayer,
} from "@/features/music/schemas/chart-ranking-schema";
import type { CommunityData } from "@/features/music/schemas/community-schema";
import type { Difficulty } from "@/lib/music/difficulty";
import type { PeerScoreComparison } from "@/lib/music/peer-score-comparison";
import type { UnlockStep } from "@/lib/music/unlock-condition";

export type DetailTab = "record" | "detail" | "ranking" | "tier";

export interface MusicInfo {
    index: string;
    background: string | null;
    title: string;
    localizedTitle: string | null;
    artist: string | null;
    category_short: string;
    normal: number;
    hard: number;
    expert: number;
    real: number | null;
    constants?: Partial<Record<Difficulty, number | null>>;
}

export interface UserPlayData {
    user_id: number;
    user: {
        id: number;
        username: string | null;
        avatar: string | null;
        grade_basic: number | null;
    };
    rank: string;
    fc_type: number;
    grade_basic: number;
    grade_recital: number | null;
    level: number;
    score: number;
    max_combo: number;
    play_count: number;
    clear_count: number | null;
    fullcombo_count: number;
    pianistic_count: number;
    judge_sjust: number | null;
    judge_just: number | null;
    judge_good: number | null;
    judge_miss: number | null;
    judge_near: number | null;
    note_rate_standard: number | null;
    note_rate_tenuto: number | null;
    note_rate_glissando: number | null;
    note_rate_trill: number | null;
    besttime: string;
}

export interface RecentChartPlay {
    id: number;
    score: number;
    best_score: number | null;
    max_combo: number;
    rank: string;
    grade_basic: number;
    class_basic: string | null;
    fast_count: number | null;
    slow_count: number | null;
    judge_sjust: number | null;
    judge_just: number | null;
    judge_good: number | null;
    judge_miss: number | null;
    judge_near: number | null;
    play_time: string;
}

export interface ScoreTrendPoint {
    id: number;
    score: number;
    rank: string;
    play_time: string;
}

export interface PerformanceTrendPoint {
    id: number;
    score: number;
    best_score: number | null;
    fast_count: number | null;
    slow_count: number | null;
    judge_sjust: number | null;
    judge_just: number | null;
    judge_good: number | null;
    judge_miss: number | null;
    judge_near: number | null;
    play_time: string;
}

/** 해금 단계가 가리키는 상세 화면입니다. 미션 빙고(표지 악곡이 이 곡인 빙고)와 검정(합격 보상이 이 곡인 검정)이 있습니다. */
export type UnlockLink =
    { kind: "bingo"; id: number } | { kind: "exam"; slug: string };

export interface ChartDetail {
    id: number;
    level: number;
    level_constant: number | null;
    bpm_min: number | null;
    bpm_max: number | null;
    note_count: number | null;
    duration_seconds: number | null;
    released_at: string | null;
    unlock_condition: string | null;
    /** 이 난이도의 해금 단계입니다. 이름은 보는 언어로 번역됩니다. */
    unlockSteps: (UnlockStep & { link: UnlockLink | null })[];
    play_video_url: string | null;
    chart_preview_url: string | null;
    has_published_pattern: boolean;
    /** 출처(`chart_field_sources`)가 있는 칸입니다. 없으면 확인 전입니다. */
    sourced_fields?: string[];
    scoreDistribution: {
        key: string;
        label: string;
        count: number;
    }[];
    playerCount: number;
    /** 공개된 서열표의 이 채보 값으로, 머리 수치 띠에 씁니다. 미등재는 value가 null 입니다. */
    tierValues: {
        mode: "basic" | "recital";
        goal: "s" | "990k" | "pianist";
        value: number | null;
    }[];
    /** 서열 변경 이력이며 개요 탭(detail)에서만 채웁니다. */
    tierHistory: {
        id: number;
        mode: "basic" | "recital";
        goal: "s" | "990k" | "pianist";
        previousValue: number | null;
        value: number | null;
        effectiveAt: string;
    }[];
    /** 참가자 점수(내림차순)이며 랭킹 탭 산점도에 씁니다. */
    scoreSeries: number[];
}

export interface MusicDetailProps {
    community?: CommunityData;
    /** 개요 탭 패턴 경향 계산값입니다. null은 공개 채보가 없다는 뜻이고, 없으면(undefined) 읽기 실패입니다. */
    patternTendency?: PatternTendency | null;
    accountId?: number;
    music: MusicInfo;
    difficulty: Difficulty;
    activeTab: DetailTab;
    isLoggedIn: boolean;
    userPlayData: UserPlayData | null;
    recentChartPlays: RecentChartPlay[];
    scoreTrend: ScoreTrendPoint[];
    performanceTrend: PerformanceTrendPoint[];
    peerScoreComparison: PeerScoreComparison | null;
    chartDetail: ChartDetail;
    ranking: {
        rows: ChartRankingRow[];
        page: number;
        pageSize: number;
        totalCount: number;
        userRank: number | null;
        /** 점수 분포 곡선 위 사진입니다. 참가자가 30명 이하면 모두, 넘으면 상위 3명과 나를 보여 줍니다. */
        players: ChartScorePlayer[];
    };
    tier: {
        currentConstant: number | null;
        constantHistory: {
            id: number;
            value: number;
            effectiveAt: string;
        }[];
        community: {
            average: number | null;
            count: number;
            distribution: { value: number; count: number }[];
        };
        currentEvaluation: {
            perceived_constant: number;
            stairs: number;
            chord: number;
            trill: number;
            glissando: number;
            repetition: number;
            comment: string | null;
        } | null;
        opinionCount: number;
        opinions: {
            id: number;
            perceivedConstant: number;
            comment: string;
            updatedAt: string;
            user: { id: number; username: string | null };
            positiveCount: number;
            negativeCount: number;
            viewerReaction: number | null;
            canDelete: boolean;
        }[];
    };
}
