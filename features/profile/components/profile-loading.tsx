"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";

import { useTranslations } from "@/components/i18n/locale-provider";
import { foundationButtonClass } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { StatStripSkeleton } from "@/components/ui/stat-strip";
import { CONTRIBUTION_KINDS } from "@/features/contributions/contribution-level";
import { PINNED_RECORD_LIMIT } from "@/features/profile/schemas/pinned-record-schema";
import { cn } from "@/lib/cn";

import { ProfileAchievementsTabSkeleton } from "./profile-achievements-tab-skeleton";
import { ProfileActivityTabSkeleton } from "./profile-activity-tab-skeleton";
import { ProfileHeaderSkeleton } from "./profile-header-skeleton";
import {
    ProfilePlayListHead,
    ProfilePlayListSkeleton,
} from "./profile-play-row";
import { ProfileProgressSkeleton } from "./profile-progress";
import { ProfileRecordsTabSkeleton } from "./profile-records-tab-skeleton";
import {
    HeadlineSkeleton,
    noop,
    ProfileLevelsSkeleton,
} from "./profile-skeleton-parts";
import { ProfileStatsTabSkeleton } from "./profile-stats-tab-skeleton";

export {
    ProfileAchievementsTabSkeleton,
    ProfileActivityTabSkeleton,
    ProfileHeaderSkeleton,
    ProfileRecordsTabSkeleton,
    ProfileStatsTabSkeleton,
};

/**
 * 프로필 상위 폴백입니다. `[id]/loading.tsx`는 탭 하위 라우트까지 감싸서(Next 문서에서 loading은 page와 그 아래 모든 자식을
 * Suspense로 감쌉니다) 탭 주소를 바로 열면 안쪽 탭 폴백보다 먼저 보입니다. 그래서 현재 탭의 스켈레톤을 그립니다.
 */
export function ProfileLoadingForTab() {
    const parts = usePathname().split("/");
    const tab = parts[parts.indexOf("profile") + 2];
    if (tab === "records") return <ProfileRecordsTabSkeleton />;
    if (tab === "stats") return <ProfileStatsTabSkeleton />;
    if (tab === "achievements") return <ProfileAchievementsTabSkeleton />;
    if (tab === "activity") return <ProfileActivityTabSkeleton />;
    return <ProfileLoading />;
}

/**
 * 개요 탭 스켈레톤입니다. 실제 개요와 같은 구역, 클래스, 순서를 씁니다.
 * 고정 부분(지표, 기간, 구역 제목, 판정 이름, 더 보기)은 실제 부품과 글자를 그대로 쓰고 값, 그래프, 목록 자리만 스켈레톤으로 둡니다.
 */
export default function ProfileLoading() {
    const t = useTranslations();
    const metricOptions = [
        { value: "grade", label: t("profile.grade") },
        { value: "rating", label: t("profile.rating") },
    ] as const;
    const plays = (kind: "best" | "recent", title: string) => (
        <section
            className="nl-profile-section nl-profile-plays"
            data-kind={kind}
        >
            <div className="nl-profile-section__header" data-linked>
                <div className="nl-heading-row">
                    <h2 className="nl-section-title">{title}</h2>
                    {kind === "recent" ? (
                        <span className="nl-heading-link nl-control">
                            {t("achievement.all")}
                            <ChevronRight aria-hidden />
                        </span>
                    ) : null}
                    {kind === "best" ? (
                        <SegmentedControl
                            label={title}
                            value="grade"
                            options={metricOptions}
                            onValueChange={noop}
                        />
                    ) : null}
                </div>
            </div>
            <div className="nl-profile-plays__content">
                <ProfilePlayListHead
                    kind={kind === "best" ? "all" : "recent"}
                    metric="grade"
                />
                <ProfilePlayListSkeleton
                    kind={kind === "best" ? "all" : undefined}
                />
            </div>
            <div className="nl-profile-list-actions">
                <span
                    className={cn(
                        foundationButtonClass({ variant: "secondary" }),
                        "nl-button--more"
                    )}
                >
                    {t("profile.more")}
                </span>
            </div>
        </section>
    );
    return (
        <div className="nl-profile-body" aria-busy="true">
            <LoadingStatus label={t("profile.loading")} />
            <section
                className="nl-profile-section nl-profile-headline-face"
                aria-hidden="true"
                inert
            >
                <HeadlineSkeleton />
            </section>
            <PinnedSkeleton />
            <div className="nl-profile-main" aria-hidden="true" inert>
                <ProgressSkeleton />
                {plays("best", t("profile.bestPlays"))}
                {plays("recent", t("profile.recentPlays"))}
            </div>
            <div className="nl-profile-side" aria-hidden="true" inert>
                <ProfileLevelsSkeleton variant="summary" />
                <AchievementsSideSkeleton />
                <ContributionSideSkeleton />
            </div>
        </div>
    );
}

/** 고정 기록 스켈레톤입니다. 실제 카드(앨범 사진, 제목, 난이도 점수, Grd)와 같은 틀이며, 모드마다 고정한 곡이라 곡 수는 한도만큼 그립니다. */
function PinnedSkeleton() {
    const t = useTranslations();
    return (
        <section
            className="nl-profile-section nl-profile-pinned"
            aria-hidden="true"
            inert
        >
            <h2 className="nl-section-title">{t("profile.pinned.title")}</h2>
            <ol className="nl-profile-pinned__list">
                {Array.from({ length: PINNED_RECORD_LIMIT }, (_, index) => (
                    <li key={index} className="nl-profile-pinned__card">
                        <span className="nl-jacket nl-profile-pinned__jacket nl-skeleton" />
                        <div className="nl-profile-pinned__text">
                            <SkeletonText
                                className="nl-profile-pinned__title nl-entity-title"
                                width="l"
                            />
                            <SkeletonText
                                className="nl-profile-pinned__meta nl-metadata"
                                width="m"
                            />
                            <SkeletonText
                                className="nl-profile-pinned__grd nl-metric-display"
                                sample="0.00"
                            />
                        </div>
                    </li>
                ))}
            </ol>
        </section>
    );
}

/** 업적 구역 스켈레톤입니다. 제목과 개수 링크 자리, 육각 줄로 이룹니다. */
function AchievementsSideSkeleton() {
    const t = useTranslations();
    return (
        <section
            className="nl-profile-section nl-profile-achievements"
            aria-hidden="true"
        >
            <div className="nl-heading-row">
                <h2 className="nl-section-title">{t("achievement.title")}</h2>
                <span className="nl-heading-link nl-control">
                    <SkeletonText className="nl-control" sample="00 / 00" />
                    <ChevronRight aria-hidden />
                </span>
            </div>
            <ul className="nl-profile-achievements__strip">
                {Array.from({ length: 3 }, (_, index) => (
                    <li key={index} className="nl-profile-achievements__item">
                        <span
                            className="nl-achievement-hex nl-skeleton"
                            data-size="row"
                        />
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** 기여 구역 스켈레톤입니다. 제목, 등급 줄, 진행 막대, 종류별 수치 띠(실제 글자)로 이룹니다. */
function ContributionSideSkeleton() {
    const t = useTranslations();
    return (
        <section
            className="nl-profile-section nl-profile-contribution"
            aria-hidden="true"
        >
            <div className="nl-profile-section__header" data-linked>
                <div className="nl-heading-row">
                    <h2 className="nl-section-title">
                        {t("contribution.section.title")}
                    </h2>
                </div>
            </div>
            <div className="nl-stack nl-stack--12">
                <div className="nl-profile-contribution__level">
                    <SkeletonText className="nl-tag" sample="Lv.0" />
                    <SkeletonText className="nl-metadata" width="l" />
                </div>
                <div className="nl-bar-list__track nl-skeleton" />
                <StatStripSkeleton
                    labels={CONTRIBUTION_KINDS.map((kind) =>
                        t(`contribution.section.kind.${kind}`)
                    )}
                />
            </div>
        </section>
    );
}

/** 성장 추이 스켈레톤입니다. 제목, 지표 세그먼트, 기간(실제 글자), 그래프 자리로 이룹니다. */
function ProgressSkeleton() {
    const t = useTranslations();
    return (
        <section
            className="nl-profile-section nl-profile-progress"
            aria-hidden="true"
        >
            <div className="nl-profile-progress__header">
                <div className="nl-profile-progress__title">
                    <h2 className="nl-section-title">
                        {t("profile.progress")}
                    </h2>
                </div>
                <div className="nl-profile-progress__controls">
                    {/* 셀렉트 값은 스크립트가 돈 뒤 채워져 빈 칸으로 보이므로 같은 모양의 정적 트리거로 둡니다. */}
                    <span className="nl-compact-select nl-control nl-compact-select--compact">
                        <span>{t("profile.range.90")}</span>
                        <ChevronDown aria-hidden />
                    </span>
                    <SegmentedControl
                        label={t("profile.progressMetric")}
                        value="grade"
                        onValueChange={noop}
                        options={[
                            { value: "grade", label: t("profile.grade") },
                            {
                                value: "rating",
                                label: t("profile.rating"),
                            },
                        ]}
                    />
                </div>
            </div>
            <div className="nl-profile-progress__content">
                <ProfileProgressSkeleton />
            </div>
        </section>
    );
}
