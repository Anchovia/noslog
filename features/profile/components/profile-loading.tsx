"use client";

import {
    ArrowUpDown,
    Check,
    ChevronDown,
    ChevronRight,
    Grid3x3,
    LayoutGrid,
    List,
} from "lucide-react";
import { usePathname } from "next/navigation";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import { foundationButtonClass } from "@/components/ui/button";
import JudgementMarker, {
    judgementLabels,
} from "@/components/ui/judgement-marker";
import SearchField from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import StackedBar from "@/components/ui/stacked-bar";
import { StatStripSkeleton } from "@/components/ui/stat-strip";
import {
    ACHIEVEMENT_CATEGORIES,
    ACHIEVEMENT_DEFINITIONS,
} from "@/features/achievements/achievement-definitions";
import { CONTRIBUTION_KINDS } from "@/features/contributions/contribution-level";
import { PINNED_RECORD_LIMIT } from "@/features/profile/schemas/pinned-record-schema";
import { PROFILE_TIER_KEYS } from "@/features/profile/schemas/profile-stats-schema";
import {
    PROFILE_ACTIVITY_BATCH_SIZE,
    PROFILE_RECORDS_PAGE_SIZE,
} from "@/features/profile/schemas/public-profile-schema";
import { cn } from "@/lib/cn";
import useMediaQuery from "@/lib/hooks/use-media-query";
import useWideLayout from "@/lib/hooks/use-wide-layout";

import {
    PROFILE_TIER_COLORS,
    profileLevelDifficultyOptions,
    profileTierLabel,
} from "./profile-levels";
import { ProfilePatternSkillSkeleton } from "./profile-pattern-skill";
import {
    ProfilePlayListHead,
    ProfilePlayListSkeleton,
} from "./profile-play-row";
import { ProfileProgressSkeleton } from "./profile-progress";

const noop = () => {};

/** 정렬 메뉴 트리거(SortMenu 고스트)와 같은 모양의 정적 자리입니다. 글자는 기본 정렬입니다. */
function SortTriggerSkeleton({ label, size }: { label: string; size?: "sm" }) {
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

/**
 * 프로필 머리와 구역 탭 스켈레톤입니다. 레이아웃이 머리를 불러오는 동안 보이며 실제 머리와 같은 클래스와 격자를 씁니다.
 * 아바타, 이름, 명판 줄, 메타 줄, 모드 세그먼트(실제 부품), 수치 자리, 탭 줄(실제 글자)로 이룹니다.
 */
/** 구역 탭 스켈레톤입니다. 머리 안(672 이상)과 카드 밖(672 미만)이 같은 틀을 씁니다. */
function TabsSkeleton() {
    const t = useTranslations();
    return (
        <nav
            className="nl-tabs nl-tabs--primary nl-tabs--fit"
            aria-hidden="true"
        >
            {(
                [
                    "overview",
                    "records",
                    "stats",
                    "achievements",
                    "activity",
                ] as const
            ).map((key, index) => (
                <span
                    key={key}
                    className="nl-tabs__item nl-control"
                    aria-current={index ? undefined : "page"}
                >
                    {t(`profile.tabs.${key}`)}
                </span>
            ))}
        </nav>
    );
}

/** 핵심 수치 띠 스켈레톤입니다. 머리 안(672 이상)과 폰 개요 탭 면이 같은 틀을 씁니다. */
function HeadlineSkeleton() {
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

export function ProfileHeaderSkeleton() {
    const t = useTranslations();
    return (
        <>
            <LoadingStatus label={t("profile.loading")} />
            <div
                className="nl-page-heading nl-profile-phone-head"
                aria-hidden="true"
                inert
            >
                <p className="nl-page-title">{t("settings.profileTitle")}</p>
                <SegmentedControl
                    label={t("profile.modeAria")}
                    value="basic"
                    onValueChange={noop}
                    options={[
                        { value: "basic", label: "Basic" },
                        { value: "recital", label: "Recital" },
                    ]}
                />
            </div>
            <section className="nl-profile-identity" aria-hidden="true" inert>
                <div className="nl-profile-identity__row">
                    <span className="nl-avatar nl-profile-identity__avatar nl-skeleton" />
                    <div className="nl-profile-identity__name-stack">
                        <div className="nl-profile-identity__name nl-inline">
                            <SkeletonText className="nl-page-title" width="m" />
                        </div>
                        <p className="nl-profile-identity__line nl-body-secondary nl-muted">
                            <SkeletonText
                                className="nl-body-secondary"
                                width="m"
                            />
                        </p>
                        {/* 명판 줄은 검정 명판 24 틀입니다(실제는 늘 명판이거나 검정 기록이 없다는 문구입니다) */}
                        <div className="nl-profile-identity__exams">
                            <span className="nl-exam-badge" data-tier="none">
                                <SkeletonText
                                    className="nl-metadata"
                                    sample={t("rankings.examNone")}
                                />
                            </span>
                        </div>
                    </div>
                    <HeadlineSkeleton />
                    <hr className="nl-profile-identity__rule" />
                    <div className="nl-profile-identity__nav">
                        <div className="nl-profile-identity__tabs">
                            <TabsSkeleton />
                        </div>
                        <div className="nl-profile-identity__mode">
                            <SegmentedControl
                                label={t("profile.modeAria")}
                                value="basic"
                                onValueChange={noop}
                                options={[
                                    { value: "basic", label: "Basic" },
                                    { value: "recital", label: "Recital" },
                                ]}
                            />
                        </div>
                    </div>
                </div>
            </section>
            <div className="nl-profile-tabs-out" aria-hidden="true">
                <TabsSkeleton />
            </div>
        </>
    );
}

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

/**
 * 레벨별 달성 스켈레톤입니다. 제목, (통계 탭) 난이도 세그먼트, 레벨 이름(1부터 8 묶음, 9 이상, REAL)과 빈 트랙, 값 자리,
 * 전체 레벨 보기, 범례(실제 글자)로 이룹니다.
 */
function ProfileLevelsSkeleton({ variant }: { variant: "summary" | "full" }) {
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

export function ProfileStatsTabSkeleton() {
    const t = useTranslations();
    const judgementKeys = Object.keys(
        judgementLabels
    ) as (keyof typeof judgementLabels)[];
    return (
        <div className="nl-profile-stats" aria-busy="true">
            <LoadingStatus label={t("profile.loading")} />
            <ProfilePatternSkillSkeleton />
            <section
                className="nl-profile-section nl-profile-judgement"
                aria-hidden="true"
            >
                <div className="nl-profile-judgement-header">
                    <h2 className="nl-section-title">
                        {t("profile.judgementSummary")}
                    </h2>
                    <SkeletonText className="nl-metadata" width="m" />
                </div>
                <StackedBar rows={[{ key: "judgement", segments: [] }]} />
                <dl className="nl-profile-judgements">
                    {judgementKeys.map((key) => (
                        <div key={key}>
                            <dt>
                                <JudgementMarker judgement={key} />
                            </dt>
                            <dd className="nl-metric-value">
                                <SkeletonText
                                    className="nl-metric-value"
                                    sample="000,000"
                                />
                            </dd>
                            <dd className="nl-control nl-muted">
                                <SkeletonText
                                    className="nl-control"
                                    sample="00.0%"
                                />
                            </dd>
                        </div>
                    ))}
                </dl>
                <dl className="nl-profile-play-count">
                    <dt className="nl-control nl-muted">
                        {t("profile.totalNotes")}
                    </dt>
                    <dd className="nl-metric-value">
                        <SkeletonText
                            className="nl-metric-value"
                            sample="000,000"
                        />
                    </dd>
                </dl>
            </section>
            <section
                className="nl-profile-section nl-profile-ranks"
                aria-hidden="true"
            >
                <h2 className="nl-section-title">
                    {t("profile.rankDistribution")}
                </h2>
                <dl className="nl-profile-distribution nl-stack nl-stack--8">
                    {[0, 1, 2, 3, 4].map((index) => (
                        <div key={index}>
                            <dt className="nl-full-combo-slot">
                                {index === 0 ? (
                                    <span className="nl-full-combo nl-tag-label">
                                        {t("profile.fullComboShort")}
                                    </span>
                                ) : (
                                    <span className="nl-score-grade nl-skeleton" />
                                )}
                            </dt>
                            <dd className="nl-bar-list__track nl-profile-distribution__track" />
                            <dd className="nl-metric-value">
                                <SkeletonText
                                    className="nl-metric-value"
                                    sample="000"
                                />
                            </dd>
                        </div>
                    ))}
                </dl>
                <span className="nl-profile-disclosure nl-text-button nl-control">
                    {t("profile.showAllRanks")}
                    <ChevronDown aria-hidden />
                </span>
                <dl className="nl-profile-play-count">
                    <dt className="nl-control nl-muted">
                        {t("profile.playCountLabel")}
                    </dt>
                    <dd className="nl-metric-value">
                        <SkeletonText
                            className="nl-metric-value"
                            sample="0,000"
                        />
                    </dd>
                </dl>
            </section>
            <ProfileLevelsSkeleton variant="full" />
        </div>
    );
}

const CALENDAR_WEEKS = 53;

export function ProfileActivityTabSkeleton() {
    const t = useTranslations();
    const locale = useLocale();
    const weekday = new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        weekday: "narrow",
    });
    const summary = [
        "profile.activity.year",
        "profile.activity.month",
        "profile.activity.longestStreak",
        "profile.activity.currentStreak",
    ] as const;
    return (
        <div className="nl-stack" aria-busy="true">
            <LoadingStatus label={t("profile.loading")} />
            <section
                className="nl-profile-section nl-profile-calendar"
                aria-hidden="true"
            >
                <div className="nl-profile-calendar__head">
                    <h2 className="nl-section-title">
                        {t("profile.tabs.activity")}
                    </h2>
                    <ul className="nl-profile-legend nl-caption">
                        <li>{t("profile.activity.less")}</li>
                        {[0, 1, 2, 3, 4].map((level) => (
                            <li key={level}>
                                <i
                                    className="nl-profile-calendar__cell"
                                    data-level={level}
                                />
                            </li>
                        ))}
                        <li>{t("profile.activity.more")}</li>
                    </ul>
                </div>
                <div className="nl-profile-calendar__body">
                    <div className="nl-profile-calendar__plot">
                        <ol className="nl-profile-calendar__weekdays nl-caption">
                            {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                                <li key={day}>
                                    {day % 2 === 1
                                        ? weekday.format(
                                              new Date(
                                                  Date.UTC(
                                                      2024,
                                                      0,
                                                      day === 0 ? 7 : day
                                                  )
                                              )
                                          )
                                        : null}
                                </li>
                            ))}
                        </ol>
                        <div className="nl-profile-calendar__scroller">
                            <div className="nl-profile-calendar__months nl-caption" />
                            <div className="nl-profile-calendar__grid">
                                {Array.from(
                                    { length: CALENDAR_WEEKS * 7 },
                                    (_, index) => (
                                        <span
                                            key={index}
                                            className="nl-profile-calendar__cell nl-skeleton"
                                        />
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="nl-profile-calendar__foot">
                        <dl className="nl-profile-calendar__values">
                            {summary.map((key) => (
                                <div key={key}>
                                    <dt className="nl-caption">{t(key)}:</dt>
                                    <dd className="nl-entity-title nl-entity-title--numeric">
                                        <SkeletonText
                                            className="nl-entity-title"
                                            sample="000"
                                        />
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </section>
            <section
                className="nl-profile-section nl-profile-plays"
                data-kind="recent"
                aria-hidden="true"
            >
                <div className="nl-profile-section__header">
                    <div className="nl-heading-row">
                        <h2 className="nl-section-title">
                            {t("profile.recentPlays")}
                        </h2>
                    </div>
                </div>
                <div className="nl-profile-plays__content">
                    <ProfilePlayListHead kind="recent" metric="grade" />
                    <ProfilePlayListSkeleton
                        count={PROFILE_ACTIVITY_BATCH_SIZE}
                    />
                </div>
                <div className="nl-profile-list-actions">
                    <span
                        className={cn(
                            foundationButtonClass({
                                variant: "secondary",
                            }),
                            "nl-button--more"
                        )}
                    >
                        {t("profile.more")}
                    </span>
                </div>
            </section>
        </div>
    );
}

/**
 * 업적 탭 스켈레톤입니다. 실제 업적 페이지(프로필 탭 안)와 같은 순서로 구역 제목(얻은 수), 분류 칩, 결과 줄(정렬, 보기 전환),
 * 목록 줄(육각 44 x 48, 이름 entity-title, 조건 body-secondary, 펼치기)을 둡니다.
 */
export function ProfileAchievementsTabSkeleton() {
    const t = useTranslations();
    const wide = useWideLayout();
    const phone = useMediaQuery("(max-width: 671px)");
    return (
        <div className="nl-achievements-page" aria-busy="true">
            <LoadingStatus label={t("profile.loading")} />
            <div className="nl-achievements-page__head" aria-hidden="true">
                <h2 className="nl-section-title">
                    <SkeletonText
                        className="nl-section-title"
                        sample={t("achievement.count", {
                            earned: "00",
                            total: "00",
                        })}
                    />
                </h2>
                <div className="nl-chips nl-chips--row nl-chips--wrapped">
                    {(["all", ...ACHIEVEMENT_CATEGORIES] as const).map(
                        (item, index) => (
                            <span
                                key={item}
                                className="nl-chip nl-control"
                                aria-pressed={index === 0}
                            >
                                {index === 0 ? (
                                    <Check
                                        className="nl-icon-small"
                                        aria-hidden
                                    />
                                ) : null}
                                <span>{t(`achievement.category.${item}`)}</span>
                                <SkeletonText
                                    className="nl-chip__count nl-metadata"
                                    sample="00/00"
                                />
                            </span>
                        )
                    )}
                </div>
            </div>
            <div className="nl-achievements-page__results" aria-hidden="true">
                <SortTriggerSkeleton
                    label={t("achievement.sort.category")}
                    size={wide ? undefined : "sm"}
                />
                <SegmentedControl
                    label={t("discovery.view")}
                    value="small"
                    onValueChange={noop}
                    className="nl-achievements-view"
                    iconOnly
                    size={wide ? undefined : "sm"}
                    options={
                        phone
                            ? [
                                  {
                                      value: "small" as const,
                                      label: t("discovery.list"),
                                      icon: <List aria-hidden />,
                                  },
                                  {
                                      value: "dense" as const,
                                      label: t("discovery.denseGrid"),
                                      icon: <Grid3x3 aria-hidden />,
                                  },
                              ]
                            : [
                                  {
                                      value: "list" as const,
                                      label: t("discovery.list"),
                                      icon: <List aria-hidden />,
                                  },
                                  {
                                      value: "small" as const,
                                      label: t("discovery.grid"),
                                      icon: <LayoutGrid aria-hidden />,
                                  },
                                  {
                                      value: "dense" as const,
                                      label: t("discovery.denseGrid"),
                                      icon: <Grid3x3 aria-hidden />,
                                  },
                              ]
                    }
                />
            </div>
            <ul className="nl-achievement-grid" aria-hidden="true">
                {Array.from(
                    { length: ACHIEVEMENT_DEFINITIONS.length },
                    (_, index) => (
                        <li key={index}>
                            <div className="nl-achievement-cell nl-achievement-cell--fold">
                                <div className="nl-achievement-cell__main">
                                    <span
                                        className="nl-achievement-hex"
                                        data-size="row"
                                        data-locked=""
                                        aria-hidden
                                    />
                                    <span className="nl-achievement-cell__text">
                                        <SkeletonText
                                            className="nl-entity-title"
                                            width="m"
                                        />
                                        <SkeletonText
                                            className="nl-control"
                                            width="l"
                                        />
                                        <span className="nl-bar-list__track" />
                                    </span>
                                    <ChevronRight
                                        className="nl-icon-small nl-disclosure__chevron"
                                        aria-hidden
                                    />
                                </div>
                            </div>
                        </li>
                    )
                )}
            </ul>
        </div>
    );
}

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
