"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ImageDown, LayoutGrid, Link2, List, ListFilter } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import PageContainer from "@/components/layout/page-container";
import ActionButton from "@/components/ui/action-button";
import ActionMenu from "@/components/ui/action-menu";
import AppliedTokens from "@/components/ui/applied-tokens";
import Button from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import FullScreenDialog from "@/components/ui/full-screen-dialog";
import ResultState from "@/components/ui/result-state";
import SearchField from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SkeletonText } from "@/components/ui/skeleton";
import SortMenu from "@/components/ui/sort-menu";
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
import {
    parseTierBrowserQuery,
    serializeTierBrowserQuery,
    TIER_BROWSER_SORTS,
} from "@/features/tiers/schemas/tier-browser-schema";
import useWideLayout from "@/lib/hooks/use-wide-layout";
import { difficultyKey } from "@/lib/music/difficulty";
import { formatTierValue, tierListLabel } from "@/lib/tiers/tier-scope";

import TierBrowserBands from "./tier-browser-bands";
import {
    TierBrowserCardSkeleton,
    TierBrowserRowSkeleton,
} from "./tier-browser-card";
import TierExportDialog from "./tier-export-dialog";
import TierFilterFields from "./tier-filter-fields";
import TierListSwitcher from "./tier-list-switcher";
import TierRatingGuide from "./tier-rating-guide";

export default function TierBrowserPage({
    initialQuery,
    initialOverview,
    initialBand,
    viewerId,
}: {
    initialQuery: TierBrowserQuery;
    initialOverview: TierBrowserOverview | null;
    initialBand: TierBrowserBand | null;
    viewerId: number | null;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const wide = useWideLayout();
    const searchParams = useSearchParams();
    const query = parseTierBrowserQuery(new URLSearchParams(searchParams));
    const [draft, setDraft] = useState(initialQuery);
    const [open, setOpen] = useState(false);
    // 제목 줄 더보기 메뉴에는 이미지 내보내기, 링크 복사, 서열표 안내가 있습니다. 메뉴가 연 창을 닫으면 포커스는 더보기 단추로 돌아갑니다.
    const [exportOpen, setExportOpen] = useState(false);
    const [guideOpen, setGuideOpen] = useState(false);
    const [showNames, setShowNames] = useState(false);
    const moreRef = useRef<HTMLButtonElement>(null);
    const guideFromMenu = useRef(false);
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
    const filterCount =
        Number(query.difficulties.length > 0) +
        Number(query.levels.length > 0) +
        Number(query.bands.length > 0);
    const bands = data?.list?.bands ?? [];
    const total = bands
        .filter(
            (band) => !query.bands.length || query.bands.includes(band.value)
        )
        .reduce((sum, band) => sum + band.totalCount, 0);
    const previewTotal =
        preview.data?.list?.bands
            .filter(
                (band) =>
                    !draft.bands.length || draft.bands.includes(band.value)
            )
            .reduce((sum, band) => sum + band.totalCount, 0) ?? 0;
    if (wide && open) setOpen(false);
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
    const searchField = (
        <form
            role="search"
            className="nl-tier-search__form"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                if (!composing.current) commitSearch(search);
            }}
        >
            <SearchField
                value={search}
                maxLength={100}
                aria-label={t("discovery.musicPlaceholder")}
                placeholder={t("discovery.musicPlaceholder")}
                clearLabel={t("discovery.clearQuery")}
                onClear={() => {
                    setSearch("");
                    commitSearch("");
                }}
                onChange={(event) => {
                    setSearch(event.target.value);
                    if (!composing.current) scheduleSearch(event.target.value);
                }}
                onCompositionStart={() => {
                    composing.current = true;
                    if (searchTimer.current) clearTimeout(searchTimer.current);
                }}
                onCompositionEnd={(event) => {
                    composing.current = false;
                    scheduleSearch(event.currentTarget.value);
                }}
            />
        </form>
    );
    function levelToken(value: string) {
        return value.startsWith("real-")
            ? `Real ${value.slice(5)}`
            : `Lv.${value}`;
    }
    function bandToken(values: number[] = query.bands) {
        const selected = bands.filter((band) => values.includes(band.value));
        if (!selected.length) return values.map(formatTierValue).join(", ");
        if (selected.length === 1) return formatTierValue(selected[0].value);
        const first = bands.indexOf(selected[0]);
        const last = bands.indexOf(selected.at(-1)!);
        return last - first + 1 === selected.length
            ? `${formatTierValue(selected.at(-1)!.value)}–${formatTierValue(selected[0].value)}`
            : t("tiers.moreSelected", {
                  first: formatTierValue(selected[0].value),
                  count: selected.length - 1,
              });
    }
    // 제목 아래 메타 글줄에는 업데이트 날짜와 안내 링크를 둡니다. 어느 폭에서나 곡 수는 쓰지 않습니다.
    const updated = data?.list ? new Date(data.list.updatedAt) : null;
    const seoulYear = (date: Date) =>
        new Intl.DateTimeFormat("en", {
            year: "numeric",
            timeZone: "Asia/Seoul",
        }).format(date);
    const metaParts = [
        ...(updated
            ? [
                  <span key="updated">
                      {t("tiers.updatedOn", {
                          date: new Intl.DateTimeFormat(locale, {
                              ...(seoulYear(updated) === seoulYear(new Date())
                                  ? {}
                                  : { year: "numeric" }),
                              month: "short",
                              day: "numeric",
                              timeZone: "Asia/Seoul",
                          }).format(updated),
                      })}
                  </span>,
              ]
            : []),
        ...(data?.list
            ? [
                  <TierRatingGuide
                      key="guide"
                      query={query}
                      overview={data}
                      open={guideOpen}
                      onOpenChange={setGuideOpen}
                      onCloseAutoFocus={(event) => {
                          // 메뉴에서 열었으면 더보기 단추로, 메타 줄 링크로 열었으면 링크로 포커스를 돌립니다(기본)
                          if (!guideFromMenu.current) return;
                          guideFromMenu.current = false;
                          event.preventDefault();
                          moreRef.current?.focus();
                      }}
                  />,
              ]
            : []),
    ];
    const meta = (
        <div className="nl-tier-meta nl-metadata">
            {metaParts.map((part, index) => (
                <span key={part.key} className="nl-tier-meta__item">
                    {index ? <span aria-hidden="true"> · </span> : null}
                    {part}
                </span>
            ))}
        </div>
    );
    // 보기 방식은 격자(자켓)와 목록(행)입니다. 악곡 목록과 같은 부품과 문구를 씁니다. 폰은 결과 줄에 M, Wide는 결과 머리 줄에 L을 둡니다.
    const viewSwitch = (
        <SegmentedControl
            label={t("discovery.view")}
            value={query.view}
            onValueChange={(view) => commit({ ...query, view })}
            iconOnly
            size={wide ? undefined : "sm"}
            options={[
                {
                    value: "grid",
                    label: t("discovery.grid"),
                    icon: <LayoutGrid aria-hidden />,
                },
                {
                    value: "list",
                    label: t("discovery.list"),
                    icon: <List aria-hidden />,
                },
            ]}
        />
    );
    // 정렬은 구간 안 곡 순서를 정합니다. 악곡 목록과 같은 SortMenu를 쓰고 자리도 같습니다(폰 결과 줄 왼쪽 고스트 M, Wide 툴바 왼쪽 L).
    // 점수 낮은 순은 로그인했을 때만 보입니다. 구간과 같은 기준(받은 서열 데이터의 viewerId)을 씁니다.
    const signedIn = (data?.viewerId ?? viewerId) !== null;
    const sorts = TIER_BROWSER_SORTS.filter(
        (value) => value !== "score" || signedIn
    );
    const namesCheck =
        query.view === "grid" ? (
            <Checkbox
                checked={showNames}
                onChange={(event) => setShowNames(event.target.checked)}
                label={t("tiers.showNames")}
            />
        ) : null;
    const sortMenu = (
        <SortMenu
            size={wide ? undefined : "sm"}
            label={t("discovery.sortLabel")}
            value={sorts.includes(query.sort) ? query.sort : "position"}
            options={sorts.map((value) => ({
                value,
                label: t(
                    value === "level" || value === "name"
                        ? `discovery.sort.${value}`
                        : `tiers.sort.${value}`
                ),
            }))}
            onValueChange={(sort) => commit({ ...query, sort })}
        />
    );
    async function copyLink() {
        try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success(t("tiers.linkCopied"));
        } catch {
            toast.error(t("tiers.linkCopyFailed"));
        }
    }
    const moreMenu = data?.list ? (
        <div
            className={wide ? "nl-tier-actions" : "nl-tier-more nl-page-title"}
        >
            {wide ? (
                <>
                    <ActionButton
                        variant="secondary"
                        size="icon"
                        ref={moreRef}
                        aria-label={t("tiers.export.menu")}
                        title={t("tiers.export.menu")}
                        onClick={() => setExportOpen(true)}
                    >
                        <ImageDown className="nl-icon" aria-hidden />
                    </ActionButton>
                    <ActionButton
                        variant="secondary"
                        size="icon"
                        aria-label={t("tiers.copyLink")}
                        title={t("tiers.copyLink")}
                        onClick={() => void copyLink()}
                    >
                        <Link2 className="nl-icon" aria-hidden />
                    </ActionButton>
                </>
            ) : (
                <ActionMenu
                    label={t("tiers.more")}
                    triggerRef={moreRef}
                    items={[
                        {
                            label: t("tiers.export.menu"),
                            onSelect: () => setExportOpen(true),
                        },
                        {
                            label: t("tiers.copyLink"),
                            onSelect: () => void copyLink(),
                        },
                        {
                            label: t("tiers.guide", {
                                goal: tierListLabel(query.mode, query.goal),
                            }),
                            onSelect: () => {
                                guideFromMenu.current = true;
                                setGuideOpen(true);
                            },
                        },
                    ]}
                />
            )}
            <TierExportDialog
                open={exportOpen}
                onOpenChange={setExportOpen}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    moreRef.current?.focus();
                }}
                query={query}
                overview={data}
                title={t("tiers.goalOption", {
                    goal: tierListLabel(query.mode, query.goal),
                })}
                formatBands={bandToken}
                conditions={[
                    ...query.difficulties,
                    ...query.levels.map(levelToken),
                    ...(query.q
                        ? [
                              t("tiers.export.query", {
                                  query: query.q,
                              }),
                          ]
                        : []),
                ]}
            />
        </div>
    ) : null;
    return (
        <PageContainer
            className="nl-tiers"
            data-layout={wide ? "wide" : "compact"}
        >
            <div className="nl-page-heading">
                <div className="nl-stack nl-stack--8">
                    {/* 제목은 서열표 스위처이며 네 서열표를 여기서 고릅니다.
                        h1 은 화면 읽기용 `S 서열표` 이고, 고르기 버튼은 h1 밖에 둡니다(접근성 문제로, 제목 안 버튼은 h1 이 `서열표 서열표 선택`으로 읽혔습니다) */}
                    <div className="nl-tier-heading">
                        <h1 className="sr-only">
                            {t("tiers.goalOption", {
                                goal: tierListLabel(query.mode, query.goal),
                            })}
                        </h1>
                        <TierListSwitcher
                            value={query}
                            onValueChange={({ mode, goal }) =>
                                commit({ ...query, mode, goal, bands: [] })
                            }
                        />
                    </div>
                    {meta}
                </div>
                {wide ? (
                    <div className="nl-tier-head-side">
                        <div className="nl-tier-head-side__top">
                            <div className="nl-tier-search nl-tier-search--title">
                                {searchField}
                            </div>
                            {moreMenu}
                        </div>
                        <div className="nl-tier-toolbar">
                            {sortMenu}
                            {namesCheck}
                            {viewSwitch}
                        </div>
                    </div>
                ) : (
                    moreMenu
                )}
            </div>
            <div className="nl-tier-layout">
                {wide ? (
                    <aside
                        className="nl-tier-rail"
                        aria-label={t("tiers.conditions")}
                    >
                        {/* 필터 그룹 제목(h3) 위 단계이며 화면에는 안 보이게 둡니다(접근성 heading-order) */}
                        <h2 className="sr-only">{t("tiers.conditions")}</h2>
                        <TierFilterFields
                            query={query}
                            onChange={commit}
                            bands={bands}
                            defaultCollapsed
                        />
                    </aside>
                ) : null}
                <div className="nl-tier-results">
                    {!wide ? (
                        <div className="nl-filter-control-block">
                            {/* 폰과 중간 폭에서는 검색과 필터 아이콘 버튼, 정렬, 띠 값, 보기 전환 M을 둡니다.
                            넓은 폭의 정렬 줄은 머리 오른쪽 열로 올라가 있습니다. */}
                            <div className="nl-tier-search">
                                {searchField}
                                {!wide ? (
                                    <FullScreenDialog
                                        open={open}
                                        onOpenChange={(value) => {
                                            if (value) setDraft(query);
                                            setOpen(value);
                                        }}
                                        title={t("tiers.conditions")}
                                        onReset={() =>
                                            setDraft({
                                                ...draft,
                                                bands: [],
                                                difficulties: [],
                                                levels: [],
                                            })
                                        }
                                        trigger={
                                            <ActionButton
                                                variant="secondary"
                                                size="icon"
                                                className="nl-filter-icon-trigger"
                                                aria-label={t("music.filter")}
                                            >
                                                <ListFilter
                                                    className="nl-icon"
                                                    aria-hidden
                                                />
                                                {filterCount ? (
                                                    <span className="nl-filter-count nl-metadata">
                                                        {filterCount}
                                                    </span>
                                                ) : null}
                                            </ActionButton>
                                        }
                                        footer={
                                            <ActionButton
                                                busy={preview.isFetching}
                                                disabled={
                                                    !preview.data ||
                                                    preview.isError
                                                }
                                                onClick={() => commit(draft)}
                                            >
                                                {t("discovery.apply", {
                                                    count: previewTotal.toLocaleString(
                                                        locale
                                                    ),
                                                })}
                                            </ActionButton>
                                        }
                                    >
                                        <div className="nl-tier-filter-body">
                                            <TierFilterFields
                                                query={draft}
                                                onChange={setDraft}
                                                bands={
                                                    preview.data?.list?.bands ??
                                                    bands
                                                }
                                            />
                                            {preview.isError ? (
                                                <ResultState
                                                    message={t(
                                                        "tiers.loadError"
                                                    )}
                                                    action={
                                                        <ActionButton
                                                            variant="secondary"
                                                            onClick={() =>
                                                                void preview.refetch()
                                                            }
                                                        >
                                                            {t("tiers.retry")}
                                                        </ActionButton>
                                                    }
                                                />
                                            ) : null}
                                        </div>
                                    </FullScreenDialog>
                                ) : null}
                            </div>
                            {/* 폰 결과 줄은 왼쪽에 정렬(고스트 M), 오른쪽에 보기 전환 M을 두고, 체크는 정렬 칩 바로 오른쪽에 둡니다. */}
                            <div className="nl-tier-scope">
                                {sortMenu}
                                {namesCheck}
                                {viewSwitch}
                            </div>
                        </div>
                    ) : null}
                    <AppliedTokens
                        label={t("tiers.conditions")}
                        clearLabel={t("discovery.clearFilters")}
                        onClear={() =>
                            commit({
                                ...query,
                                bands: [],
                                difficulties: [],
                                levels: [],
                            })
                        }
                        tokens={[
                            ...(query.bands.length
                                ? [
                                      {
                                          key: "bands",
                                          label: bandToken(),
                                          removeLabel: t(
                                              "tiers.removeCondition",
                                              {
                                                  condition: `${t("tiers.bands")} ${bandToken()}`,
                                              }
                                          ),
                                          onRemove: () =>
                                              commit({ ...query, bands: [] }),
                                      },
                                  ]
                                : []),
                            ...query.difficulties.map((value) => ({
                                key: `difficulty-${value}`,
                                label: value,
                                tone: difficultyKey(value),
                                removeLabel: t("tiers.removeCondition", {
                                    condition: value,
                                }),
                                onRemove: () =>
                                    commit({
                                        ...query,
                                        difficulties: query.difficulties.filter(
                                            (current) => current !== value
                                        ),
                                    }),
                            })),
                            ...query.levels.map((value) => {
                                const label = levelToken(value);
                                return {
                                    key: `level-${value}`,
                                    label,
                                    removeLabel: t("tiers.removeCondition", {
                                        condition: value,
                                    }),
                                    onRemove: () =>
                                        commit({
                                            ...query,
                                            levels: query.levels.filter(
                                                (current) => current !== value
                                            ),
                                        }),
                                };
                            }),
                        ]}
                    />
                    {result.isError || contentError ? (
                        <ResultState
                            error
                            message={t("tiers.loadError")}
                            action={
                                <ActionButton
                                    variant="secondary"
                                    busy={
                                        result.isFetching ||
                                        list.isFetching ||
                                        records.isFetching
                                    }
                                    onClick={() => {
                                        if (result.isError)
                                            void result.refetch();
                                        if (list.isError) void list.refetch();
                                        if (records.isError)
                                            void records.refetch();
                                    }}
                                >
                                    {t("tiers.retry")}
                                </ActionButton>
                            }
                        />
                    ) : null}
                    {!data && pending ? (
                        // 첫 불러오기에서는 서열 구역 하나와 같은 틀(구역 머리, 카드 격자)의 스켈레톤을 보여 줍니다.
                        <div className="nl-tier-bands" aria-hidden="true">
                            <section className="nl-tier-band">
                                <header className="nl-tier-band__header">
                                    <SkeletonText
                                        className="nl-section-title"
                                        width="s"
                                    />
                                </header>
                                {query.view === "list" ? (
                                    <div className="nl-tier-list">
                                        {[0, 1, 2, 3, 4, 5].map((index) => (
                                            <TierBrowserRowSkeleton
                                                key={index}
                                                signedIn={viewerId !== null}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="nl-tier-grid">
                                        {[0, 1, 2, 3, 4, 5].map((index) => (
                                            <TierBrowserCardSkeleton
                                                key={index}
                                                signedIn={viewerId !== null}
                                            />
                                        ))}
                                    </div>
                                )}
                            </section>
                        </div>
                    ) : null}
                    {data ? (
                        <div
                            aria-busy={pending}
                            data-pending={pending || undefined}
                        >
                            {!data.list ? (
                                <ResultState message={t("tiers.noPublished")} />
                            ) : !total && query.q ? (
                                // 검색 결과가 없으면 한 줄과 `검색어 지우기`를 보여 줍니다(필터는 그대로 둡니다)
                                <ResultState
                                    message={t("tiers.searchEmpty", {
                                        query: query.q,
                                    })}
                                    action={
                                        <Button
                                            variant="secondary"
                                            onClick={() => {
                                                setSearch("");
                                                commitSearch("");
                                            }}
                                        >
                                            {t("discovery.clearQuery")}
                                        </Button>
                                    }
                                />
                            ) : !total ? (
                                <ResultState
                                    message={t("tiers.noCharts")}
                                    action={
                                        <Button
                                            variant="secondary"
                                            onClick={() =>
                                                commit({
                                                    ...query,
                                                    bands: [],
                                                    difficulties: [],
                                                    levels: [],
                                                })
                                            }
                                        >
                                            {t("discovery.clearFilters")}
                                        </Button>
                                    }
                                />
                            ) : contentError ? null : (
                                <TierBrowserBands
                                    query={query}
                                    overview={data}
                                    content={content}
                                    eagerBandId={
                                        initial && initialBand
                                            ? initialBand.id
                                            : null
                                    }
                                    pending={pending}
                                    showNames={showNames}
                                />
                            )}
                        </div>
                    ) : null}
                </div>
            </div>
        </PageContainer>
    );
}
