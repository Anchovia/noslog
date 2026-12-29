import "server-only";

import { cache } from "react";

import db from "@/lib/db";
import getSession from "@/lib/session";

export interface MyFeedbackItem {
    id: number;
    category: string | null;
    arcade: boolean;
    content: string;
    createdAt: string;
    status: "open" | "resolved";
    reply: string | null;
    repliedAt: string | null;
    /** 아직 읽지 않은 답변입니다. */
    unread: boolean;
}

// 내 제보는 최근 50건입니다. 불러오면서 새 답변을 읽음으로 바꿉니다(헤더 메뉴와 탭의 점이 사라집니다).
export async function listMyFeedback(): Promise<MyFeedbackItem[] | null> {
    const session = await getSession();
    if (!session.id) return null;
    const reports = await db.feedbackReport.findMany({
        where: { userId: session.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 50,
        select: {
            id: true,
            category: true,
            arcadeId: true,
            content: true,
            createdAt: true,
            status: true,
            reply: true,
            repliedAt: true,
            authorSeenAt: true,
        },
    });
    const unreadIds = reports
        .filter((report) => report.reply && !report.authorSeenAt)
        .map((report) => report.id);
    if (unreadIds.length)
        await db.feedbackReport.updateMany({
            where: { id: { in: unreadIds }, userId: session.id },
            data: { authorSeenAt: new Date() },
        });
    return reports.map((report) => ({
        id: report.id,
        category: report.category,
        arcade: report.arcadeId !== null,
        content: report.content,
        createdAt: report.createdAt.toISOString(),
        status: report.status === "resolved" ? "resolved" : "open",
        reply: report.reply,
        repliedAt: report.repliedAt?.toISOString() ?? null,
        unread: unreadIds.includes(report.id),
    }));
}

// 헤더 메뉴의 새 답변 점은 읽지 않은 답변 수로 정합니다.
// 루트 not-found가 셸을 한 벌 더 그려, 한 요청에서 한 번만 셉니다.
export const countUnreadFeedbackReplies = cache(async (userId: number) =>
    db.feedbackReport.count({
        where: { userId, reply: { not: null }, authorSeenAt: null },
    })
);
