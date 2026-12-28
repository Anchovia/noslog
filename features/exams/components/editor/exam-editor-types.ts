import type {
    ChartOption,
    ExamMode,
} from "@/features/exams/schemas/exam-editor-schema";

export type SearchPurpose = "stage" | "reward";

export interface MusicSearchResult {
    musicIndex: string;
    title: string;
    artist: string | null;
    charts: ChartOption[];
}

export const EXAM_INPUT_CLASS = "nl-input";
export const EXAM_LABEL_CLASS = "nl-metadata text-nl-subdued mb-nl-8 block ";

export function getExamModeLabel(mode: ExamMode) {
    if (mode === "basic") return "Basic";
    if (mode === "recital") return "Recital";
    return "Event";
}
