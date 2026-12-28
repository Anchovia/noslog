import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { useLocalizedHref } from "@/components/i18n/locale-provider";
import type { TierBrowserQuery } from "@/features/tiers/schemas/tier-browser-schema";
import {
    parseTierBrowserQuery,
    serializeTierBrowserQuery,
} from "@/features/tiers/schemas/tier-browser-schema";

export default function useTierBrowserUrl({
    open,
    setOpen,
}: {
    open: boolean;
    setOpen: (value: boolean) => void;
}) {
    const href = useLocalizedHref();
    const searchParams = useSearchParams();
    // 주소가 같으면 같은 객체를 줍니다. 검색어를 치거나 창을 여닫을 때 곡 카드를 다시 그리지 않기 위해서입니다.
    const query = useMemo(
        () => parseTierBrowserQuery(new URLSearchParams(searchParams)),
        [searchParams]
    );
    function commit(next: TierBrowserQuery, replace = false) {
        window.history[open || replace ? "replaceState" : "pushState"](
            {},
            "",
            href(`/tiers?${serializeTierBrowserQuery(next)}`)
        );
        setOpen(false);
    }
    // 곡 검색은 악곡 목록 검색과 같은 방식입니다. 300ms 쉬면 주소 q= 에 반영하고(기록은 덮어씁니다), 한글 조합 중에는 기다립니다.
    const [search, setSearch] = useState(query.q);
    const committedSearch = useRef(query.q);
    const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const composing = useRef(false);
    useEffect(() => {
        // 뒤로 가기 등 바깥에서 검색어가 바뀐 경우만 입력칸을 맞춥니다.
        if (query.q === committedSearch.current) return;
        committedSearch.current = query.q;
        setSearch(query.q);
    }, [query.q]);
    useEffect(
        () => () => {
            if (searchTimer.current) clearTimeout(searchTimer.current);
        },
        []
    );
    function commitSearch(value: string) {
        if (searchTimer.current) clearTimeout(searchTimer.current);
        const q = value.trim();
        committedSearch.current = q;
        if (q !== query.q) commit({ ...query, q }, true);
    }
    function scheduleSearch(value: string) {
        if (searchTimer.current) clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => commitSearch(value), 300);
    }
    function changeSearch(value: string) {
        setSearch(value);
        if (!composing.current) scheduleSearch(value);
    }
    function submitSearch() {
        if (!composing.current) commitSearch(search);
    }
    function clearSearch() {
        setSearch("");
        commitSearch("");
    }
    function startComposition() {
        composing.current = true;
        if (searchTimer.current) clearTimeout(searchTimer.current);
    }
    function endComposition(value: string) {
        composing.current = false;
        scheduleSearch(value);
    }
    return {
        query,
        commit,
        search,
        changeSearch,
        submitSearch,
        clearSearch,
        startComposition,
        endComposition,
    };
}
