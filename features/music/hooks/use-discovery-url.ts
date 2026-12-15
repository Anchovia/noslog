import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { useLocalizedHref } from "@/components/i18n/locale-provider";
import type { DiscoveryQuery } from "@/features/music/schemas/discovery-schema";
import {
    discoveryQuerySchema,
    discoverySearchParams,
    parseDiscoverySearchParams,
} from "@/features/music/schemas/discovery-schema";

export default function useDiscoveryUrl({
    accountId,
    open,
}: {
    accountId: number | null;
    open: boolean;
}) {
    const href = useLocalizedHref();
    const params = useSearchParams();
    const serialized = params.toString();
    const query = useMemo(() => {
        const parsed = parseDiscoverySearchParams(
            Object.fromEntries(new URLSearchParams(serialized))
        );
        return accountId
            ? parsed
            : {
                  ...parsed,
                  records: [],
                  missMin: undefined,
                  missMax: undefined,
                  sort: parsed.sort === "recent" ? undefined : parsed.sort,
              };
    }, [serialized, accountId]);
    const [rangeDraft, setRangeDraft] = useState<DiscoveryQuery | null>(null);
    const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const rangeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(
        () => () => {
            if (searchTimer.current) clearTimeout(searchTimer.current);
            if (rangeTimer.current) clearTimeout(rangeTimer.current);
        },
        []
    );

    function commit(next: DiscoveryQuery, replace = false) {
        if (!discoveryQuerySchema.safeParse(next).success) return;
        if (searchTimer.current) clearTimeout(searchTimer.current);
        if (rangeTimer.current) clearTimeout(rangeTimer.current);
        const urlParams = discoverySearchParams(next);
        const url = href(`/music${urlParams.size ? `?${urlParams}` : ""}`);
        if (`${window.location.pathname}${window.location.search}` === url)
            return;
        window.history[replace || open ? "replaceState" : "pushState"](
            {},
            "",
            url
        );
    }
    function scheduleSearch(value: string) {
        if (searchTimer.current) clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(
            () => commit({ ...query, q: value.trim() }, true),
            300
        );
    }
    function cancelSearch() {
        if (searchTimer.current) clearTimeout(searchTimer.current);
    }
    function changeRange(next: DiscoveryQuery, immediate = false) {
        setRangeDraft(next);
        if (rangeTimer.current) clearTimeout(rangeTimer.current);
        const apply = () => {
            commit(next);
            setRangeDraft(null);
        };
        if (immediate) apply();
        else rangeTimer.current = setTimeout(apply, 300);
    }
    return {
        query,
        rangeDraft,
        commit,
        scheduleSearch,
        cancelSearch,
        changeRange,
    };
}

/** 상세 페이지의 뒤로가기가 이 조건으로 돌아오도록 남깁니다(오락실 discoveryQuery 선례) */
export function useRememberDiscoverySearch(queryKey: string) {
    useEffect(() => {
        try {
            sessionStorage.setItem(
                "noslog:music-discovery",
                window.location.search
            );
        } catch {
            // 저장소 접근이 막히면 돌아갈 조건을 남기지 않습니다.
        }
    }, [queryKey]);
}
