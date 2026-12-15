"use server";

import { reviewChartDraft as reviewChartDraftService } from "@/features/contributions/server/chart-draft-review-service";
import { reviewChartFieldProposals as reviewChartFieldProposalsService } from "@/features/contributions/server/chart-field-proposal-service";

export async function reviewChartFieldProposals(input: unknown) {
    return reviewChartFieldProposalsService(input);
}

/** 채보 초안 검토를 합니다(수정 요청, 공개). 서비스가 운영자 권한을 확인합니다. */
export async function reviewChartDraft(input: unknown) {
    return reviewChartDraftService(input);
}
