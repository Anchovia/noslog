// 화면이 상수와 표기 함수 때문에 zod 스키마까지 받지 않게 스키마 파일과 따로 둡니다.

/** 유저가 제안할 수 있는 채보 정보 칸입니다. 레벨 상수는 운영자만 고칩니다. */
export const CHART_FIELD_PROPOSAL_FIELDS = [
    "bpm",
    "note_count",
    "duration",
    "released_at",
] as const;
export type ChartFieldProposalField =
    (typeof CHART_FIELD_PROPOSAL_FIELDS)[number];

export const PROPOSAL_EVIDENCE_KINDS = ["video", "official", "direct"] as const;
export type ProposalEvidenceKind = (typeof PROPOSAL_EVIDENCE_KINDS)[number];

export const CHART_FIELD_PROPOSAL_STATUSES = [
    "pending",
    "approved",
    "rejected",
] as const;
export type ChartFieldProposalStatus =
    (typeof CHART_FIELD_PROPOSAL_STATUSES)[number];

export const PROPOSAL_EVIDENCE_URL_MAX = 500;
export const PROPOSAL_EVIDENCE_NOTE_MAX = 200;

export interface ChartFieldValues {
    bpm_min: number | null;
    bpm_max: number | null;
    note_count: number | null;
    duration_seconds: number | null;
    released_at: Date | string | null;
}

/** 지금 채보의 값을 제안과 같은 저장 형식으로 바꿉니다. 비어 있으면 null입니다. */
export function chartFieldValue(
    chart: ChartFieldValues,
    field: ChartFieldProposalField
): string | null {
    if (field === "bpm") {
        if (chart.bpm_min === null) return null;
        return chart.bpm_max !== null && chart.bpm_max !== chart.bpm_min
            ? `${chart.bpm_min}-${chart.bpm_max}`
            : String(chart.bpm_min);
    }
    if (field === "note_count") {
        return chart.note_count === null ? null : String(chart.note_count);
    }
    if (field === "duration") {
        return chart.duration_seconds === null
            ? null
            : String(chart.duration_seconds);
    }
    if (chart.released_at === null) return null;
    const date =
        typeof chart.released_at === "string"
            ? chart.released_at
            : chart.released_at.toISOString();
    return date.slice(0, 10);
}

/** 저장 형식을 화면 표기로 바꿉니다. 길이는 m:ss이고 BPM 범위는 en dash입니다. */
export function formatProposalValue(
    field: ChartFieldProposalField,
    value: string,
    locale = "ko-KR"
): string {
    if (field === "bpm") return value.replace("-", "–");
    if (field === "note_count") return Number(value).toLocaleString(locale);
    if (field === "duration") {
        const seconds = Number(value);
        return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    }
    return value;
}
