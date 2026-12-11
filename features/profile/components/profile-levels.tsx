"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import IntentLink from "@/components/ui/intent-link";
import { SegmentedControl } from "@/components/ui/segmented-control";
import StackedBar from "@/components/ui/stacked-bar";
import {
    PROFILE_TIER_KEYS,
    type ProfileLevelRow,
    type ProfileTierKey,
} from "@/features/profile/schemas/profile-stats-schema";

type Difficulty = "all" | "normal" | "hard" | "expert" | "real";

const DIFFICULTIES = [
    ["normal", "N"],
    ["hard", "H"],
    ["expert", "EX"],
    ["real", "R"],
] as const;
/** 칸 색은 등급 색(랭크 분포와 같습니다)입니다. 안 함은 트랙 색을 쓰고 범례로 거른 칸은 같은 색에 투명도 0.5를 줍니다. */
const NONE = "var(--nl-track)";
export const PROFILE_TIER_COLORS: Record<ProfileTierKey, string> = {
    pianist: "var(--nl-score-goal-pianist)",
    fc: "var(--nl-achievement-full-combo)",
    S: "var(--nl-score-goal-s)",
    "A+": "var(--nl-score-grade-a-plus)",
    A: "var(--nl-score-grade-a)",
    B: "var(--nl-score-grade-b)",
};

const LOW_LEVEL_MAX = 8;

type Translate = ReturnType<typeof useTranslations>;

/** 범례와 화면 읽기 글의 칸 이름입니다. 스켈레톤(profileLoading)도 같은 글자를 씁니다. */
export function profileTierLabel(key: ProfileTierKey, t: Translate) {
    return key === "pianist"
        ? "Pianist"
        : key === "fc"
          ? t("profile.fullComboShort")
          : key === "B"
            ? t("profile.levels.rankLow")
            : key;
}

/** 통계 탭 난이도 세그먼트 칸입니다. 난이도 색 글자를 쓰고 고른 칸은 기본 글자색을 씁니다(세그먼트 공용 규칙) */
export function profileLevelDifficultyOptions(t: Translate) {
    return [
        { value: "all" as Difficulty, label: t("profile.all") },
        ...DIFFICULTIES.map(([value, short]) => ({
            value: value as Difficulty,
            label: (
                <span className={`nl-level--${value}`}>
                    <span className="nl-profile-levels__full">
                        {value.toUpperCase()}
                    </span>
                    <span className="nl-profile-levels__short" aria-hidden>
                        {short}
                    </span>
                </span>
            ),
        })),
    ];
}

type ProfileLevelGroup = ProfileLevelRow & {
    label: string;
    /** 여러 레벨을 묶은 줄(1 부터 8)이라 레벨 색이 하나로 정해지지 않습니다. */
    grouped: boolean;
};

/**
 * 전체는 NORMAL, HARD, EXPERT를 레벨마다 합치고(1 부터 8은 한 줄로, `expanded`면 레벨마다) REAL은 따로(REAL 3) 보여 줍니다.
 * 난이도를 고르면 그 난이도의 레벨만 보여 줍니다.
 */
export function profileLevelRows(
    levels: readonly ProfileLevelRow[],
    difficulty: Difficulty,
    expanded = false
) {
    const rows = new Map<string, ProfileLevelGroup>();
    for (const row of levels) {
        if (difficulty !== "all" && row.difficulty !== difficulty) continue;
        const real = row.difficulty === "real";
        // 전체는 낮은 레벨(1 부터 8)을 한 줄로 묶습니다. 레벨마다 한 줄이면 15줄이라 옆 구역보다 길어지기 때문입니다. 전체 레벨 보기로 펼칩니다.
        const low =
            difficulty === "all" &&
            !expanded &&
            !real &&
            row.level <= LOW_LEVEL_MAX;
        const key = low
            ? "low"
            : difficulty === "all" && !real
              ? `${row.level}`
              : `${row.difficulty}:${row.level}`;
        const label = low
            ? `1–${LOW_LEVEL_MAX}`
            : difficulty === "all" && real
              ? `REAL ${row.level}`
              : `${row.level}`;
        const current = rows.get(key);
        if (!current) {
            rows.set(key, {
                ...row,
                tiers: { ...row.tiers },
                label,
                grouped: low,
            });
            continue;
        }
        current.total += row.total;
        for (const tier of PROFILE_TIER_KEYS)
            current.tiers[tier] += row.tiers[tier];
    }
    return [...rows.values()].sort(byLevelOrder);
}

/** 묶음, 레벨 오름차순, REAL 순서로 정렬합니다(입력 순서와 무관합니다). */
const levelOrder = (row: ProfileLevelGroup) =>
    row.grouped ? 0 : row.difficulty === "real" ? 100 + row.level : row.level;
const byLevelOrder = (a: ProfileLevelGroup, b: ProfileLevelGroup) =>
    levelOrder(a) - levelOrder(b);

/** 레벨 글자 색은 난이도 사다리를 따릅니다(1 부터 5.9 Normal, 6 부터 9.9 Hard, 10 부터 12.5 Expert, REAL은 Real). 묶은 줄(1 부터 8)은 색이 하나로 정해지지 않아 막대 기본 subdued를 씁니다. */
const levelColor = (row: ProfileLevelGroup) =>
    row.grouped
        ? undefined
        : row.difficulty === "real"
          ? "var(--nl-difficulty-real)"
          : row.level < 6
            ? "var(--nl-difficulty-normal)"
            : row.level < 10
              ? "var(--nl-difficulty-hard)"
              : "var(--nl-difficulty-expert)";

/**
 * 레벨별 달성은 레벨마다 한 막대(`StackedBar`)로 그립니다. 채보마다 가장 높은 한 칸(Pianist, FC, S, A+, A, B 이하)을 세고,
 * 칠하지 않은 트랙은 안 함 칸입니다. 범례 항목을 누르면 그 칸만 제 색을 쓰고 나머지는 흐린 회색이 되며 오른쪽 %가 그 칸의 비율이 됩니다(한 번 더 누르면 풀립니다).
 * 고르지 않았으면 %는 여섯 칸을 합친 비율(친 채보)입니다. 개요 옆 열은 요약(1 부터 8 묶음과 9 이상과 REAL)이고 제목 줄 오른쪽 끝 모두 보기가 통계 탭으로 이어집니다.
 * 통계 탭은 전체와 난이도 세그먼트를 둡니다. 전체 레벨 보기를 누르면 1 부터 12와 REAL을 레벨마다 보여 줍니다(랭크 분포의 펼치기와 같은 버튼입니다).
 */
export default function ProfileLevels({
    userId,
    levels,
    variant,
}: {
    userId: number;
    levels: readonly ProfileLevelRow[];
    variant: "summary" | "full";
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const [difficulty, setDifficulty] = useState<Difficulty>("all");
    const [selected, setSelected] = useState<ProfileTierKey | null>(null);
    const [expanded, setExpanded] = useState(false);
    // 펼침 버튼을 한 번 누른 뒤에만 두 상태의 줄을 함께 그려 접고 폅니다. 처음 그릴 때 줄이 펼쳐지는 움직임을 내지 않으려는 것입니다.
    const [toggled, setToggled] = useState(false);
    const shownDifficulty = variant === "full" ? difficulty : "all";
    // 개요 요약도 묶음 줄(1 부터 8)은 남깁니다. 낮은 레벨을 통째로 빼면 달성이 있는데 없는 것처럼 보입니다.
    const pick = (open: boolean) =>
        profileLevelRows(levels, shownDifficulty, open).filter(
            (row) =>
                variant === "full" ||
                open ||
                row.grouped ||
                row.difficulty === "real" ||
                row.level >= 9
        );
    const rowKey = (row: ProfileLevelGroup) =>
        row.grouped ? "low" : `${row.difficulty}:${row.level}`;
    const current = pick(expanded);
    const currentKeys = new Set(current.map(rowKey));
    const folding = toggled && shownDifficulty === "all";
    const rows: (ProfileLevelGroup & { hidden?: boolean })[] = folding
        ? [
              ...current.map((row) => ({ ...row, hidden: false })),
              ...pick(!expanded)
                  .filter((row) => !currentKeys.has(rowKey(row)))
                  .map((row) => ({ ...row, hidden: true })),
          ].sort(byLevelOrder)
        : current;
    const listId = `profile-levels-${variant}-rows`;
    const label = (key: ProfileTierKey) => profileTierLabel(key, t);
    const percent = (value: number, total: number) =>
        `${(total ? Math.round((value / total) * 100) : 0).toLocaleString(locale)}%`;
    const played = (row: ProfileLevelRow) =>
        PROFILE_TIER_KEYS.reduce((sum, key) => sum + row.tiers[key], 0);
    const pageHref = href(`/profile/${userId}/stats`);
    return (
        <section
            className="nl-profile-section nl-profile-levels"
            data-variant={variant}
            aria-labelledby={`profile-levels-${variant}`}
        >
            <div className="nl-heading-row">
                <h2
                    id={`profile-levels-${variant}`}
                    className="nl-section-title"
                >
                    {t("profile.levels.title")}
                </h2>
                {variant === "full" ? (
                    <SegmentedControl
                        className="nl-profile-levels__difficulty"
                        label={t("profile.levels.difficultyLabel")}
                        value={difficulty}
                        onValueChange={(value) => {
                            setDifficulty(value);
                            setToggled(false);
                        }}
                        options={profileLevelDifficultyOptions(t)}
                    />
                ) : null}
                {variant === "summary" ? (
                    <IntentLink
                        href={pageHref}
                        className="nl-heading-link nl-control"
                    >
                        {t("achievement.all")}
                        <ChevronRight aria-hidden />
                    </IntentLink>
                ) : null}
            </div>
            <StackedBar
                rows={rows.map((row) => ({
                    key: rowKey(row),
                    hidden: row.hidden,
                    label: row.label,
                    labelColor: levelColor(row),
                    segments: [
                        ...PROFILE_TIER_KEYS.map((key) => ({
                            key,
                            value: row.tiers[key],
                            color: PROFILE_TIER_COLORS[key],
                            dimmed: selected !== null && selected !== key,
                        })),
                        {
                            key: "none",
                            value: Math.max(0, row.total - played(row)),
                            color: NONE,
                        },
                    ],
                    value: percent(
                        selected ? row.tiers[selected] : played(row),
                        row.total
                    ),
                }))}
            />
            {/* 난이도를 고르면 이미 레벨마다라 펼칠 것이 없으므로 개요 요약에는 두지 않습니다. */}
            {variant === "full" && shownDifficulty === "all" ? (
                <button
                    type="button"
                    className="nl-profile-disclosure nl-control"
                    aria-expanded={expanded}
                    aria-controls={listId}
                    onClick={() => {
                        setToggled(true);
                        setExpanded((value) => !value);
                    }}
                >
                    {t(expanded ? "profile.collapse" : "profile.showAllLevels")}
                    <ChevronDown aria-hidden />
                </button>
            ) : null}
            {/* 범례는 칸 강조 전환(누르는 버튼이고 고른 항목은 글자가 진해집니다)이며 지금 %가 무엇인지 알려 줍니다. */}
            <div
                className="nl-profile-legend nl-caption nl-muted"
                role="group"
                aria-label={t("profile.levels.legendLabel")}
            >
                {PROFILE_TIER_KEYS.map((key) => (
                    <button
                        key={key}
                        type="button"
                        className="nl-profile-legend__item"
                        aria-pressed={selected === key}
                        onClick={() =>
                            setSelected((current) =>
                                current === key ? null : key
                            )
                        }
                    >
                        <i
                            aria-hidden
                            style={{ background: PROFILE_TIER_COLORS[key] }}
                        />
                        {label(key)}
                    </button>
                ))}
            </div>
            {/* 막대는 화면 읽기에서 숨기고 줄마다 수를 글로 알립니다. */}
            <ul id={listId} className="sr-only">
                {rows.map((row) => (
                    <li key={rowKey(row)}>
                        {t("profile.levels.rowSummary", {
                            level: row.label,
                            parts: [
                                ...PROFILE_TIER_KEYS.map(
                                    (key) => `${label(key)} ${row.tiers[key]}`
                                ),
                                `${t("profile.levels.none")} ${Math.max(0, row.total - played(row))}`,
                            ].join(", "),
                            total: row.total,
                        })}
                    </li>
                ))}
            </ul>
        </section>
    );
}
