import "server-only";

import { Prisma } from "@prisma/client";

import { canContributeGoalVote } from "@/features/music/lib/community";
import type { CommunityMutation } from "@/features/music/schemas/community-schema";
import { communityMutationSchema } from "@/features/music/schemas/community-schema";
import { ApiError } from "@/lib/api/response";
import { isWithinDailyLimit } from "@/lib/daily-limit";
import db from "@/lib/db";
import { claimUploadTokenQuota } from "@/lib/upload-rate-limit";

async function detachDeletedOpinion(
    transaction: Prisma.TransactionClient,
    evaluationId: number
) {
    await transaction.communityOpinionHelpful.deleteMany({
        where: { evaluationId },
    });
    await transaction.communityOpinionReport.updateMany({
        where: { evaluationId },
        data: { evaluationId: null },
    });
}

/** 새 답글은 사람마다 24시간에 이만큼만 허용합니다. */
const REPLY_DAILY_LIMIT = 50;

type ReplyMutation = Extract<
    CommunityMutation,
    { action: "reply-save" | "reply-delete" | "reply-like" }
>;

// 답글은 의견과 같은 자격(그 채보 기록이 있어야 쓰기와 좋아요)을 갖고 한 단계만 달립니다.
async function executeReplyMutation(
    transaction: Prisma.TransactionClient,
    input: ReplyMutation,
    userId: number
) {
    const hasRecord = async (chartId: number) =>
        Boolean(
            await transaction.playData.findFirst({
                where: { chartId: chartId, userId: userId, score: { gt: 0 } },
                select: { id: true },
            })
        );

    if (input.action === "reply-save") {
        // 답글은 보이는 의견(또는 지운 의견 자리)에만 달 수 있고, 제외되거나 숨긴 의견에는 달 수 없습니다.
        const opinion = await transaction.communityChartEvaluation.findFirst({
            where: {
                id: input.evaluationId,
                chartId: input.chartId,
                excluded: false,
                opinionHidden: false,
            },
            select: { id: true, opinion: true },
        });
        if (!opinion) throw new ApiError("opinion_unavailable", "unavailable");
        if (!(await hasRecord(input.chartId)))
            throw new ApiError("chart_record_required", "ineligible");
        if (input.replyId !== undefined) {
            const updated = await transaction.communityOpinionReply.updateMany({
                where: {
                    id: input.replyId,
                    evaluationId: opinion.id,
                    userId,
                    hidden: false,
                },
                data: { body: input.body, translations: Prisma.DbNull },
            });
            if (!updated.count)
                throw new ApiError("reply_unavailable", "unavailable");
            return { chartId: input.chartId, evaluationId: opinion.id };
        }
        // 지운 의견 자리에는 새 답글을 받지 않고 남은 대화만 보입니다.
        if (opinion.opinion === null)
            throw new ApiError("opinion_unavailable", "unavailable");
        // 세기와 넣기 사이를 사람마다 잠가 동시에 보낸 요청이 하루 한도를 넘지 않게 합니다.
        const within = await isWithinDailyLimit(transaction, {
            lockKey: `community-reply-daily:${userId}`,
            limit: REPLY_DAILY_LIMIT,
            countRecent: (since) =>
                transaction.communityOpinionReply.count({
                    where: { userId, createdAt: { gte: since } },
                }),
        });
        if (!within) throw new ApiError("reply_daily_limit", "dailyLimit");
        await transaction.communityOpinionReply.create({
            data: { evaluationId: opinion.id, userId, body: input.body },
        });
        return { chartId: input.chartId, evaluationId: opinion.id };
    }

    const reply = await transaction.communityOpinionReply.findFirst({
        where: {
            id: input.replyId,
            hidden: false,
            evaluation: {
                chartId: input.chartId,
                excluded: false,
                opinionHidden: false,
            },
        },
        select: { id: true, userId: true, evaluationId: true },
    });
    if (!reply) throw new ApiError("reply_unavailable", "unavailable");

    if (input.action === "reply-delete") {
        if (reply.userId !== userId)
            throw new ApiError("reply_unavailable", "unavailable");
        // 신고 기록은 남기되 답글과의 연결만 끊습니다(의견 삭제와 같은 방식입니다).
        await transaction.communityOpinionReport.updateMany({
            where: { replyId: reply.id },
            data: { replyId: null },
        });
        await transaction.communityOpinionReply.delete({
            where: { id: reply.id },
        });
        return { chartId: input.chartId, evaluationId: reply.evaluationId };
    }

    // reply-like는 내 답글에는 누를 수 없습니다.
    if (reply.userId === userId)
        throw new ApiError("reply_unavailable", "unavailable");
    if (!(await hasRecord(input.chartId)))
        throw new ApiError("chart_record_required", "ineligible");
    if (input.selected)
        await transaction.communityOpinionReplyLike.upsert({
            where: { replyId_userId: { replyId: reply.id, userId } },
            create: { replyId: reply.id, userId },
            update: {},
        });
    else
        await transaction.communityOpinionReplyLike.deleteMany({
            where: { replyId: reply.id, userId },
        });
    return {
        chartId: input.chartId,
        evaluationId: reply.evaluationId,
        likeCount: await transaction.communityOpinionReplyLike.count({
            where: { replyId: reply.id },
        }),
        selected: input.selected,
    };
}

type ReportMutation = Extract<CommunityMutation, { action: "report" }>;
type HelpfulMutation = Extract<CommunityMutation, { action: "helpful" }>;
type SaveEvaluationMutation = Extract<
    CommunityMutation,
    { action: "save-evaluation" }
>;
type VoteMutation = Extract<
    CommunityMutation,
    { action: "save-vote" | "delete-vote" }
>;
type ChartRecord = Prisma.PlayDataGetPayload<{
    select: {
        id: true;
        score: true;
        rank: true;
        fcType: true;
        gradeRecital: true;
    };
}> | null;

async function reportReply(
    transaction: Prisma.TransactionClient,
    input: ReportMutation,
    replyId: number,
    userId: number
) {
    const { reason, explanation } = input.input;
    const reply = await transaction.communityOpinionReply.findFirst({
        where: {
            id: replyId,
            hidden: false,
            userId: { not: userId },
            evaluation: { excluded: false, opinionHidden: false },
        },
        select: {
            userId: true,
            body: true,
            evaluation: { select: { chartId: true } },
        },
    });
    if (!reply) throw new ApiError("reply_unavailable", "unavailable");
    await transaction.communityOpinionReport.upsert({
        where: { replyId_userId: { replyId, userId } },
        create: {
            replyId,
            userId,
            reason,
            explanation,
            authorId: reply.userId,
            opinionSnapshot: reply.body,
        },
        update: {},
    });
    return { chartId: reply.evaluation.chartId };
}

async function reportOpinion(
    transaction: Prisma.TransactionClient,
    input: ReportMutation,
    userId: number
) {
    const opinion = await transaction.communityChartEvaluation.findFirst({
        where: {
            id: input.input.evaluationId,
            excluded: false,
            opinionHidden: false,
            opinion: { not: null },
            userId: { not: userId },
        },
        select: { id: true, chartId: true, userId: true, opinion: true },
    });
    if (!opinion) throw new ApiError("opinion_unavailable", "unavailable");
    const { reason, explanation } = input.input;
    const evaluationId = opinion.id;
    await transaction.communityOpinionReport.upsert({
        where: { evaluationId_userId: { evaluationId, userId } },
        create: {
            evaluationId,
            userId,
            reason,
            explanation,
            authorId: opinion.userId,
            opinionSnapshot: opinion.opinion!,
        },
        update: {},
    });
    return { chartId: opinion.chartId };
}

async function markOpinionHelpful(
    transaction: Prisma.TransactionClient,
    input: HelpfulMutation,
    userId: number
) {
    const opinion = await transaction.communityChartEvaluation.findFirst({
        where: {
            id: input.evaluationId,
            excluded: false,
            opinionHidden: false,
            opinion: { not: null },
            userId: { not: userId },
        },
        select: { chartId: true },
    });
    if (!opinion) throw new ApiError("opinion_unavailable", "unavailable");
    const record = await transaction.playData.findFirst({
        where: {
            chartId: opinion.chartId,
            userId: userId,
            score: { gt: 0 },
        },
        select: { id: true },
    });
    if (!record) throw new ApiError("chart_record_required", "ineligible");
    if (input.selected)
        await transaction.communityOpinionHelpful.upsert({
            where: {
                evaluationId_userId: {
                    evaluationId: input.evaluationId,
                    userId,
                },
            },
            create: { evaluationId: input.evaluationId, userId },
            update: {},
        });
    else
        await transaction.communityOpinionHelpful.deleteMany({
            where: { evaluationId: input.evaluationId, userId },
        });
    return {
        chartId: opinion.chartId,
        helpfulCount: await transaction.communityOpinionHelpful.count({
            where: { evaluationId: input.evaluationId },
        }),
        selected: input.selected,
    };
}

async function deleteEvaluation(
    transaction: Prisma.TransactionClient,
    chartId: number,
    userId: number
) {
    // 지우고 다시 쓰면 운영자의 제외가 풀립니다.
    const own = await transaction.communityChartEvaluation.findUnique({
        where: { chartId_userId: { chartId, userId } },
        select: { excluded: true },
    });
    if (own?.excluded) throw new ApiError("evaluation_excluded", "unavailable");
    // 남의 답글이 달린 의견은 행을 지우면 답글까지 사라지므로 평가와 의견만 비우고 행은 남깁니다.
    // 운영자가 숨긴 의견도 행을 남겨, 지우고 다시 써도 숨김이 풀리지 않게 합니다.
    const withReplies = await transaction.communityChartEvaluation.findFirst({
        where: {
            chartId,
            userId,
            OR: [{ replies: { some: {} } }, { opinionHidden: true }],
        },
        select: { id: true },
    });
    if (withReplies) {
        await detachDeletedOpinion(transaction, withReplies.id);
        await transaction.communityChartEvaluation.update({
            where: { id: withReplies.id },
            data: {
                stairs: null,
                repetition: null,
                polyrhythm: null,
                offset: null,
                chords: null,
                opinion: null,
                opinionUpdatedAt: null,
                opinionCreatedAt: null,
                opinionTranslations: Prisma.DbNull,
            },
        });
        return { chartId };
    }
    await transaction.communityChartEvaluation.deleteMany({
        where: { chartId, userId },
    });
    return { chartId };
}

async function deleteOpinion(
    transaction: Prisma.TransactionClient,
    chartId: number,
    userId: number
) {
    const previous = await transaction.communityChartEvaluation.findUnique({
        where: { chartId_userId: { chartId, userId } },
        select: { id: true },
    });
    if (previous) await detachDeletedOpinion(transaction, previous.id);
    await transaction.communityChartEvaluation.updateMany({
        where: { chartId, userId },
        data: {
            opinion: null,
            opinionUpdatedAt: null,
            opinionCreatedAt: null,
            opinionTranslations: Prisma.DbNull,
        },
    });
    return { chartId };
}

async function saveEvaluation(
    transaction: Prisma.TransactionClient,
    input: SaveEvaluationMutation,
    record: ChartRecord,
    chartId: number,
    userId: number
) {
    if (!record || record.score <= 0)
        throw new ApiError("chart_record_required", "ineligible");
    const previous = await transaction.communityChartEvaluation.findUnique({
        where: { chartId_userId: { chartId, userId } },
        select: {
            id: true,
            opinion: true,
            opinionUpdatedAt: true,
            opinionCreatedAt: true,
            excluded: true,
        },
    });
    if (previous?.excluded)
        throw new ApiError("evaluation_excluded", "unavailable");
    const { stairs, repetition, polyrhythm, offset, chords } = input.input;
    const opinion = input.input.opinion || null;
    if (!opinion && previous?.opinion)
        await detachDeletedOpinion(transaction, previous.id);
    // 좋아요는 그 글에 준 것이라서 글이 바뀌면 새 글에 옮겨 붙지 않습니다.
    else if (previous?.opinion && previous.opinion !== opinion)
        await transaction.communityOpinionHelpful.deleteMany({
            where: { evaluationId: previous.id },
        });
    const now = new Date();
    const opinionCreatedAt = opinion
        ? (previous?.opinionCreatedAt ?? now)
        : null;
    const opinionUpdatedAt =
        previous?.opinion === opinion
            ? previous?.opinionUpdatedAt
            : opinion
              ? now
              : null;
    const values = {
        stairs,
        repetition,
        polyrhythm,
        offset,
        chords,
        opinion,
        opinionUpdatedAt,
        opinionCreatedAt,
        // 글이 바뀌면 전에 만든 번역은 맞지 않습니다.
        ...(previous?.opinion === opinion
            ? {}
            : { opinionTranslations: Prisma.DbNull }),
    };
    await transaction.communityChartEvaluation.upsert({
        where: { chartId_userId: { chartId, userId } },
        create: { chartId, userId, ...values },
        update: values,
    });
    return { chartId };
}

async function changeGoalVote(
    transaction: Prisma.TransactionClient,
    input: VoteMutation,
    record: ChartRecord,
    chartId: number,
    userId: number
) {
    const { mode, goal } = input.input;
    const scope = { chartId, userId, mode, goal };
    const existing = await transaction.chartGoalVote.findUnique({
        where: { chartId_userId_mode_goal: scope },
    });
    if (input.action === "save-vote") {
        if (!canContributeGoalVote(record, mode, goal))
            throw new ApiError("goal_record_required", "ineligible");
        if (existing?.excluded)
            throw new ApiError("vote_excluded", "unavailable");
        await transaction.chartGoalVote.upsert({
            where: { chartId_userId_mode_goal: scope },
            create: { ...scope, value: input.input.value },
            update: { value: input.input.value },
        });
    } else {
        if (!existing) return { chartId };
        if (existing.excluded)
            throw new ApiError("vote_excluded", "unavailable");
        await transaction.chartGoalVote.delete({ where: { id: existing.id } });
    }
    await transaction.chartGoalVoteAudit.create({
        data: {
            ...scope,
            action:
                input.action === "delete-vote"
                    ? "delete"
                    : existing
                      ? "edit"
                      : "create",
            previousValue: existing?.value ?? null,
            value: input.action === "save-vote" ? input.input.value : null,
            evidence: record
                ? {
                      playDataId: record.id,
                      score: record.score,
                      fcType: record.fcType,
                      gradeRecital: record.gradeRecital,
                  }
                : {},
        },
    });
    return { chartId };
}

async function executeMutation(
    transaction: Prisma.TransactionClient,
    input: CommunityMutation,
    userId: number
) {
    if (input.action === "report" && input.input.replyId !== undefined)
        return reportReply(transaction, input, input.input.replyId, userId);
    if (input.action === "report")
        return reportOpinion(transaction, input, userId);

    if (input.action === "helpful")
        return markOpinionHelpful(transaction, input, userId);

    if (
        input.action === "reply-save" ||
        input.action === "reply-delete" ||
        input.action === "reply-like"
    )
        return executeReplyMutation(transaction, input, userId);

    const chartId = "input" in input ? input.input.chartId : input.chartId;
    const chart = await transaction.musicChart.findUnique({
        where: { id: chartId },
        select: { id: true },
    });
    if (!chart) throw new ApiError("chart_unavailable", "unavailable");

    if (input.action === "delete-evaluation")
        return deleteEvaluation(transaction, chartId, userId);
    if (input.action === "delete-opinion")
        return deleteOpinion(transaction, chartId, userId);
    const record = await transaction.playData.findFirst({
        where: { chartId: chartId, userId: userId },
        select: {
            id: true,
            score: true,
            rank: true,
            fcType: true,
            gradeRecital: true,
        },
    });
    if (input.action === "save-evaluation")
        return saveEvaluation(transaction, input, record, chartId, userId);
    return changeGoalVote(transaction, input, record, chartId, userId);
}

// 한 줄을 덮어쓰거나 감사 기록을 남기는 쓰기와 신고는 스크립트 반복만 막는 한도로 셉니다(새 답글은 하루 한도가 따로 있습니다).
const QUOTA_ACTIONS = new Set([
    "save-evaluation",
    "delete-evaluation",
    "delete-opinion",
    "save-vote",
    "delete-vote",
    "helpful",
    "reply-like",
    "report",
]);

export async function mutateChartCommunity(input: unknown, userId: number) {
    const parsed = communityMutationSchema.safeParse(input);
    if (!parsed.success) throw new ApiError("invalid_contribution", "invalid");
    if (QUOTA_ACTIONS.has(parsed.data.action)) {
        const quota = await claimUploadTokenQuota(userId, "community-write");
        if (!quota.allowed)
            throw new ApiError("community_write_quota", "rateLimited");
    }
    // 새 답글은 사람마다 잠근 뒤 하루 수를 셉니다. 직렬화 격리에서는 잠금을 기다리기 전에 읽는 시점이 정해져
    // 앞 요청이 넣은 답글을 세지 못하고 충돌로 끝나므로, 새 답글만 기본 격리로 돌립니다.
    const newReply =
        parsed.data.action === "reply-save" &&
        parsed.data.replyId === undefined;
    // 동시 수정에서도 한 사람의 투표와 감사 전후 값을 한 트랜잭션으로 유지합니다.
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            return await db.$transaction(
                (transaction) =>
                    executeMutation(transaction, parsed.data, userId),
                newReply
                    ? undefined
                    : {
                          isolationLevel:
                              Prisma.TransactionIsolationLevel.Serializable,
                      }
            );
        } catch (error) {
            if (
                !(error instanceof Prisma.PrismaClientKnownRequestError) ||
                error.code !== "P2034" ||
                attempt === 2
            )
                throw error;
        }
    }
    throw new Error("Community transaction did not complete.");
}
