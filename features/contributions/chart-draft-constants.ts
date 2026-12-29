// 화면이 상수 때문에 zod 스키마까지 받지 않게 스키마 파일과 따로 둡니다.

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

/** 공개 전 초안 수 한도입니다. 계정 하나가 채보마다 초안을 채워 저장 공간을 쓰지 못하게 합니다. */
export const USER_DRAFT_MAX_OPEN = 50;

export const CHART_COMMENT_MAX_LENGTH = 500;
