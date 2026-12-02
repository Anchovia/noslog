"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import { Checkbox } from "@/components/ui/checkbox";
import FilterGroup from "@/components/ui/filter-group";
import type {
    TierBrowserBandSummary,
    TierBrowserQuery,
} from "@/features/tiers/schemas/tier-browser-schema";
import {
    formatTierValue,
    TIER_DIFFICULTIES,
    TIER_REAL_LEVELS,
    TIER_REGULAR_LEVELS,
} from "@/lib/tiers/tier-scope";

function CollapsibleGroup({
    label,
    aside,
    children,
}: {
    label: string;
    aside?: ReactNode;
    children: ReactNode;
}) {
    const t = useTranslations();
    const [collapsed, setCollapsed] = useState(false);
    return (
        <FilterGroup
            label={label}
            aside={
                <>
                    {aside}
                    <button
                        type="button"
                        className="nl-tier-group-toggle"
                        aria-expanded={!collapsed}
                        aria-label={`${label} ${t(collapsed ? "tiers.groupExpand" : "tiers.groupCollapse")}`}
                        onClick={() => setCollapsed((value) => !value)}
                    >
                        <ChevronDown
                            className="nl-filter-group__chevron"
                            data-open={!collapsed}
                            aria-hidden
                        />
                    </button>
                </>
            }
        >
            {collapsed ? null : children}
        </FilterGroup>
    );
}

function CheckRows<Value extends string>({
    label,
    options,
    value,
    onValueChange,
}: {
    label: string;
    options: { value: Value; label: string }[];
    value: readonly Value[];
    onValueChange: (value: Value[]) => void;
}) {
    return (
        <div className="nl-tier-check-rows" role="group" aria-label={label}>
            {options.map((option) => (
                <Checkbox
                    key={option.value}
                    className="nl-tier-check-row nl-focus-inset"
                    checked={value.includes(option.value)}
                    onChange={() =>
                        onValueChange(
                            value.includes(option.value)
                                ? value.filter((item) => item !== option.value)
                                : [...value, option.value]
                        )
                    }
                    label={option.label}
                />
            ))}
        </div>
    );
}

export default function TierFilterFields({
    query,
    onChange,
    bands: allBands,
}: {
    query: TierBrowserQuery;
    onChange: (query: TierBrowserQuery) => void;
    bands: TierBrowserBandSummary[];
}) {
    const t = useTranslations();
    // 지금 조건에서 0곡인 구간은 목록에서 뺀다(2026-09-22) — 이미 고른 구간은 해제할 수 있게 남긴다.
    // 범위 선택도 보이는 구간 안에서 잇는다
    const bands = allBands.filter(
        (band) => band.totalCount > 0 || query.bands.includes(band.value)
    );
    const [range, setRange] = useState(false);
    const [rangeStart, setRangeStart] = useState<number | null>(null);
    function chooseBand(value: number) {
        if (!range) {
            onChange({
                ...query,
                bands: query.bands.includes(value)
                    ? query.bands.filter((current) => current !== value)
                    : [...query.bands, value],
            });
            return;
        }
        if (rangeStart === null) {
            setRangeStart(value);
            return;
        }
        const start = bands.findIndex((band) => band.value === rangeStart);
        const end = bands.findIndex((band) => band.value === value);
        onChange({
            ...query,
            bands: bands
                .slice(Math.min(start, end), Math.max(start, end) + 1)
                .map((band) => band.value),
        });
        setRange(false);
        setRangeStart(null);
    }
    const reset = (field: "difficulties" | "levels" | "bands") =>
        onChange({ ...query, [field]: [] });
    // 그룹 오른쪽: 선택이 있을 때만 「전체 선택」(= 조건 해제) — 값이 비면 제약 없음이 기본 상태
    const clearAction = (field: "difficulties" | "levels") =>
        query[field].length ? (
            <button type="button" onClick={() => reset(field)}>
                {t("tiers.selectAll")}
            </button>
        ) : null;
    return (
        <>
            <CollapsibleGroup
                label={t("tiers.bands")}
                aside={
                    <>
                        <button
                            type="button"
                            aria-pressed={range}
                            onClick={() => {
                                setRange(!range);
                                setRangeStart(null);
                            }}
                        >
                            {t(
                                rangeStart !== null
                                    ? "tiers.selectRangeEnd"
                                    : "tiers.selectRange"
                            )}
                        </button>
                        {query.bands.length ? (
                            <button
                                type="button"
                                onClick={() => {
                                    reset("bands");
                                    setRange(false);
                                    setRangeStart(null);
                                }}
                            >
                                {t("tiers.selectAll")}
                            </button>
                        ) : null}
                    </>
                }
            >
                <div
                    className="nl-tier-band-options"
                    role="group"
                    aria-label={t("tiers.bands")}
                >
                    {bands.map((band) => (
                        <Checkbox
                            key={band.id}
                            className="nl-tier-band-option nl-focus-inset"
                            checked={query.bands.includes(band.value)}
                            data-range-start={
                                rangeStart === band.value || undefined
                            }
                            onChange={() => chooseBand(band.value)}
                            label={
                                <>
                                    <span>{formatTierValue(band.value)}</span>
                                    <span className="nl-muted">
                                        {band.achievedCount === null
                                            ? t("tiers.songCount", {
                                                  count: band.totalCount,
                                              })
                                            : t("tiers.achieved", {
                                                  count: band.achievedCount,
                                                  total: band.totalCount,
                                              })}
                                    </span>
                                </>
                            }
                        />
                    ))}
                </div>
                {range ? (
                    <p className="nl-metadata nl-muted" role="status">
                        {t(
                            rangeStart === null
                                ? "tiers.selectRangeStart"
                                : "tiers.selectRangeEnd"
                        )}
                    </p>
                ) : null}
            </CollapsibleGroup>
            <CollapsibleGroup
                label={t("tiers.difficulty")}
                aside={clearAction("difficulties")}
            >
                <CheckRows
                    label={t("tiers.difficulty")}
                    options={TIER_DIFFICULTIES.map((value) => ({
                        value,
                        label: value,
                    }))}
                    value={query.difficulties}
                    onValueChange={(values) =>
                        onChange({
                            ...query,
                            difficulties: TIER_DIFFICULTIES.filter((value) =>
                                values.includes(value)
                            ),
                        })
                    }
                />
            </CollapsibleGroup>
            <CollapsibleGroup
                label={t("tiers.officialLevel")}
                aside={clearAction("levels")}
            >
                <p className="nl-metadata nl-muted">Normal / Hard / Expert</p>
                <CheckRows
                    label="Normal / Hard / Expert"
                    options={TIER_REGULAR_LEVELS.map((value) => ({
                        value,
                        label: value,
                    }))}
                    value={query.levels}
                    onValueChange={(values) =>
                        onChange({ ...query, levels: values })
                    }
                />
                <p className="nl-metadata nl-muted">Real</p>
                <CheckRows
                    label="Real"
                    options={TIER_REAL_LEVELS.map((value) => ({
                        value,
                        label: `Real ${value.slice(5)}`,
                    }))}
                    value={query.levels}
                    onValueChange={(values) =>
                        onChange({ ...query, levels: values })
                    }
                />
            </CollapsibleGroup>
        </>
    );
}
