"use server";

import {
    addChartComment as addChartCommentService,
    deleteMyChartComment as deleteMyChartCommentService,
    hideChartComment as hideChartCommentService,
    listChartComments as listChartCommentsService,
} from "@/features/contributions/server/chart-comment-service";
import {
    getMyChartDraftStatus as getMyChartDraftStatusService,
    openMyChartDraft as openMyChartDraftService,
    saveMyChartDraft as saveMyChartDraftService,
    submitMyChartDraft as submitMyChartDraftService,
    withdrawMyChartDraft as withdrawMyChartDraftService,
} from "@/features/contributions/server/chart-draft-service";

export async function getMyChartDraftStatus(chartId: number) {
    return getMyChartDraftStatusService(chartId);
}

export async function openMyChartDraft(chartId: number) {
    return openMyChartDraftService(chartId);
}

export async function saveMyChartDraft(input: unknown, locale: string) {
    return saveMyChartDraftService(input, locale);
}

export async function submitMyChartDraft(chartId: number, locale: string) {
    return submitMyChartDraftService(chartId, locale);
}

export async function withdrawMyChartDraft(chartId: number, locale: string) {
    return withdrawMyChartDraftService(chartId, locale);
}

export async function listChartComments(query: unknown) {
    return listChartCommentsService(query);
}

export async function addChartComment(input: unknown, locale: string) {
    return addChartCommentService(input, locale);
}

export async function deleteMyChartComment(commentId: number, locale: string) {
    return deleteMyChartCommentService(commentId, locale);
}

export async function hideChartComment(commentId: number) {
    return hideChartCommentService(commentId);
}
