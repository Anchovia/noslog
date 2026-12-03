"use client";

import { ChevronRight, Grid3x3, LayoutGrid, List, Play } from "lucide-react";
import { useId, useState } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import FilterChips from "@/components/ui/filter-chips";
import { SegmentedControl } from "@/components/ui/segmented-control";
import SortMenu from "@/components/ui/sort-menu";
import {
    ACHIEVEMENT_CATEGORIES,
    type AchievementCategory,
    type AchievementDefinition,
    type AchievementMetrics,
    achievementProgress,
    type AchievementRecords,
    achievementSteps,
    achievementStepTotal,
    highestAchievementTiers,
    recipientKey,
    summarizeAchievements,
    visibleAchievementDefinitions,
} from "@/features/achievements/achievement-definitions";
import {
    ACHIEVEMENT_SORTS,
    type AchievementSort,
    sortAchievementDefinitions,
} from "@/features/achievements/achievement-sort";
import AchievementHex from "@/features/achievements/components/achievement-hex";
import AchievementInfoBadge from "@/features/achievements/components/achievement-info-badge";
import { formatAchievementDate } from "@/features/achievements/components/profile-achievements";
import { useAchievementText } from "@/features/achievements/components/use-achievement-text";
import useMediaQuery from "@/lib/hooks/use-media-query";
import useWideLayout from "@/lib/hooks/use-wide-layout";
import type { MessageKey } from "@/lib/i18n/message-types";

type CategoryFilter = "all" | AchievementCategory;

/** 진행 막대 — 쫓는 다음 등급의 색(2026-09-25) · ⑯ 그래프 움직임(나타날 때 드러남 · 값이 바뀌면 옮겨 감) */
function ProgressBar({ ratio, tier }: { ratio: number; tier: number }) {
    return (
        <span className="nl-bar-list__track" aria-hidden>
            <span
                className="nl-bar-list__fill nl-achievement-progress nl-chart-reveal nl-chart-bar"
                data-tier={tier}
                style={{ width: `${Math.round(ratio * 100)}%` }}
            />
        </span>
    );
}

function useAchievementLine(
    definition: AchievementDefinition,
    records: AchievementRecords,
    metrics: AchievementMetrics | null
) {
    const t = useTranslations();
    const locale = useLocale();
    const text = useAchievementText();
    const key = definition.key;
    const tier = highestAchievementTiers(records.earned).get(key) ?? 0;
    // 진행은 본인에게만 — 남에게는 기록 값이 드러나지 않게
    const progress = metrics
        ? achievementProgress(definition, metrics[definition.metric], tier)
        : null;
    const showNumbers =
        definition.unit !== "exam" && definition.unit !== "lamp";
    const number = (value: number) => value.toLocaleString(locale);
    const steps = achievementSteps(definition);
    const shownTier = progress?.nextTier ?? (tier || steps[0]?.tier || 1);
    const earnedDate = tier
        ? records.earned.find((item) => item.key === key && item.tier === tier)
              ?.achievedAt
        : undefined;
    const line =
        progress?.nextTier && progress.target !== null
            ? showNumbers
                ? `${text.condition(key, shownTier)} · ${t(
                      "achievement.progress",
                      {
                          current: number(progress.current),
                          target: number(progress.target),
                      }
                  )}`
                : text.condition(key, shownTier)
            : earnedDate
              ? `${text.condition(key, tier)} · ${t("achievement.achievedOn", {
                    date: formatAchievementDate(earnedDate, locale),
                })}`
              : text.condition(key, shownTier);
    return { tier, progress, showNumbers, shownTier, line };
}

/** 상세(D1) — 단계 사다리 · 달성 인원(명단 없음). 목록 줄과 폰 작은 격자 칸이 같이 쓴다 */
function AchievementLadder({
    id,
    open,
    definition,
    records,
    metrics,
    recipients,
}: {
    id: string;
    open: boolean;
    definition: AchievementDefinition;
    records: AchievementRecords;
    metrics: AchievementMetrics | null;
    recipients: Record<string, number>;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const text = useAchievementText();
    const key = definition.key;
    const { showNumbers } = useAchievementLine(definition, records, metrics);
    const achievedAt = (step: number) =>
        records.earned.find((item) => item.key === key && item.tier === step)
            ?.achievedAt;
    const number = (value: number) => value.toLocaleString(locale);
    const steps = achievementSteps(definition);
    return (
        <ol
            id={id}
            className="nl-achievement-ladder nl-disclosure-panel"
            hidden={!open}
        >
            {steps.map(({ tier: step }) => {
                const date = achievedAt(step);
                const stepProgress =
                    metrics && !date
                        ? achievementProgress(
                              definition,
                              metrics[definition.metric],
                              step - 1
                          )
                        : null;
                return (
                    <li
                        key={step}
                        className="nl-achievement-ladder__step nl-inline"
                    >
                        <AchievementHex
                            achievementKey={key}
                            tier={step}
                            locked={!date}
                            size="inline"
                        />
                        <div>
                            <span className="nl-control">
                                {text.roman(step)} · {text.condition(key, step)}
                            </span>
                            <span className="nl-metadata nl-muted nl-achievement-row__number">
                                {[
                                    date
                                        ? t("achievement.achievedOn", {
                                              date: formatAchievementDate(
                                                  date,
                                                  locale
                                              ),
                                          })
                                        : stepProgress?.target != null &&
                                            showNumbers
                                          ? t("achievement.progress", {
                                                current: number(
                                                    stepProgress.current
                                                ),
                                                target: number(
                                                    stepProgress.target
                                                ),
                                            })
                                          : null,
                                    t("achievement.recipients", {
                                        count: number(
                                            recipients[
                                                recipientKey(key, step)
                                            ] ?? 0
                                        ),
                                    }),
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

function AchievementRow({
    definition,
    records,
    metrics,
    recipients,
}: {
    definition: AchievementDefinition;
    records: AchievementRecords;
    metrics: AchievementMetrics | null;
    recipients: Record<string, number>;
}) {
    const text = useAchievementText();
    const [open, setOpen] = useState(false);
    const detailId = useId();
    const key = definition.key;
    const { tier, progress, line } = useAchievementLine(
        definition,
        records,
        metrics
    );
    return (
        <li className="nl-achievement-row" data-earned={tier > 0}>
            <button
                type="button"
                className="nl-achievement-row__main nl-disclosure-row nl-focus-inset"
                aria-expanded={open}
                aria-controls={detailId}
                onClick={() => setOpen((value) => !value)}
            >
                <AchievementHex
                    achievementKey={key}
                    tier={tier}
                    label={text.aria(key, tier)}
                />
                <span className="nl-achievement-row__text">
                    <span className="nl-achievement-row__title">
                        {/* 한 열 목록 줄 = 이름 16/700 + 설명 14(다른 한 열 목록과 같게, 2026-10-01 D3) */}
                        <span className="nl-entity-title nl-achievement-row__name">
                            {text.titled(key, tier)}
                        </span>
                    </span>
                    <span className="nl-control nl-muted nl-achievement-row__number">
                        {line}
                    </span>
                    {progress?.nextTier ? (
                        <ProgressBar
                            ratio={progress.ratio}
                            tier={progress.nextTier}
                        />
                    ) : null}
                </span>
                <Play
                    className="nl-icon-small nl-disclosure__chevron"
                    aria-hidden
                />
            </button>
            <AchievementLadder
                id={detailId}
                open={open}
                definition={definition}
                records={records}
                metrics={metrics}
                recipients={recipients}
            />
        </li>
    );
}

function AchievementCell({
    definition,
    records,
    metrics,
    recipients,
}: {
    definition: AchievementDefinition;
    records: AchievementRecords;
    metrics: AchievementMetrics | null;
    recipients: Record<string, number>;
}) {
    const text = useAchievementText();
    const key = definition.key;
    const { tier, progress, line } = useAchievementLine(
        definition,
        records,
        metrics
    );
    const achievedAt = tier
        ? records.earned.find((item) => item.key === key && item.tier === tier)
              ?.achievedAt
        : undefined;
    return (
        <AchievementInfoBadge
            achievementKey={key}
            tier={tier}
            achievedAt={achievedAt}
            recipients={tier ? recipients[recipientKey(key, tier)] : undefined}
            size="row"
            cell={
                <span className="nl-achievement-cell" data-earned={tier > 0}>
                    <AchievementHex achievementKey={key} tier={tier} />
                    <span className="nl-achievement-cell__text">
                        <span className="nl-entity-title nl-achievement-cell__name">
                            {text.titled(key, tier)}
                        </span>
                        <span className="nl-control">{line}</span>
                        {progress?.nextTier ? (
                            <ProgressBar
                                ratio={progress.ratio}
                                tier={progress.nextTier}
                            />
                        ) : null}
                    </span>
                </span>
            }
        />
    );
}

/** 폰(672 미만) 작은 격자 칸 — 칸 오른쪽 ›, 누르면 ⌄ 로 열려 목록 줄과 같은 단계 사다리가 아래로 나온다 */
function AchievementFoldCell({
    definition,
    records,
    metrics,
    recipients,
}: {
    definition: AchievementDefinition;
    records: AchievementRecords;
    metrics: AchievementMetrics | null;
    recipients: Record<string, number>;
}) {
    const text = useAchievementText();
    const [open, setOpen] = useState(false);
    const detailId = useId();
    const key = definition.key;
    const { tier, progress, line } = useAchievementLine(
        definition,
        records,
        metrics
    );
    return (
        <div
            className="nl-achievement-cell nl-achievement-cell--fold"
            data-earned={tier > 0}
        >
            <button
                type="button"
                className="nl-achievement-cell__main nl-focus-inset"
                aria-expanded={open}
                aria-controls={detailId}
                onClick={() => setOpen((value) => !value)}
            >
                <AchievementHex
                    achievementKey={key}
                    tier={tier}
                    label={text.aria(key, tier)}
                />
                <span className="nl-achievement-cell__text">
                    <span className="nl-entity-title nl-achievement-cell__name">
                        {text.titled(key, tier)}
                    </span>
                    <span className="nl-control">{line}</span>
                    {progress?.nextTier ? (
                        <ProgressBar
                            ratio={progress.ratio}
                            tier={progress.nextTier}
                        />
                    ) : null}
                </span>
                <ChevronRight
                    className="nl-icon-small nl-disclosure__chevron"
                    aria-hidden
                />
            </button>
            <AchievementLadder
                id={detailId}
                open={open}
                definition={definition}
                records={records}
                metrics={metrics}
                recipients={recipients}
            />
        </div>
    );
}

/**
 * 본인: 진행 막대. 남: 얻은 단계 · 날짜 · 조건만. 머리 진열은 설정 「프로필」 탭에서 고른다(2026-09-25 D1).
 */
export default function AchievementsPage({
    records,
    metrics,
    recipients,
    scoresHidden,
}: {
    records: AchievementRecords;
    metrics: AchievementMetrics | null;
    recipients: Record<string, number>;
    scoresHidden: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const wide = useWideLayout();
    const phone = useMediaQuery("(max-width: 671px)");
    const [category, setCategory] = useState<CategoryFilter>("all");
    const [sort, setSort] = useState<AchievementSort>("category");
    const [chosenView, setView] = useState<"list" | "small" | "dense">("small");
    // 폰에서는 목록 칸이 없다(작은 격자 칸이 같은 줄 모양으로 열린다)
    const view = phone && chosenView === "list" ? "small" : chosenView;
    const highest = highestAchievementTiers(records.earned);
    const definitions = visibleAchievementDefinitions(scoresHidden);
    const summary = summarizeAchievements(records, scoresHidden);
    const categories = ACHIEVEMENT_CATEGORIES.filter((item) =>
        definitions.some((definition) => definition.category === item)
    );
    const shown = sortAchievementDefinitions(
        definitions.filter(
            (definition) =>
                category === "all" || definition.category === category
        ),
        sort,
        records,
        metrics
    );
    // 「다음 단계에 가까운 순」 은 진행 값이 있는 본인에게만
    const sorts = ACHIEVEMENT_SORTS.filter(
        (item) => item !== "closest" || metrics
    );
    // 칩 수 = 얻은 단계 수 / 가진 단계 수(업적마다 단계 수가 다르다)
    const inCategory = (item: CategoryFilter) =>
        definitions.filter(
            (definition) => item === "all" || definition.category === item
        );
    const earnedIn = (item: CategoryFilter) => {
        const keys = new Set(
            inCategory(item).map((definition) => definition.key)
        );
        return summary.earnedRecords.filter((record) => keys.has(record.key))
            .length;
    };
    const totalIn = (item: CategoryFilter) =>
        achievementStepTotal(inCategory(item));

    return (
        <div className="nl-achievements-page">
            <div className="nl-achievements-page__head">
                {/* 프로필 「업적」 탭 안 — 머리 · 탭은 프로필 레이아웃이 그려 다른 탭처럼 구역 제목 */}
                <h2 className="nl-section-title">
                    {t("achievement.count", {
                        earned: summary.earned.toLocaleString(locale),
                        total: summary.total.toLocaleString(locale),
                    })}
                </h2>
                <FilterChips
                    row
                    className="nl-chips--wrapped"
                    multiple={false}
                    label={t("achievement.categoryLabel")}
                    value={[category]}
                    onValueChange={(values) => setCategory(values[0] ?? "all")}
                    options={(["all", ...categories] as CategoryFilter[]).map(
                        (item) => ({
                            value: item,
                            label: t(
                                `achievement.category.${item}` as MessageKey
                            ),
                            count: `${earnedIn(item)}/${totalIn(item)}`,
                        })
                    )}
                />
                {scoresHidden ? (
                    <p className="nl-metadata nl-muted">
                        {t("achievement.scoresHidden")}
                    </p>
                ) : null}
            </div>
            <div className="nl-achievements-page__results">
                <SortMenu
                    size={wide ? undefined : "sm"}
                    label={t("discovery.sortLabel")}
                    value={sort}
                    options={sorts.map((value) => ({
                        value,
                        label: t(`achievement.sort.${value}` as MessageKey),
                    }))}
                    onValueChange={setSort}
                />
                <SegmentedControl
                    label={t("discovery.view")}
                    value={view}
                    onValueChange={setView}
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
            {view === "small" ? (
                <ul className="nl-achievement-grid">
                    {shown.map((definition) => (
                        <li key={definition.key}>
                            {phone ? (
                                <AchievementFoldCell
                                    definition={definition}
                                    records={records}
                                    metrics={metrics}
                                    recipients={recipients}
                                />
                            ) : (
                                <AchievementCell
                                    definition={definition}
                                    records={records}
                                    metrics={metrics}
                                    recipients={recipients}
                                />
                            )}
                        </li>
                    ))}
                </ul>
            ) : view === "dense" ? (
                // 촘촘한 격자(2026-09-25 D1) — osu! 메달 벽처럼 육각만, 누르거나 올리면 정보 카드
                <ul className="nl-achievement-dense">
                    {shown.map((definition) => {
                        const tier = highest.get(definition.key) ?? 0;
                        return (
                            <li key={definition.key}>
                                <AchievementInfoBadge
                                    achievementKey={definition.key}
                                    tier={tier}
                                    achievedAt={
                                        records.earned.find(
                                            (item) =>
                                                item.key === definition.key &&
                                                item.tier === tier
                                        )?.achievedAt
                                    }
                                    recipients={
                                        tier
                                            ? recipients[
                                                  recipientKey(
                                                      definition.key,
                                                      tier
                                                  )
                                              ]
                                            : undefined
                                    }
                                    size="row"
                                />
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <ul className="nl-achievement-list">
                    {shown.map((definition) => (
                        <AchievementRow
                            key={definition.key}
                            definition={definition}
                            records={records}
                            metrics={metrics}
                            recipients={recipients}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}
