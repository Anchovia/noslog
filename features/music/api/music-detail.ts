import { queryOptions } from "@tanstack/react-query";

import type {
    DetailTab,
    MusicDetailProps,
} from "@/features/music/types/music-detail";
import { ApiError, readApiResponse } from "@/lib/api/response";
import type { Locale } from "@/lib/i18n/routing";
import type { Difficulty } from "@/lib/music/difficulty";

export type MusicDetailQuery = {
    index: string;
    difficulty: Difficulty;
    tab: DetailTab;
    page: number;
    locale: Locale;
    accountId?: number;
    /** 순위 줄의 기준입니다. basic은 점수이고 recital은 Recital 그레이드입니다. */
    gradeMode?: "basic" | "recital";
};

function normalizeMusicDetailPage(tab: DetailTab, page: number) {
    return tab === "ranking" ? Math.max(1, page) : 1;
}

// 내 기록과 순위가 있는 탭(개요, 기록, 순위)만 기준이 달라집니다.
function normalizeGradeMode(query: MusicDetailQuery) {
    return query.gradeMode === "recital" && query.tab !== "tier"
        ? "recital"
        : "basic";
}

export function musicDetailQueryRootKey(index: string) {
    return ["music-detail", index] as const;
}

export function musicDetailQueryKey(query: MusicDetailQuery) {
    return [
        ...musicDetailQueryRootKey(query.index),
        query.difficulty,
        query.tab,
        normalizeMusicDetailPage(query.tab, query.page),
        query.locale,
        ...(normalizeGradeMode(query) === "recital" ? ["recital"] : []),
        ...(query.accountId ? [query.accountId] : []),
    ] as const;
}

async function fetchMusicDetail(query: MusicDetailQuery, signal?: AbortSignal) {
    const params = new URLSearchParams({
        index: query.index,
        difficulty: query.difficulty.toLowerCase(),
        tab: query.tab,
        page: String(normalizeMusicDetailPage(query.tab, query.page)),
        locale: query.locale,
        ...(normalizeGradeMode(query) === "recital"
            ? { grade: "recital" }
            : {}),
    });
    const response = await fetch(`/api/music-detail?${params}`, {
        cache: "no-store",
        credentials: "same-origin",
        signal,
    });

    return readApiResponse<MusicDetailProps>(response);
}

export function musicDetailQueryOptions(query: MusicDetailQuery) {
    return queryOptions({
        staleTime: 60_000,
        retry: (failureCount, error) =>
            failureCount < 1 &&
            (error instanceof TypeError ||
                (error instanceof ApiError && (error.status ?? 0) >= 500)),
        queryKey: musicDetailQueryKey(query),
        queryFn: ({ signal }) => fetchMusicDetail(query, signal),
    });
}
