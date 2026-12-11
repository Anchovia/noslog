import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import { awardContribution } from "@/features/contributions/server/contribution-point-service";
import {
    type FeedbackStatus,
    feedbackStatusUpdateInputFromFormData,
    feedbackStatusUpdateSchema,
} from "@/features/feedback/schemas/feedback-admin-schema";
import type { AdminFeedbackReport } from "@/features/feedback/types/feedback-admin";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import { requireAdmin } from "@/lib/admin";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import { logServerError } from "@/lib/observability/server";

type FeedbackStatusUpdateResult = ActionResult<{ status: FeedbackStatus }>;

// 오락실 제보 종류입니다. 관리자 화면은 한국어라 공개 카탈로그(arcades.reportType.*)의 ko 문구를 옮겨 씁니다.
const ARCADE_REPORT_TYPE_LABELS: Record<string, string> = {
    unavailable: "기체 고장·이용 불가",
    condition: "기체 상태·입력 문제",
    count: "기체 수 변경",
    price: "요금 변경",
    hours: "영업시간 변경",
    address: "위치·주소 변경",
    other: "기타 정보",
};

function refreshFeedbackAdmin() {
    revalidatePath("/admin");
    revalidatePath("/admin/feedback");
}

function logFeedbackAdminError(
    error: unknown,
    event: string,
    routeType = "action"
) {
    logServerError(error, {
        event,
        routePath: "/admin/feedback",
        routeType,
    });
}

// range는 관리자 목록의 쪽(adminPageArgs)이며 주지 않으면 최근 100건입니다.
export async function listFeedbackReports(
    status: FeedbackStatus,
    range: { skip?: number; take: number } = { take: 100 }
): Promise<AdminFeedbackReport[]> {
    await requireAdmin();

    try {
        const reports = await db.feedbackReport.findMany({
            where: { status },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        nostalgiaName: true,
                    },
                },
                arcade: {
                    select: {
                        id: true,
                        name: true,
                        publicDetails: { select: { slug: true } },
                    },
                },
                cabinet: { select: { label: true, position: true } },
            },
            orderBy: { createdAt: "desc" },
            ...range,
        });

        return reports.map((report) => ({
            id: report.id,
            category: report.category,
            content: report.content,
            createdAt: report.createdAt.toISOString(),
            reply: report.reply,
            hasImage: Boolean(report.imageUrl),
            status,
            user: {
                id: report.user.id,
                name:
                    report.user.username ??
                    report.user.nostalgiaName ??
                    `유저 ${report.user.id}`,
            },
            // 어느 오락실과 기체의 무슨 제보인지 보여 줍니다. 처리 완료로 바꾸면 공개 기체 줄의 고장 신고 N이 줄어듭니다.
            arcade: report.arcade
                ? {
                      name: report.arcade.name,
                      href: `/gamecenter/${report.arcade.publicDetails?.slug ?? report.arcade.id}`,
                      cabinet: report.cabinet
                          ? (report.cabinet.label ??
                            `${report.cabinet.position + 1}번기`)
                          : null,
                      type: report.arcadeReportType
                          ? (ARCADE_REPORT_TYPE_LABELS[
                                report.arcadeReportType
                            ] ?? report.arcadeReportType)
                          : null,
                  }
                : null,
        }));
    } catch (error) {
        logFeedbackAdminError(error, "admin.feedback.list.failed", "page");
        throw error;
    }
}

// 상태 탭의 건수는 상태마다 전체 기준으로 셉니다.
export async function countFeedbackReportsByStatus(): Promise<
    Record<FeedbackStatus, number>
> {
    await requireAdmin();
    const rows = await db.feedbackReport.groupBy({
        by: ["status"],
        _count: { _all: true },
    });
    const counts: Record<FeedbackStatus, number> = { open: 0, resolved: 0 };
    for (const row of rows) counts[row.status] = row._count._all;
    return counts;
}

export async function updateFeedbackStatus(
    formData: FormData
): Promise<FeedbackStatusUpdateResult> {
    await requireAdmin();
    const result = feedbackStatusUpdateSchema.safeParse(
        feedbackStatusUpdateInputFromFormData(formData)
    );
    if (!result.success) {
        return actionValidationFailure(result.error, {
            message: "피드백 처리 요청을 확인해주세요.",
            preferFirstIssue: true,
            fieldPath: false,
        });
    }
    const input = result.data;

    try {
        const feedback = await db.feedbackReport.findUnique({
            where: { id: input.feedbackId },
            select: { id: true, status: true, userId: true, arcadeId: true },
        });
        if (!feedback) {
            return {
                success: false,
                message: "피드백을 찾을 수 없습니다.",
            };
        }
        if (feedback.status === input.status) {
            return {
                success: false,
                message:
                    input.status === "resolved"
                        ? "이미 처리 완료된 피드백입니다."
                        : "이미 접수 상태인 피드백입니다.",
            };
        }

        await db.feedbackReport.update({
            where: { id: feedback.id },
            // 처리 완료와 답변은 제보한 사람에게 새 답변(읽음 초기화)으로 알립니다. 다시 열면 답변은 남겨 둡니다.
            data: {
                status: input.status,
                reviewedAt: input.status === "resolved" ? new Date() : null,
                ...(input.status === "resolved" && input.reply
                    ? {
                          reply: input.reply,
                          repliedAt: new Date(),
                          authorSeenAt: null,
                      }
                    : {}),
            },
        });
        // 오락실 제보면 공개 오락실 화면의 열린 신고 수(캐시)도 바뀝니다.
        if (feedback.arcadeId !== null) updateTag(CACHE_TAGS.arcades);
        // 오락실 제보를 처리 완료하면 제보한 사람에게 기여 1점을 주고, 다시 열었다 닫아도 한 번만 줍니다.
        if (input.status === "resolved" && feedback.arcadeId !== null) {
            await awardContribution({
                userId: feedback.userId,
                kind: "arcade_report",
                sourceKey: String(feedback.id),
            });
        }
    } catch (error) {
        logFeedbackAdminError(error, "admin.feedback.status-update.failed");
        return {
            success: false,
            message: "피드백 상태를 변경하지 못했습니다.",
        };
    }

    refreshFeedbackAdmin();
    return {
        success: true,
        message:
            input.status === "resolved"
                ? "피드백을 처리 완료했습니다."
                : "피드백을 다시 열었습니다.",
        status: input.status,
    };
}
