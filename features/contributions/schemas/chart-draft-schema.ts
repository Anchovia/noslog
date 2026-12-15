import { z } from "zod";

import { chartDocumentSchema } from "@/lib/chart-pattern/schema";
import {
    countChartMeasures,
    sortTimingPoints,
} from "@/lib/chart-pattern/timing";

// DB의 id는 32비트 정수입니다. 넘는 값은 쿼리까지 가지 않게 거절합니다.
const MAX_ROW_ID = 2_147_483_647;

/** 유저 초안 상태입니다. */
export const CHART_DRAFT_STATUSES = [
    "draft",
    "pending",
    "changes_requested",
    "approved",
] as const;
export type ChartDraftStatus = (typeof CHART_DRAFT_STATUSES)[number];

/** 작성자가 고칠 수 있는 상태입니다. 검토 요청 중에는 잠그고 요청을 취소하면 풀립니다. */
export const EDITABLE_DRAFT_STATUSES: readonly ChartDraftStatus[] = [
    "draft",
    "changes_requested",
];

/** 유저 초안 크기 한도입니다. 관리자 에디터 스키마(노트 10만)보다 좁게 둡니다. */
export const USER_DRAFT_MAX_NOTES = 20_000;
const USER_DRAFT_MAX_TIMING_POINTS = 1_000;
const USER_DRAFT_MAX_DURATION_MS = 30 * 60 * 1000;
/** 노트 끝 틱 한도입니다. 악보 길이가 이 틱에 비례합니다. */
export const USER_DRAFT_MAX_END_TICK = 10_000_000;
/** 트릴과 글리산도 길이 합 한도입니다. 뷰어와 에디터가 그리는 구간 수가 이 합에 비례합니다. */
export const USER_DRAFT_MAX_PATTERN_TICKS = 2_000_000;
/** 경로 제어점 합 한도입니다. 겹침 검사는 같은 틱에 몰린 제어점을 쌍으로 비교합니다. */
export const USER_DRAFT_MAX_PATH_POINTS = 2_000;
/** 마디 수 합 한도입니다. 타이밍 값만으로 뷰어가 만드는 표시가 수천만 개로 늘어나 탭이 멈추지 않게 합니다. */
const USER_DRAFT_MAX_MEASURES = 5_000;
/** 공개 전 초안 수 한도입니다. 계정 하나가 채보마다 초안을 채워 저장 공간을 쓰지 못하게 합니다. */
export const USER_DRAFT_MAX_OPEN = 50;

export const CHART_COMMENT_MAX_LENGTH = 500;
/** 한 사람이 24시간에 남길 수 있는 공개 채보 댓글 수입니다. 장난을 막으려는 한도입니다. */
export const CHART_COMMENT_DAILY_LIMIT = 50;

export const userDraftDocumentSchema = chartDocumentSchema.superRefine(
    (document, ctx) => {
        if (document.notes.length > USER_DRAFT_MAX_NOTES)
            ctx.addIssue({
                code: "custom",
                path: ["notes"],
                message: "too many notes",
            });
        if (document.timingPoints.length > USER_DRAFT_MAX_TIMING_POINTS)
            ctx.addIssue({
                code: "custom",
                path: ["timingPoints"],
                message: "too many timing points",
            });
        if (document.durationMs > USER_DRAFT_MAX_DURATION_MS)
            ctx.addIssue({
                code: "custom",
                path: ["durationMs"],
                message: "too long",
            });
        let patternTicks = 0;
        let pathPoints = 0;
        for (const note of document.notes) {
            if (note.type === "trill" || note.type === "glissando")
                patternTicks += note.durationTicks;
            pathPoints += note.points.length;
        }
        if (
            document.notes.some(
                (note) =>
                    note.tick + note.durationTicks > USER_DRAFT_MAX_END_TICK
            ) ||
            patternTicks > USER_DRAFT_MAX_PATTERN_TICKS ||
            pathPoints > USER_DRAFT_MAX_PATH_POINTS
        )
            ctx.addIssue({
                code: "custom",
                path: ["notes"],
                message: "notes too long",
            });
        if (countChartMeasures(document) > USER_DRAFT_MAX_MEASURES)
            ctx.addIssue({
                code: "custom",
                path: ["timingPoints"],
                message: "too many measures",
            });
        // 틱과 시각의 일치는 보지 않습니다. 에디터가 시각만 옮기고 공개 채보에도 어긋난 값이 있습니다.
        if (
            sortTimingPoints(document.timingPoints).some(
                (point, index, sorted) =>
                    index > 0 && point.timeMs < sorted[index - 1].timeMs
            )
        )
            ctx.addIssue({
                code: "custom",
                path: ["timingPoints"],
                message: "time goes backward",
            });
    }
);

export const saveUserDraftSchema = z.object({
    chartId: z.number().int().positive().max(MAX_ROW_ID),
    baseVersion: z.number().int().nonnegative(),
    document: userDraftDocumentSchema,
});

export const chartCommentInputSchema = z.object({
    chartId: z.number().int().positive().max(MAX_ROW_ID),
    /** 있으면 초안 검토 댓글(작성자와 운영자만 봅니다)이고 없으면 공개 채보 댓글입니다. */
    draftId: z.number().int().positive().max(MAX_ROW_ID).optional(),
    timeMs: z.number().int().min(0).max(USER_DRAFT_MAX_DURATION_MS),
    body: z.string().trim().min(1).max(CHART_COMMENT_MAX_LENGTH),
});

/** 서버 액션 인자는 타입 표시와 달리 아무 값이나 올 수 있습니다. */
export const chartRowIdSchema = z.number().int().positive().max(MAX_ROW_ID);

export const chartCommentListQuerySchema = z.object({
    chartId: z.number().int().positive().max(MAX_ROW_ID),
    draftId: z.number().int().positive().max(MAX_ROW_ID).optional(),
});

export const draftReviewSchema = z.object({
    draftId: z.number().int().positive().max(MAX_ROW_ID),
    // 운영자가 본 판이 그사이 작성자가 회수, 수정, 다시 요청해 바뀌었으면 처리하지 않습니다.
    version: z.number().int().nonnegative(),
    decision: z.enum(["request_changes", "publish"]),
});
