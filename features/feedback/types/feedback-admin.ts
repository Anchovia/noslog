import type { FeedbackStatus } from "@/features/feedback/schemas/feedback-admin-schema";

export interface AdminFeedbackReport {
    // `bug`와 `idea`는 오락실 제보입니다. 오락실 제보가 생기기 전 제보는 null입니다.
    category: string | null;
    content: string;
    createdAt: string;
    // 관리자 답변이며 없으면 null입니다.
    reply: string | null;
    hasImage: boolean;
    id: number;
    status: FeedbackStatus;
    user: {
        id: number;
        name: string;
    };
    // 오락실 상세의 고장 신고와 오락실 제보로 들어온 제보입니다. 일반 피드백이면 null입니다.
    arcade: {
        name: string;
        href: string;
        // 2번기 또는 관리자가 붙인 기체 이름입니다. 오락실 전체 제보면 null입니다.
        cabinet: string | null;
        // 기체 고장이나 이용 불가 등을 뜻합니다.
        type: string | null;
    } | null;
}
