"use server";

import {
    deleteMyChartDraft as deleteMyChartDraftService,
    listMyChartDrafts as listMyChartDraftsService,
} from "@/features/contributions/server/chart-draft-service";
import {
    countMyChartFieldProposals as countMyChartFieldProposalsService,
    countUnseenContributionResults as countUnseenContributionResultsService,
    listMyChartFieldProposals as listMyChartFieldProposalsService,
    markContributionResultsSeen as markContributionResultsSeenService,
} from "@/features/contributions/server/chart-field-proposal-service";

// 화면은 Server Action을 하나씩 차례로 보냅니다. 한 목록에 담는 두 가지는 한 액션에서 함께 읽습니다.
export async function listMyContributions(limit: number) {
    const [fields, drafts] = await Promise.all([
        listMyChartFieldProposalsService(limit),
        listMyChartDraftsService(limit),
    ]);
    return { fields, drafts };
}

export async function deleteMyChartDraft(draftId: number, locale: string) {
    return deleteMyChartDraftService(draftId, locale);
}

export async function countMyChartFieldProposals() {
    return countMyChartFieldProposalsService();
}

export async function countUnseenContributionResults() {
    return countUnseenContributionResultsService();
}

export async function markContributionResultsSeen() {
    return markContributionResultsSeenService();
}
