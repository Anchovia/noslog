import { queryOptions } from "@tanstack/react-query";

import { listMyPendingChartFields } from "@/app/(site)/music/[index]/[difficulty]/proposal-actions";
import { contributionKeys } from "@/features/contributions/api/contribution-query-keys";

/** 이 채보에서 내가 낸 대기 중 제안을 가져옵니다. 로그인했을 때만 묻습니다. */
export function myPendingChartFieldsOptions(
    chartId: number,
    accountId?: number
) {
    return queryOptions({
        queryKey: contributionKeys.myPendingChartFields(
            chartId,
            accountId ?? 0
        ),
        enabled: Boolean(accountId),
        staleTime: 60_000,
        retry: false,
        queryFn: () => listMyPendingChartFields(chartId),
    });
}
