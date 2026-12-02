"use client";

import { Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import FilterChips from "@/components/ui/filter-chips";
import IconButton from "@/components/ui/icon-button";
import SearchField from "@/components/ui/search-field";
import SortMenu from "@/components/ui/sort-menu";
import { getBingoCatalog } from "@/features/bingos/bingo-catalog";
import BingoCatalogCard from "@/features/bingos/components/bingo-catalog-card";
import {
    type BingoCatalogItem,
    type BingoCatalogQuery,
    bingoCatalogQuerySchema,
} from "@/features/bingos/schemas/public-bingo-schema";
import useUrlSearchField from "@/lib/hooks/use-url-search-field";
import useWideLayout from "@/lib/hooks/use-wide-layout";

function versionGroups(items: BingoCatalogItem[]) {
    const groups: { version: string; items: BingoCatalogItem[] }[] = [];
    for (const item of items) {
        const version = item.sourceVersion ?? "";
        const last = groups.at(-1);
        if (last && last.version === version) last.items.push(item);
        else groups.push({ version, items: [item] });
    }
    return groups;
}

export default function BingoCatalogPage({
    items,
    isAuthenticated,
}: {
    items: BingoCatalogItem[];
    isAuthenticated: boolean;
}) {
    const t = useTranslations();
    const pathname = usePathname();
    const params = useSearchParams();
    const parsed = bingoCatalogQuerySchema.parse(Object.fromEntries(params));
    const query = isAuthenticated
        ? parsed
        : { ...parsed, status: "all" as const, sort: "release" as const };
    const wideLayout = useWideLayout();
    const visible = getBingoCatalog(items, query);
    const searching = query.q.trim() !== "";
    const searchInput = useRef<HTMLInputElement>(null);
    // 상태 칩(2026-09-22) — 필터 창 대신 늘 보이는 한 줄, 칩마다 지금 검색어 기준 개수. 게스트는 기록이 없어 칩 없음
    const statuses = (
        ["all", "progress", "unlocked", "full", "chance"] as const
    ).map((value) => ({
        value,
        label: t(`bingo.catalog.${value}`),
        count: getBingoCatalog(items, { ...query, status: value }).length,
    }));
    const sorts = (["release", "recent", "progress"] as const).map((value) => ({
        value,
        label: t(`bingo.catalog.sort.${value}`),
    }));
    // 정렬 · 상태는 한 걸음씩 뒤로가기에 남기고, 검색어 입력은 글자마다 쌓이지 않게 현재 기록을 바꾼다
    function commit(next: BingoCatalogQuery, replace = false) {
        const nextParams = new URLSearchParams({
            status: next.status,
            sort: next.sort,
        });
        if (next.q) nextParams.set("q", next.q);
        const url = `${pathname}?${nextParams}`;
        if (replace) window.history.replaceState({}, "", url);
        else window.history.pushState({}, "", url);
    }
    const search = useUrlSearchField({
        query: query.q,
        onCommit: (q) => commit({ ...query, q }, true),
    });
    const grouped = query.sort === "release";
    return (
        <div className="nl-bingo-catalog">
            <h1 className="nl-page-title">{t("bingo.title")}</h1>
            <div className="nl-bingo-catalog__controls">
                {isAuthenticated ? (
                    <FilterChips
                        row
                        className="nl-chips--wrapped"
                        label={t("bingo.catalog.status")}
                        multiple={false}
                        value={[query.status]}
                        onValueChange={([status]) =>
                            commit({ ...query, status })
                        }
                        options={statuses}
                    />
                ) : null}
                <div className="nl-bingo-catalog__tools">
                    <SearchField
                        {...search.inputProps}
                        ref={searchInput}
                        submit={false}
                        maxLength={200}
                        aria-label={t("bingo.search")}
                        placeholder={t("bingo.searchPlaceholder")}
                        clearLabel={t("discovery.clearQuery")}
                        onClear={search.clear}
                    />
                    <IconButton
                        variant="secondary"
                        label={t("bingo.search")}
                        onClick={() => searchInput.current?.focus()}
                    >
                        <Search className="nl-icon" aria-hidden />
                    </IconButton>
                    {isAuthenticated ? (
                        <SortMenu
                            label={t("discovery.sortLabel")}
                            value={query.sort}
                            options={sorts}
                            onValueChange={(sort) => commit({ ...query, sort })}
                            size={wideLayout ? undefined : "sm"}
                        />
                    ) : null}
                </div>
            </div>
            <p className="nl-control nl-bingo-catalog__count" role="status">
                {t("bingo.countSorted", {
                    count: visible.length,
                    sort: t(`bingo.catalog.sort.${query.sort}`),
                })}
            </p>
            {visible.length ? (
                grouped ? (
                    versionGroups(visible).map((group) => (
                        <section
                            key={group.version}
                            className="nl-bingo-catalog__group"
                        >
                            {group.version ? (
                                <h2 className="nl-component-title">
                                    {group.version}
                                </h2>
                            ) : null}
                            <BingoGrid
                                items={group.items}
                                isAuthenticated={isAuthenticated}
                            />
                        </section>
                    ))
                ) : (
                    <BingoGrid
                        items={visible}
                        isAuthenticated={isAuthenticated}
                    />
                )
            ) : (
                <p className="nl-body-secondary nl-muted" role="status">
                    {t(
                        !items.length
                            ? "bingo.catalogMissing"
                            : searching
                              ? "bingo.searchEmpty"
                              : "bingo.empty"
                    )}
                </p>
            )}
        </div>
    );
}

function BingoGrid({
    items,
    isAuthenticated,
}: {
    items: BingoCatalogItem[];
    isAuthenticated: boolean;
}) {
    return (
        <ul className="nl-bingo-catalog__grid">
            {items.map((item) => (
                <li key={item.id}>
                    <BingoCatalogCard
                        item={item}
                        isAuthenticated={isAuthenticated}
                    />
                </li>
            ))}
        </ul>
    );
}
