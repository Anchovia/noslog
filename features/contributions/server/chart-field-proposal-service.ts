import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import {
    CHART_FIELD_PROPOSAL_DAILY_LIMIT,
    CHART_FIELD_PROPOSAL_STATUSES,
    type ChartFieldProposalField,
    chartFieldProposalReviewSchema,
    type ChartFieldProposalStatus,
    chartFieldUpdate,
    chartFieldValue,
    createChartFieldProposalSchema,
    isChartFieldProposalField,
    isChartFieldProposalStatus,
    normalizeProposalValue,
    toChartFieldValues,
} from "@/features/contributions/schemas/chart-field-proposal-schema";
import { clampListLimit } from "@/features/contributions/server/chart-draft-service";
import {
    contributionAwardQuery,
    refreshContributionViews,
} from "@/features/contributions/server/contribution-point-service";
import { notifyAdminTodo } from "@/features/social/server/admin-alert";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import { requireAdmin } from "@/lib/admin";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { isWithinDailyLimit } from "@/lib/daily-limit";
import db from "@/lib/db";
import { translatorFor } from "@/lib/i18n/messages";
import { logServerError } from "@/lib/observability/server";
import getSession from "@/lib/session";

const chartValueSelect = {
    id: true,
    difficulty: true,
    bpmMin: true,
    bpmMax: true,
    noteCount: true,
    durationSeconds: true,
    releasedAt: true,
    musicIdx: true,
} as const;

function refreshChart(musicIndex: string, difficulty: string) {
    updateTag(CACHE_TAGS.musicCatalog);
    updateTag(CACHE_TAGS.musicDetails);
    revalidatePath(
        `/music/${encodeURIComponent(musicIndex)}/${difficulty.toLowerCase()}`
    );
}

/**
 * 채보 정보 제안은 로그인한 누구나 낼 수 있습니다. 같은 사람이 같은 채보의 같은 칸에 낸 대기 중 제안이 있으면 새 값으로 바꿉니다.
 * 지금 값과 같은 제안은 받지 않고, 24시간에 CHART_FIELD_PROPOSAL_DAILY_LIMIT 건까지만 받습니다.
 */
export async function submitChartFieldProposal(
    input: unknown,
    requestedLocale: string
): Promise<ActionResult<{ field: ChartFieldProposalField }>> {
    const t = translatorFor(requestedLocale);
    const session = await getSession();
    if (!session.id) {
        return { success: false, message: t("contribution.loginRequired") };
    }

    const result = createChartFieldProposalSchema(t).safeParse(input);
    if (!result.success) {
        return actionValidationFailure(result.error, {
            message: t("contribution.proposal.checkInput"),
            alwaysIncludeFieldErrors: true,
        });
    }
    const data = result.data;

    try {
        const chart = await db.musicChart.findUnique({
            where: { id: data.chartId },
            select: chartValueSelect,
        });
        if (!chart) {
            return { success: false, message: t("contribution.submitError") };
        }
        const current = chartFieldValue(toChartFieldValues(chart), data.field);
        if (current === data.value) {
            return {
                success: false,
                message: t("contribution.proposal.same"),
                fieldErrors: { value: [t("contribution.proposal.same")] },
            };
        }

        const values = {
            value: data.value,
            previousValue: current,
            evidenceKind: data.evidenceKind,
            evidenceUrl: data.evidenceUrl,
            evidenceNote: data.evidenceNote,
        };
        const userId = session.id;
        // 세기와 넣기 사이를 사람마다 잠가 동시에 보낸 요청이 하루 한도를 넘지 않게 합니다.
        const saved = await db.$transaction(async (tx) => {
            const within = await isWithinDailyLimit(tx, {
                lockKey: `chart-field-proposal-daily:${userId}`,
                limit: CHART_FIELD_PROPOSAL_DAILY_LIMIT,
                countRecent: (since) =>
                    tx.chartFieldProposal.count({
                        where: { userId, createdAt: { gte: since } },
                    }),
            });
            const existing = await tx.chartFieldProposal.findFirst({
                where: {
                    userId,
                    chartId: chart.id,
                    field: data.field,
                    status: "pending",
                },
                select: { id: true },
            });
            if (existing) {
                await tx.chartFieldProposal.update({
                    where: { id: existing.id },
                    data: values,
                });
                return "updated";
            }
            if (!within) return "limit";
            await tx.chartFieldProposal.create({
                data: {
                    ...values,
                    userId,
                    chartId: chart.id,
                    field: data.field,
                },
            });
            return "created";
        });
        if (saved === "limit") {
            return {
                success: false,
                message: t("contribution.proposal.dailyLimit"),
            };
        }
        if (saved === "created") notifyAdminTodo("proposal");
        revalidatePath("/admin");
        revalidatePath("/admin/contributions");
        return {
            success: true,
            message: t("contribution.proposal.submitted"),
            field: data.field,
        };
    } catch (error) {
        logServerError(error, {
            event: "contribution.proposal.submit.failed",
            routePath: "/music/[index]/[difficulty]",
            routeType: "action",
        });
        return { success: false, message: t("contribution.submitError") };
    }
}

/** 이 채보에서 내가 낸 대기 중 제안(칸과 제안 값)을 모읍니다. 곡 상세 줄의 검토 중 표시에 씁니다. */
export async function listMyPendingChartFields(
    chartId: number
): Promise<Partial<Record<ChartFieldProposalField, string>>> {
    const session = await getSession();
    if (!session.id || !Number.isSafeInteger(chartId) || chartId < 1) {
        return {};
    }
    const rows = await db.chartFieldProposal.findMany({
        where: { userId: session.id, chartId, status: "pending" },
        select: { field: true, value: true },
    });
    const pending: Partial<Record<ChartFieldProposalField, string>> = {};
    for (const row of rows) {
        if (isChartFieldProposalField(row.field))
            pending[row.field] = row.value;
    }
    return pending;
}

export interface AdminChartFieldProposal {
    id: number;
    field: ChartFieldProposalField;
    value: string;
    previousValue: string | null;
    currentValue: string | null;
    evidenceKind: string;
    evidenceUrl: string | null;
    evidenceNote: string | null;
    status: string;
    rejectReason: string | null;
    createdAt: Date;
    updatedAt: Date;
    reviewedAt: Date | null;
    user: { id: number; username: string | null };
    chart: {
        id: number;
        difficulty: string;
        level: number;
        musicIndex: string;
        title: string;
    };
    /** 같은 사람이 지금까지 반영받은 수와 반려당한 수입니다. 믿을 만한 사람인지 가늠하는 데 씁니다. */
    authorApplied: number;
    authorRejected: number;
}

// range는 관리자 목록의 쪽(adminPageArgs)을 뜻합니다.
export async function listChartFieldProposals(
    status: ChartFieldProposalStatus,
    range: { skip: number; take: number }
): Promise<AdminChartFieldProposal[]> {
    await requireAdmin();
    const rows = await db.chartFieldProposal.findMany({
        where: { status },
        orderBy:
            status === "pending"
                ? { createdAt: "asc" }
                : { reviewedAt: "desc" },
        ...range,
        include: {
            user: { select: { id: true, username: true } },
            chart: {
                select: {
                    ...chartValueSelect,
                    level: true,
                    music: { select: { title: true } },
                },
            },
        },
    });
    const authorIds = [...new Set(rows.map((row) => row.userId))];
    const counts = authorIds.length
        ? await db.chartFieldProposal.groupBy({
              by: ["userId", "status"],
              where: {
                  userId: { in: authorIds },
                  status: { in: ["approved", "rejected"] },
              },
              _count: { _all: true },
          })
        : [];
    const countOf = (userId: number, which: string) =>
        counts.find((row) => row.userId === userId && row.status === which)
            ?._count._all ?? 0;

    return rows.flatMap((row) =>
        isChartFieldProposalField(row.field)
            ? [
                  {
                      id: row.id,
                      field: row.field,
                      value: row.value,
                      previousValue: row.previousValue,
                      currentValue: chartFieldValue(
                          toChartFieldValues(row.chart),
                          row.field
                      ),
                      evidenceKind: row.evidenceKind,
                      evidenceUrl: row.evidenceUrl,
                      evidenceNote: row.evidenceNote,
                      status: row.status,
                      rejectReason: row.reviewNote,
                      createdAt: row.createdAt,
                      updatedAt: row.updatedAt,
                      reviewedAt: row.reviewedAt,
                      user: row.user,
                      chart: {
                          id: row.chart.id,
                          difficulty: row.chart.difficulty,
                          level: row.chart.level,
                          musicIndex: row.chart.musicIdx,
                          title: row.chart.music.title,
                      },
                      authorApplied: countOf(row.userId, "approved"),
                      authorRejected: countOf(row.userId, "rejected"),
                  },
              ]
            : []
    );
}

// 상태 탭의 건수는 상태마다 전체를 기준으로 셉니다.
export async function countChartFieldProposalsByStatus(): Promise<
    Record<ChartFieldProposalStatus, number>
> {
    await requireAdmin();
    const rows = await db.chartFieldProposal.groupBy({
        by: ["status"],
        _count: { _all: true },
    });
    const counts = Object.fromEntries(
        CHART_FIELD_PROPOSAL_STATUSES.map((status) => [status, 0])
    ) as Record<ChartFieldProposalStatus, number>;
    for (const row of rows) counts[row.status] = row._count._all;
    return counts;
}

interface ChartFieldQueueStatus {
    /** 검토를 기다리는 제안 수(전체)입니다. */
    pending: number;
    /** 가장 오래 기다린 제안의 날수입니다. 대기가 없으면 null입니다. */
    oldestDays: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 대기 현황으로 제안 창 안내에 붙는 두 숫자를 구합니다.
 * 운영자가 한 명이라 언제 처리되는지를 개인 알림 대신 공개 숫자로 알립니다(IMDb와 Wikipedia AfC 방식)
 */
export async function getChartFieldQueueStatus(
    now = new Date()
): Promise<ChartFieldQueueStatus> {
    const [pending, oldest] = await Promise.all([
        db.chartFieldProposal.count({ where: { status: "pending" } }),
        db.chartFieldProposal.findFirst({
            where: { status: "pending" },
            orderBy: { createdAt: "asc" },
            select: { createdAt: true },
        }),
    ]);
    return {
        pending,
        oldestDays: oldest
            ? Math.max(
                  0,
                  Math.floor(
                      (now.getTime() - oldest.createdAt.getTime()) / DAY_MS
                  )
              )
            : null,
    };
}

type MyChartFieldProposalCounts = Record<ChartFieldProposalStatus, number>;

/** 내 제안의 상태별 수를 셉니다. 본인만 보며 반려 수까지 세므로 남에게는 주지 않습니다. */
export async function countMyChartFieldProposals(): Promise<MyChartFieldProposalCounts> {
    const empty = Object.fromEntries(
        CHART_FIELD_PROPOSAL_STATUSES.map((status) => [status, 0])
    ) as MyChartFieldProposalCounts;
    const session = await getSession();
    if (!session.id) return empty;
    const rows = await db.chartFieldProposal.groupBy({
        by: ["status"],
        where: { userId: session.id },
        _count: { _all: true },
    });
    for (const row of rows) {
        if (isChartFieldProposalStatus(row.status))
            empty[row.status] = row._count._all;
    }
    return empty;
}

/**
 * 운영자 검토에서 반영은 칸 값 변경과 출처(contribution) 기록과 제안 반영됨 표시를 한 트랜잭션으로 처리합니다.
 * 반려에는 사유가 필수입니다. 이미 처리된 제안은 건너뜁니다.
 */
export async function reviewChartFieldProposals(
    input: unknown
): Promise<ActionResult<{ processed: number }>> {
    const admin = await requireAdmin();
    const result = chartFieldProposalReviewSchema.safeParse(input);
    if (!result.success) {
        return actionValidationFailure(result.error, {
            message: "반려 사유와 고른 제안을 확인해 주세요.",
        });
    }
    const review = result.data;
    const seenVersions = new Map(
        review.decision === "apply"
            ? review.versions.map((item) => [item.id, item.updatedAt])
            : []
    );
    const now = new Date();

    try {
        const proposals = await db.chartFieldProposal.findMany({
            where: {
                id: {
                    in:
                        review.decision === "apply"
                            ? [...seenVersions.keys()]
                            : review.ids,
                },
                status: "pending",
            },
            include: {
                chart: { select: { difficulty: true, musicIdx: true } },
            },
        });

        // 처리한 건만 셉니다. 같은 제안을 두 운영자가 동시에 처리하면 늦은 쪽은 건너뜁니다.
        let processed = 0;
        if (review.decision === "reject") {
            const rejected = await db.chartFieldProposal.updateMany({
                where: {
                    id: { in: proposals.map((item) => item.id) },
                    status: "pending",
                },
                data: {
                    status: "rejected",
                    rejectReasonCode: review.reasonCode,
                    reviewNote: review.reason || null,
                    reviewedById: admin.id,
                    reviewedAt: now,
                    // 결과를 새로 알립니다. 전에 본 제안이라도 다시 점이 뜹니다.
                    authorSeenAt: null,
                },
            });
            processed = rejected.count;
        } else {
            // 고쳐서 반영하는 것은 한 건만 고를 때뿐입니다. 여러 건을 한 값으로 덮어쓰지 않습니다.
            const edited =
                proposals.length === 1 && review.value ? review.value : null;
            for (const proposal of proposals) {
                const field = proposal.field;
                if (!isChartFieldProposalField(field)) continue;
                const parsed = edited
                    ? normalizeProposalValue(field, edited)
                    : proposal.value;
                if (parsed === null) {
                    return {
                        success: false,
                        message: "고친 값을 확인해 주세요.",
                    };
                }
                // 먼저 대기 중인 제안을 차지합니다. 이미 처리됐으면 값과 출처와 점수를 쓰지 않습니다.
                const applied = await db.$transaction(async (tx) => {
                    const claimed = await tx.chartFieldProposal.updateMany({
                        where: {
                            id: proposal.id,
                            status: "pending",
                            updatedAt: seenVersions.get(proposal.id),
                        },
                        data: {
                            status: "approved",
                            appliedValue:
                                parsed === proposal.value ? null : parsed,
                            reviewedById: admin.id,
                            reviewedAt: now,
                            authorSeenAt: null,
                        },
                    });
                    if (!claimed.count) return false;
                    await tx.musicChart.update({
                        where: { id: proposal.chartId },
                        data: chartFieldUpdate(field, parsed),
                    });
                    await tx.chartFieldSource.create({
                        data: {
                            chartId: proposal.chartId,
                            field,
                            value: parsed,
                            source: "contribution",
                            sourceUrl: proposal.evidenceUrl,
                            note: proposal.evidenceNote,
                            proposalId: proposal.id,
                        },
                    });
                    // 반영 한 건당 기여 1점을 줍니다(같은 제안은 한 번만 셉니다).
                    await contributionAwardQuery(
                        [
                            {
                                userId: proposal.userId,
                                kind: "chart_field",
                                sourceKey: String(proposal.id),
                            },
                        ],
                        tx
                    );
                    return true;
                });
                if (applied) processed += 1;
            }
            if (proposals.length)
                refreshContributionViews(proposals.map((item) => item.userId));
            for (const chart of new Map(
                proposals.map((item) => [item.chartId, item.chart])
            ).values()) {
                refreshChart(chart.musicIdx, chart.difficulty);
            }
        }
        revalidatePath("/admin");
        revalidatePath("/admin/contributions");
        const verb = review.decision === "apply" ? "반영" : "반려";
        return {
            success: true,
            message: `${processed}건을 ${verb}했습니다.`,
            processed,
        };
    } catch (error) {
        logServerError(error, {
            event: "contribution.proposal.review.failed",
            routePath: "/admin/contributions",
            routeType: "action",
        });
        return { success: false, message: "제안을 처리하지 못했습니다." };
    }
}

export interface MyChartFieldProposal {
    id: number;
    field: ChartFieldProposalField;
    value: string;
    previousValue: string | null;
    /** 운영자가 고쳐서 반영한 값입니다. 제안 값과 같으면 null입니다. */
    appliedValue: string | null;
    status: string;
    /** 정해 둔 반려 사유입니다. */
    rejectReasonCode: string | null;
    rejectReason: string | null;
    createdAt: string;
    chart: {
        difficulty: string;
        level: number;
        musicIndex: string;
        title: string;
    };
}

/** 내 제안 목록(최근 순)을 돌려줍니다. 본인만 보며 반려 사유까지 보이므로 남에게는 주지 않습니다. */
export async function listMyChartFieldProposals(
    limit: number
): Promise<MyChartFieldProposal[]> {
    const session = await getSession();
    if (!session.id) return [];
    const rows = await db.chartFieldProposal.findMany({
        where: { userId: session.id },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        take: clampListLimit(limit),
        select: {
            id: true,
            field: true,
            value: true,
            previousValue: true,
            status: true,
            appliedValue: true,
            rejectReasonCode: true,
            reviewNote: true,
            createdAt: true,
            chart: {
                select: {
                    difficulty: true,
                    level: true,
                    musicIdx: true,
                    music: { select: { title: true } },
                },
            },
        },
    });
    return rows.flatMap((row) =>
        isChartFieldProposalField(row.field)
            ? [
                  {
                      id: row.id,
                      field: row.field,
                      value: row.value,
                      previousValue: row.previousValue,
                      status: row.status,
                      appliedValue: row.appliedValue,
                      rejectReasonCode: row.rejectReasonCode,
                      rejectReason: row.reviewNote,
                      createdAt: row.createdAt.toISOString(),
                      chart: {
                          difficulty: row.chart.difficulty,
                          level: row.chart.level,
                          musicIndex: row.chart.musicIdx,
                          title: row.chart.music.title,
                      },
                  },
              ]
            : []
    );
}

/**
 * 아직 보지 않은 처리 결과 수를 셉니다. 제안과 채보 초안 두 가지를 합쳐 새 결과 점에 씁니다.
 * 결과를 저장만 하고 알리지 않으면 기여자가 프로필을 다시 열 때까지 모릅니다(조사한 16곳 중 11곳이 결과를 알립니다).
 */
export async function countUnseenContributionResults(): Promise<number> {
    const session = await getSession();
    if (!session.id) return 0;
    const [proposals, drafts] = await Promise.all([
        db.chartFieldProposal.count({
            where: {
                userId: session.id,
                status: { in: ["approved", "rejected"] },
                reviewedAt: { not: null },
                authorSeenAt: null,
            },
        }),
        db.chartDraft.count({
            where: {
                userId: session.id,
                status: { in: ["changes_requested", "approved"] },
                reviewedAt: { not: null },
                authorSeenAt: null,
            },
        }),
    ]);
    return proposals + drafts;
}

/** 결과를 보았다고 표시합니다. 기여를 열면 부릅니다. */
export async function markContributionResultsSeen(now = new Date()) {
    const session = await getSession();
    if (!session.id) return;
    await Promise.all([
        db.chartFieldProposal.updateMany({
            where: {
                userId: session.id,
                status: { in: ["approved", "rejected"] },
                authorSeenAt: null,
            },
            data: { authorSeenAt: now },
        }),
        db.chartDraft.updateMany({
            where: {
                userId: session.id,
                status: { in: ["changes_requested", "approved"] },
                authorSeenAt: null,
            },
            data: { authorSeenAt: now },
        }),
    ]);
}
