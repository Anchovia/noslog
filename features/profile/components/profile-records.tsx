"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import Button from "@/components/ui/button";
import SearchField from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus } from "@/components/ui/skeleton";
import SortMenu from "@/components/ui/sort-menu";
import { StatusMessage } from "@/components/ui/status-message";
import {
    type ProfileRecordsFilter,
    profileRecordsOptions,
} from "@/features/profile/api/profile-records";
import {
    PROFILE_RECORD_SORTS,
    PROFILE_RECORDS_PAGE_SIZE,
    type ProfileMode,
    type ProfileRecordsPayload,
} from "@/features/profile/schemas/public-profile-schema";
import useDebouncedValue from "@/lib/hooks/use-debounced-value";
import useDelayedFlag from "@/lib/hooks/use-delayed-flag";

import ProfilePlayRow, {
    ProfilePlayListHead,
    ProfilePlayListSkeleton,
} from "./profile-play-row";

/**
 * 프로필 기록 탭은 위 줄에 세그먼트 M(베스트 50, 모든 기록)과 고스트 정렬 M을 두고,
 * 표(순번, 자켓, 곡, 난이도, 점수, 등급, 곡 순위, 날짜, Grd)를 20개씩 더 보여 줍니다.
 */
export default function ProfileRecords({
    userId,
    counts,
    initialData,
    activityHidden,
}: {
    userId: number;
    counts: { best: number; all: number };
    initialData: ProfileRecordsPayload | null;
    /** 플레이 활동을 숨긴 남의 프로필은 달성일을 받지 않으니 최근 달성 순을 두지 않습니다. */
    activityHidden: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const params = useSearchParams();
    const mode: ProfileMode =
        params.get("mode") === "recital" ? "recital" : "basic";
    const [view, setView] = useState<ProfileRecordsFilter["view"]>("best");
    const [sort, setSort] = useState<ProfileRecordsFilter["sort"]>("value");
    const [search, setSearch] = useState("");
    const q = useDebouncedValue(search.trim(), 300);
    const filter: ProfileRecordsFilter = { view, mode, sort, q };
    const isInitial =
        view === "best" &&
        sort === "value" &&
        q === "" &&
        mode === (initialData?.query.mode ?? "basic");
    const result = useInfiniteQuery({
        ...profileRecordsOptions(userId, filter),
        initialData:
            isInitial && initialData
                ? { pages: [initialData], pageParams: [0] }
                : undefined,
        placeholderData: keepPreviousData,
    });
    // 보기나 정렬이 바뀌면 순서와 값의 뜻이 바뀝니다. 이전 목록 대신 같은 틀의 스켈레톤을 보여 줍니다.
    const switching = useDelayedFlag(
        result.isPlaceholderData && result.isFetching
    );
    const plays = result.data?.pages.flatMap((page) => page.items) ?? [];
    const viewLabel = (key: "best" | "all") =>
        t(`profile.records.${key}`, {
            count: counts[key].toLocaleString(locale),
        });
    return (
        <section
            className="nl-profile-section nl-profile-records"
            data-kind={view}
            aria-label={t("profile.tabs.records")}
        >
            <div className="nl-profile-records__toolbar">
                <h2 className="nl-section-title nl-profile-records__title">
                    {t("profile.tabs.records")}
                </h2>
                <div className="nl-profile-records__controls">
                    <SortMenu
                        size="sm"
                        label={t("discovery.sortLabel")}
                        value={sort}
                        onValueChange={setSort}
                        options={PROFILE_RECORD_SORTS.filter(
                            (value) => !activityHidden || value !== "recent"
                        ).map((value) => ({
                            value,
                            label: t(`profile.records.sort.${value}`),
                        }))}
                    />
                </div>
                <SearchField
                    inline
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    maxLength={100}
                    aria-label={t("profile.records.search")}
                    placeholder={t("profile.records.search")}
                    clearLabel={t("discovery.clearQuery")}
                    onClear={() => setSearch("")}
                />
                <SegmentedControl
                    label={t("profile.records.viewLabel")}
                    value={view}
                    onValueChange={setView}
                    options={(["best", "all"] as const).map((key) => ({
                        value: key,
                        label: viewLabel(key),
                    }))}
                />
            </div>
            <div
                className="nl-profile-plays__content"
                aria-busy={result.isFetching}
            >
                {switching || (result.isPending && !plays.length) ? (
                    <>
                        <LoadingStatus label={t("profile.loading")} />
                        <ProfilePlayListHead kind="all" metric="grade" />
                        <ProfilePlayListSkeleton
                            count={PROFILE_RECORDS_PAGE_SIZE}
                            kind="all"
                        />
                    </>
                ) : plays.length ? (
                    <>
                        <ProfilePlayListHead kind="all" metric="grade" />
                        <ol
                            className="nl-profile-play-list"
                            aria-label={viewLabel(view)}
                        >
                            {plays.map((play) => (
                                <ProfilePlayRow
                                    key={play.id}
                                    play={play}
                                    metric="grade"
                                />
                            ))}
                        </ol>
                    </>
                ) : result.isError ? null : (
                    <p className="nl-body-secondary nl-muted">
                        {t(q ? "discovery.emptyMusic" : "profile.bestEmpty")}
                    </p>
                )}
            </div>
            {result.isError ? (
                <StatusMessage
                    tone="quiet"
                    severity="danger"
                    role="alert"
                    title={t("profile.sectionFailed")}
                    action={
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                                void (result.isFetchNextPageError
                                    ? result.fetchNextPage()
                                    : result.refetch())
                            }
                        >
                            {t("common.retry")}
                        </Button>
                    }
                />
            ) : null}
            {!switching && result.hasNextPage ? (
                <div className="nl-profile-list-actions">
                    <ActionButton
                        variant="secondary"
                        className="nl-button--more"
                        busy={result.isFetchingNextPage}
                        busyLabel={t("discovery.loading")}
                        onClick={() => void result.fetchNextPage()}
                    >
                        {t("profile.more")}
                    </ActionButton>
                </div>
            ) : null}
        </section>
    );
}
