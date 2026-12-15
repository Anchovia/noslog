"use client";

import { ArrowUpDown, ChevronDown, ChevronRight } from "lucide-react";

import { useTranslations } from "@/components/i18n/locale-provider";
import { foundationButtonClass } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SkeletonText } from "@/components/ui/skeleton";
import StackedBar from "@/components/ui/stacked-bar";
import { PROFILE_TIER_KEYS } from "@/features/profile/schemas/profile-stats-schema";
import { cn } from "@/lib/cn";

import {
    PROFILE_TIER_COLORS,
    profileLevelDifficultyOptions,
    profileTierLabel,
} from "./profile-levels";

export const noop = () => {};

/** 정렬 메뉴 트리거(SortMenu 고스트)와 같은 모양의 정적 자리입니다. 글자는 기본 정렬입니다. */
export function SortTriggerSkeleton({
    label,
    size,
}: {
    label: string;
    size?: "sm";
}) {
    return (
        <span
            className={cn(
                foundationButtonClass({ variant: "ghost", size }),
                "nl-filter-trigger"
            )}
        >
            <ArrowUpDown className="nl-icon-small" aria-hidden />
            <span className="nl-truncate">{label}</span>
            <ChevronDown className="nl-icon-small" aria-hidden />
        </span>
    );
}

/** 핵심 수치 띠 스켈레톤입니다. 머리 안(672 이상)과 폰 개요 탭 면이 같은 틀을 씁니다. */
export function HeadlineSkeleton() {
    const t = useTranslations();
    return (
        <div className="nl-profile-headline">
            <dl className="nl-profile-headline__cells">
                <div className="nl-profile-headline__grade">
                    {/* 지표 고르기(CompactSelect M)는 값이 스크립트 뒤에 채워지므로 같은 모양의 정적 트리거로 둡니다. */}
                    <dt>
                        <span className="nl-compact-select nl-control nl-compact-select--compact">
                            <span>{t("profile.grade")}</span>
                            <ChevronDown aria-hidden />
                        </span>
                    </dt>
                    <dd className="nl-metric-display">
                        <SkeletonText
                            className="nl-metric-display"
                            sample="0,000.00"
                        />
                    </dd>
                </div>
                {(
                    [
                        "profile.headlineWorld",
                        "profile.headlineCountry",
                    ] as const
                ).map((label) => (
                    <div key={label} className="nl-profile-headline__rank">
                        <dt className="nl-control nl-muted">{t(label)}</dt>
                        <dd className="nl-metric-display">
                            <SkeletonText
                                className="nl-metric-display"
                                sample="#00"
                            />
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

/**
 * 레벨별 달성 스켈레톤입니다. 제목, (통계 탭) 난이도 세그먼트, 레벨 이름(1부터 8 묶음, 9 이상, REAL)과 빈 트랙, 값 자리,
 * 전체 레벨 보기, 범례(실제 글자)로 이룹니다.
 */
export function ProfileLevelsSkeleton({
    variant,
}: {
    variant: "summary" | "full";
}) {
    const t = useTranslations();
    const labels = ["1–8", "9", "10", "11", "12", "REAL 1", "REAL 2", "REAL 3"];
    return (
        <section
            className="nl-profile-section nl-profile-levels"
            data-variant={variant}
            aria-hidden="true"
        >
            <div className="nl-heading-row">
                <h2 className="nl-section-title">
                    {t("profile.levels.title")}
                </h2>
                {variant === "full" ? (
                    <SegmentedControl
                        className="nl-profile-levels__difficulty"
                        label={t("profile.levels.difficultyLabel")}
                        value="all"
                        onValueChange={noop}
                        options={profileLevelDifficultyOptions(t)}
                    />
                ) : null}
                {variant === "summary" ? (
                    <span className="nl-heading-link nl-control">
                        {t("achievement.all")}
                        <ChevronRight aria-hidden />
                    </span>
                ) : null}
            </div>
            <StackedBar
                rows={labels.map((label) => ({
                    key: label,
                    label,
                    segments: [],
                    value: (
                        <SkeletonText
                            className="nl-metric-value"
                            sample="00%"
                        />
                    ),
                }))}
            />
            {variant === "full" ? (
                <span className="nl-profile-disclosure nl-text-button nl-control">
                    {t("profile.showAllLevels")}
                    <ChevronDown aria-hidden />
                </span>
            ) : null}
            <div className="nl-profile-legend nl-metadata nl-muted">
                {PROFILE_TIER_KEYS.map((key) => (
                    <span key={key} className="nl-profile-legend__item">
                        <i style={{ background: PROFILE_TIER_COLORS[key] }} />
                        {profileTierLabel(key, t)}
                    </span>
                ))}
            </div>
        </section>
    );
}
