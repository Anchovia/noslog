"use client";

import { ChevronRight, Grid3x3, LayoutGrid, List, Play } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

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
import AchievementInfoBadge, {
    formatAchievementDate,
} from "@/features/achievements/components/achievement-info-badge";
import { useAchievementText } from "@/features/achievements/components/use-achievement-text";
import { readTokenPixels } from "@/lib/design-tokens";
import useDisclosurePresence from "@/lib/hooks/use-disclosure-presence";
import useMediaQuery from "@/lib/hooks/use-media-query";
import useWideLayout from "@/lib/hooks/use-wide-layout";
import type { MessageKey } from "@/lib/i18n/message-types";

type CategoryFilter = "all" | AchievementCategory;

/** 개요 업적 배지가 넘기는 주소 해시(`#achievement-<key>`)입니다. 그 업적 줄을 열어 보입니다. */
const ACHIEVEMENT_ANCHOR = "achievement-";

function subscribeHash(onChange: () => void) {
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
}
const readHash = () => decodeURIComponent(window.location.hash.slice(1));
const readServerHash = () => "";

/** 진행 막대는 쫓는 다음 등급의 색을 쓰고, 그래프 움직임(나타날 때 드러남, 값이 바뀌면 옮겨 감)을 따릅니다. */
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
    // 진행은 본인에게만 보입니다. 남에게는 기록 값이 드러나지 않게 합니다.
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

/** 상세는 단계 사다리와 달성 인원(명단이 없습니다)을 보여 줍니다. 목록 줄과 폰 작은 격자 칸이 같이 씁니다. */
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
    // 업적이 많아 닫힌 사다리는 그리지 않습니다. 닫는 움직임이 끝날 때까지는 남깁니다.
    const presence = useDisclosurePresence(open);
    if (!presence.mounted) return null;
    const achievedAt = (step: number) =>
        records.earned.find((item) => item.key === key && item.tier === step)
            ?.achievedAt;
    const number = (value: number) => value.toLocaleString(locale);
    const steps = achievementSteps(definition);
    return (
        <ol
            id={id}
            className="nl-achievement-ladder nl-disclosure-panel"
            {...presence.panelProps}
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
    startOpen,
}: {
    definition: AchievementDefinition;
    records: AchievementRecords;
    metrics: AchievementMetrics | null;
    recipients: Record<string, number>;
    startOpen: boolean;
}) {
    const text = useAchievementText();
    const [open, setOpen] = useState(startOpen);
    // 폰 폭 판정이 첫 그리기 뒤에 확정돼 칸이 먼저 만들어진 경우에도 해시로 온 줄은 엽니다.
    const [seenStart, setSeenStart] = useState(startOpen);
    if (startOpen !== seenStart) {
        setSeenStart(startOpen);
        if (startOpen) setOpen(true);
    }
    const detailId = useId();
    const key = definition.key;
    const { tier, progress, line } = useAchievementLine(
        definition,
        records,
        metrics
    );
    return (
        <li
            id={`${ACHIEVEMENT_ANCHOR}${key}`}
            className="nl-achievement-row"
            data-earned={tier > 0}
        >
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
                        {/* 한 열 목록 줄은 이름 16/700 에 설명 14 를 씁니다(다른 한 열 목록과 같게 합니다) */}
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

/** 폰(672 미만) 작은 격자 칸은 오른쪽에 꺾쇠가 있고, 누르면 아래쪽 꺾쇠로 열려 목록 줄과 같은 단계 사다리가 아래로 나옵니다. */
function AchievementFoldCell({
    definition,
    records,
    metrics,
    recipients,
    startOpen,
}: {
    definition: AchievementDefinition;
    records: AchievementRecords;
    metrics: AchievementMetrics | null;
    recipients: Record<string, number>;
    startOpen: boolean;
}) {
    const text = useAchievementText();
    const [open, setOpen] = useState(startOpen);
    // 폰 폭 판정이 첫 그리기 뒤에 확정돼 칸이 먼저 만들어진 경우에도 해시로 온 줄은 엽니다.
    const [seenStart, setSeenStart] = useState(startOpen);
    if (startOpen !== seenStart) {
        setSeenStart(startOpen);
        if (startOpen) setOpen(true);
    }
    const detailId = useId();
    const key = definition.key;
    const { tier, progress, line } = useAchievementLine(
        definition,
        records,
        metrics
    );
    return (
        <div
            id={`${ACHIEVEMENT_ANCHOR}${key}`}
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
 * 본인에게는 진행 막대를 보여 주고, 남에게는 얻은 단계, 날짜, 조건만 보여 줍니다. 머리 진열은 설정의 프로필 탭에서 고릅니다.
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
    // 폰에서는 목록 칸이 없습니다(작은 격자 칸이 같은 줄 모양으로 열립니다)
    const view = phone && chosenView === "list" ? "small" : chosenView;
    const hash = useSyncExternalStore(subscribeHash, readHash, readServerHash);
    const highest = highestAchievementTiers(records.earned);
    const definitions = visibleAchievementDefinitions(scoresHidden);
    const anchorKey = hash.startsWith(ACHIEVEMENT_ANCHOR)
        ? definitions.find(
              (definition) =>
                  definition.key === hash.slice(ACHIEVEMENT_ANCHOR.length)
          )?.key
        : undefined;
    // 해시로 온 업적은 분류 전체를 목록 보기로 열어 보입니다(해시가 바뀔 때마다 한 번)
    const [seenAnchor, setSeenAnchor] = useState<string>();
    if (anchorKey !== seenAnchor) {
        setSeenAnchor(anchorKey);
        if (anchorKey) {
            setCategory("all");
            setView("list");
        }
    }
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
    const target = hash.startsWith(ACHIEVEMENT_ANCHOR)
        ? hash.slice(ACHIEVEMENT_ANCHOR.length)
        : null;
    const targetKey = shown.some((definition) => definition.key === target)
        ? target
        : null;
    useEffect(() => {
        if (!targetKey) return;
        const frame = requestAnimationFrame(() => {
            const element = document.getElementById(
                `${ACHIEVEMENT_ANCHOR}${targetKey}`
            );
            if (!element) return;
            // 폰 폭에서 전역 scroll-padding-top이 비어 있어 헤더 높이를 직접 뺍니다.
            window.scrollTo({
                top:
                    element.getBoundingClientRect().top +
                    window.scrollY -
                    readTokenPixels(element, "--nl-header-height"),
                behavior: "instant",
            });
        });
        return () => cancelAnimationFrame(frame);
    }, [targetKey]);
    // 다음 단계에 가까운 순 정렬은 진행 값이 있는 본인에게만 씁니다.
    const sorts = ACHIEVEMENT_SORTS.filter(
        (item) => item !== "closest" || metrics
    );
    // 칩 수는 얻은 단계 수를 가진 단계 수로 나타냅니다(업적마다 단계 수가 다릅니다)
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
                {/* 프로필 업적 탭 안에서는 머리와 탭을 프로필 레이아웃이 그리므로 다른 탭처럼 구역 제목을 둡니다. */}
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
                                    startOpen={definition.key === targetKey}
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
                // 촘촘한 격자는 osu! 메달 벽처럼 육각만 보이고, 누르거나 올리면 정보 카드가 뜹니다.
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
                            startOpen={definition.key === targetKey}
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
