import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import {
    tierBrowserListOptions,
    tierBrowserOverviewOptions,
    tierBrowserRecordsOptions,
} from "@/features/tiers/api/tier-browser";
import {
    selectTierBrowserBands,
    summarizeTierBrowserBands,
} from "@/features/tiers/lib/tier-browser-list";
import type {
    TierBrowserBand,
    TierBrowserOverview,
    TierBrowserQuery,
} from "@/features/tiers/schemas/tier-browser-schema";
import type { Locale } from "@/lib/i18n/routing";

export default function useTierBrowserData({
    query,
    initialQuery,
    initialOverview,
    initialBand,
    viewerId,
    locale,
    draft,
    open,
}: {
    query: TierBrowserQuery;
    initialQuery: TierBrowserQuery;
    initialOverview: TierBrowserOverview | null;
    initialBand: TierBrowserBand | null;
    viewerId: number | null;
    locale: Locale;
    draft: TierBrowserQuery;
    open: boolean;
}) {
    // 검색어는 받아 둔 목록에서 거릅니다. 개요, 목록, 내 기록은 검색어 없이 한 번만 받습니다.
    const options = tierBrowserOverviewOptions({ ...query, q: "" }, viewerId);
    const sameFilters =
        JSON.stringify(options.queryKey) ===
        JSON.stringify(
            tierBrowserOverviewOptions({ ...initialQuery, q: "" }, viewerId)
                .queryKey
        );
    // 첫 화면(SSR)의 개요와 첫 구간은 그때 검색어로 좁혀 옵니다. 조건과 검색어가 같을 때만 씁니다.
    const initial = sameFilters && query.q === initialQuery.q;
    const result = useQuery({
        ...options,
        initialData:
            sameFilters && !initialQuery.q
                ? (initialOverview ?? undefined)
                : undefined,
        placeholderData: keepPreviousData,
    });
    // 필터 창의 결과 수 미리보기는 고르는 중인 조건이라 받아 둔 목록이 없습니다. 검색어까지 서버가 셉니다.
    const preview = useQuery({
        ...tierBrowserOverviewOptions(draft, viewerId),
        enabled: open,
    });
    const titlePreference = (result.data ?? initialOverview)
        ?.showLocalizedTitle;
    const list = useQuery({
        ...tierBrowserListOptions(query, locale, titlePreference !== false),
        enabled: titlePreference !== undefined,
    });
    // 내 기록을 받을지는 개요가 알려 준 로그인 상태를 따릅니다(개요를 받기 전에는 첫 화면의 세션을 봅니다)
    const recordsViewerId = result.data ? result.data.viewerId : viewerId;
    const records = useQuery(tierBrowserRecordsOptions(query, recordsViewerId));
    const listed = Boolean(
        list.data && (recordsViewerId === null || records.data)
    );
    const content = useMemo(() => {
        if (list.data && (recordsViewerId === null || records.data))
            return selectTierBrowserBands(
                list.data.bands,
                records.data?.records ?? null,
                query.q
            );
        // 목록을 받기 전에는 첫 화면이 준 첫 구간만 있습니다.
        return initial && initialBand
            ? new Map([[initialBand.id, initialBand]])
            : null;
    }, [
        list.data,
        records.data,
        recordsViewerId,
        query.q,
        initial,
        initialBand,
    ]);
    const contentError = list.isError || records.isError;
    const base = result.data;
    const settled = listed && !result.isPlaceholderData;
    // 검색 중의 구간별 곡 수와 달성 수는 받아 둔 목록에서 셉니다. 목록을 받기 전에는 첫 화면이 준 개요를 씁니다.
    const searched = useMemo(
        () =>
            query.q && settled && base?.list && content
                ? {
                      ...base,
                      list: {
                          ...base.list,
                          bands: summarizeTierBrowserBands(
                              base.list.bands,
                              content,
                              query.goal,
                              base.viewerId !== null
                          ),
                      },
                  }
                : null,
        [query.q, query.goal, settled, base, content]
    );
    const initialSearched = query.q && initial ? initialOverview : null;
    const data = query.q ? (searched ?? initialSearched ?? base) : base;
    const pending = query.q
        ? !(searched ?? initialSearched)
        : result.isPlaceholderData || result.isPending;
    return {
        result,
        preview,
        list,
        records,
        content,
        contentError,
        initial,
        data,
        pending,
    };
}
