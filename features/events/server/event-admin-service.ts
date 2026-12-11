import "server-only";

import {
    eventReviewSchema,
    type EventStatus,
    reviewUpdate,
} from "@/features/events/schemas/event-schema";
import { invalidateEvents } from "@/features/events/server/event-service";
import {
    dispatchSocialAfterResponse,
    queueEventSocial,
} from "@/features/social/server/social-publish";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import { requireAdmin } from "@/lib/admin";
import db from "@/lib/db";
import { logServerError } from "@/lib/observability/server";

export const ADMIN_EVENT_TABS = [
    "pending",
    "changes_requested",
    "approved",
    "rejected",
] as const satisfies readonly EventStatus[];

// range는 관리자 목록의 쪽(adminPageArgs)을 뜻합니다.
export async function getAdminEventList(
    status: EventStatus,
    range: { skip: number; take: number }
) {
    await requireAdmin();
    const [items, counts] = await Promise.all([
        db.communityEvent.findMany({
            where: { status },
            orderBy: [{ submittedAt: "desc" }, { updatedAt: "desc" }],
            ...range,
            select: {
                id: true,
                title: true,
                startsAt: true,
                endsAt: true,
                submittedAt: true,
                updatedAt: true,
                publishedAt: true,
                author: { select: { id: true, username: true } },
            },
        }),
        db.communityEvent.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return {
        items,
        counts: Object.fromEntries(
            counts.map((row) => [row.status, row._count._all])
        ) as Partial<Record<EventStatus, number>>,
    };
}

export async function getAdminEvent(id: number) {
    await requireAdmin();
    return db.communityEvent.findUnique({
        where: { id },
        include: {
            author: { select: { id: true, username: true } },
            reviewedBy: { select: { username: true } },
        },
    });
}

const EVENT_CHANGED_MESSAGE =
    "검토하는 동안 글이 바뀌었습니다. 새로고침해 주세요.";

// 승인과 수정 요청과 반려는 검토 대기인 글만 받습니다(다른 관리자가 먼저 처리했으면 거절합니다).
export async function reviewEvent(
    formData: FormData
): Promise<ActionResult<Record<never, never>, "decision" | "note">> {
    const admin = await requireAdmin();
    const parsed = eventReviewSchema.safeParse({
        id: formData.get("id"),
        updatedAt: formData.get("updatedAt"),
        decision: formData.get("decision"),
        note: String(formData.get("note") ?? ""),
    });
    if (!parsed.success)
        return actionValidationFailure<"decision" | "note">(parsed.error, {
            message: "입력을 확인해 주세요.",
            pickFields: ["decision", "note"],
            messageFields: ["note", "decision"],
            alwaysIncludeFieldErrors: true,
        });
    const event = await db.communityEvent.findUnique({
        where: { id: parsed.data.id },
        select: {
            status: true,
            title: true,
            content: true,
            startsAt: true,
            endsAt: true,
            bannerUrl: true,
            publishedAt: true,
            publishedBannerUrl: true,
            updatedAt: true,
        },
    });
    if (!event) return { success: false, message: "글을 찾을 수 없습니다." };
    const reviewedAt = new Date(parsed.data.updatedAt);
    if (event.updatedAt.getTime() !== reviewedAt.getTime())
        return { success: false, message: EVENT_CHANGED_MESSAGE };
    if (event.status !== "pending")
        return {
            success: false,
            message: "검토 대기인 글만 처리할 수 있습니다. 새로고침해 주세요.",
        };
    if (parsed.data.decision === "approve" && !event.bannerUrl)
        return {
            success: false,
            message:
                "대표 이미지가 없는 글은 승인할 수 없습니다. 수정을 요청해 주세요.",
        };
    try {
        const update = reviewUpdate(
            parsed.data.decision,
            event,
            parsed.data.note,
            admin.id,
            new Date(),
            event.publishedAt
        );
        // 위에서 읽은 판을 공개본으로 옮기므로 그사이 작성자가 고친 글이면 처리하지 않습니다.
        const changed = await db.$transaction(async (tx) => {
            const result = await tx.communityEvent.updateMany({
                where: {
                    id: parsed.data.id,
                    status: "pending",
                    updatedAt: reviewedAt,
                },
                data: update,
            });
            // 승인이나 반려로 공개판이 생기거나 사라졌을 때만 밖에 알립니다(수정 요청은 공개판 그대로입니다).
            if (result.count && parsed.data.decision !== "requestChanges") {
                await queueEventSocial(tx, parsed.data.id);
            }
            return result;
        });
        if (!changed.count)
            return { success: false, message: EVENT_CHANGED_MESSAGE };
        invalidateEvents();
        dispatchSocialAfterResponse();
        return {
            success: true,
            message:
                parsed.data.decision === "approve"
                    ? "승인했습니다."
                    : parsed.data.decision === "requestChanges"
                      ? "수정을 요청했습니다."
                      : "반려했습니다.",
        };
    } catch (error) {
        logServerError(error, {
            event: "events.review.failed",
            routePath: "/admin/events",
            routeType: "action",
        });
        return { success: false, message: "검토 결과를 저장하지 못했습니다." };
    }
}
