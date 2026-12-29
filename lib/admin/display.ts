// 관리자 화면의 시각은 서버 시간대와 무관하게 한국 시간으로 보입니다.
export const adminDateFormat = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
});

export const ADMIN_EVENT_STATUS_LABELS = {
    draft: "임시저장",
    pending: "검토 대기",
    changes_requested: "수정 요청",
    approved: "공개",
    rejected: "반려",
} as const;

/** 서열표와 빙고 목록의 상태 이름입니다. */
export const ADMIN_PUBLISH_STATUS_LABELS: Record<string, string> = {
    draft: "임시 저장",
    published: "공개",
    archived: "보관",
};
