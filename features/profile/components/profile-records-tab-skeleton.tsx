"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import SearchField from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus } from "@/components/ui/skeleton";
import { PROFILE_RECORDS_PAGE_SIZE } from "@/features/profile/schemas/public-profile-schema";

import {
    ProfilePlayListHead,
    ProfilePlayListSkeleton,
} from "./profile-play-row";
import { noop, SortTriggerSkeleton } from "./profile-skeleton-parts";

/** 기록 탭 스켈레톤입니다. 도구 줄(세그먼트 M 최고 기록과 모든 기록, 고스트 정렬 M), 간격 16, 표 줄로 이룹니다. */
export function ProfileRecordsTabSkeleton() {
    const t = useTranslations();
    return (
        <section
            className="nl-profile-section nl-profile-records"
            data-kind="best"
            aria-busy="true"
        >
            <LoadingStatus label={t("profile.loading")} />
            <div className="nl-profile-records__toolbar" aria-hidden="true">
                <h2 className="nl-section-title nl-profile-records__title">
                    {t("profile.tabs.records")}
                </h2>
                <div className="nl-profile-records__controls">
                    <SortTriggerSkeleton
                        label={t("profile.records.sort.value")}
                        size="sm"
                    />
                </div>
                <SearchField
                    inline
                    readOnly
                    tabIndex={-1}
                    value=""
                    onClear={noop}
                    clearLabel={t("discovery.clearQuery")}
                    placeholder={t("profile.records.search")}
                />
                <SegmentedControl
                    label={t("profile.records.viewLabel")}
                    value="best"
                    onValueChange={noop}
                    options={(["best", "all"] as const).map((key) => ({
                        value: key,
                        label: t(`profile.records.${key}`, { count: "" }),
                    }))}
                />
            </div>
            <div className="nl-profile-plays__content" aria-hidden="true">
                <ProfilePlayListHead kind="all" metric="grade" />
                <ProfilePlayListSkeleton
                    count={PROFILE_RECORDS_PAGE_SIZE}
                    kind="all"
                />
            </div>
            <div className="nl-profile-list-actions" aria-hidden="true" inert>
                <ActionButton
                    variant="secondary"
                    className="nl-button--more"
                    onClick={noop}
                >
                    {t("profile.more")}
                </ActionButton>
            </div>
        </section>
    );
}
