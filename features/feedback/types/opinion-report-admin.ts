import type { OpinionReportStatus } from "@/features/feedback/schemas/opinion-report-admin-schema";

export interface AdminOpinionReport {
    id: number;
    // 의견, 답글
    target: "opinion" | "reply";
    // 욕설, 괴롭힘, 혐오 등
    reason: string;
    explanation: string | null;
    // 신고할 때의 본문은 작성자가 고치거나 지워도 남습니다.
    snapshot: string;
    createdAt: string;
    status: OpinionReportStatus;
    reporter: { id: number; name: string };
    author: { id: number; name: string };
    // 공개 목록에서 가렸는지 나타냅니다. 의견과 답글이 지워졌으면 null입니다.
    hidden: boolean | null;
    // 의견이 있는 채보 상세입니다. 의견과 답글이 지워졌으면 null입니다.
    chart: { title: string; difficulty: string; href: string } | null;
}
