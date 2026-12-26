export type ExamMode = "basic" | "recital" | "event";

export interface ExamStageItem {
    id: number;
    position: number;
    label: string | null;
    requirementType: string;
    requiredValue: number;
    bestValue: number | null;
    musicIndex: string;
    title: string;
    localizedTitle?: string | null;
    artist: string | null;
    charts: { chartId: number; difficulty: string; level: number }[];
}

export interface ExamDashboardItem {
    id: number;
    slug: string;
    mode: ExamMode;
    scoringType: string;
    grade: number | null;
    shortLabel: string;
    title: string;
    description: string | null;
    feeNos: number;
    requiredGrade: number;
    rewards: {
        id: number;
        type: string;
        label: string;
        localizedTitle?: string | null;
        musicIndex: string | null;
    }[];
    isAchieved: boolean;
    submissionStatus: string | null;
    submissionReviewerNote: string | null;
    playerGrade: number | null;
    hasSyncedIdentity?: boolean;
    stages: ExamStageItem[];
}
