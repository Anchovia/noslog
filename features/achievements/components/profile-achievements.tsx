"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import IntentLink from "@/components/ui/intent-link";
import {
    ACHIEVEMENT_DEFINITIONS,
    type AchievementSummary,
    highestAchievementTiers,
    isRecentAchievement,
    recipientKey,
} from "@/features/achievements/achievement-definitions";
import AchievementInfoBadge from "@/features/achievements/components/achievement-info-badge";
import { formatProfileDate } from "@/features/profile/profile-utils";
import { readTokenPixels } from "@/lib/design-tokens";

export function formatAchievementDate(value: string, locale: string) {
    if (locale === "ko")
        return formatProfileDate(value, "ko", "", "Asia/Seoul");
    return new Date(value).toLocaleDateString(locale, {
        timeZone: "Asia/Seoul",
    });
}

const DEFAULT_SLOTS = 7;
const fitCount = (size: number, cell: number, gap: number) =>
    Math.max(1, Math.floor((size + gap) / (cell + gap)));

/**
 * 프로필 업적 구역은 넓은 화면에서 옆 열(기록 개요 아래, 기여 위)에 놓고, 폰에서는 기여 위에 놓습니다.
 * 금, 은, 동 개수는 두지 않습니다. 남의 프로필에서 얻은 업적이 없으면 구역을 두지 않습니다.
 */
export default function ProfileAchievements({
    userId,
    summary,
    isOwner,
}: {
    userId: number;
    summary: AchievementSummary;
    isOwner: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    // 서버와 첫 그리기가 같은 시각을 쓰게 한 번만 잡습니다.
    const [now] = useState(() => new Date());
    const stripRef = useRef<HTMLUListElement>(null);
    const [slots, setSlots] = useState(DEFAULT_SLOTS);
    const [measured, setMeasured] = useState(false);
    useEffect(() => {
        const element = stripRef.current;
        if (!element) return;
        const measure = () => {
            const style = getComputedStyle(element);
            const gap = Number.parseFloat(style.columnGap) || 0;
            const hexWidth = readTokenPixels(
                element,
                "--nl-achievement-hex-row-width"
            );
            const hexHeight =
                element.firstElementChild?.getBoundingClientRect().height ||
                hexWidth;
            // 마지막 줄이 아래 구역 간격까지 쓸 수 있게 합니다.
            const below =
                Number.parseFloat(
                    getComputedStyle(element.parentElement as HTMLElement)
                        .rowGap
                ) || 0;
            setSlots(
                fitCount(element.clientWidth, hexWidth, gap) *
                    fitCount(element.clientHeight + below, hexHeight, gap)
            );
            setMeasured(true);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    if (!summary.earned && !isOwner) return null;
    const recentKeys = new Set(
        summary.earnedRecords
            .filter((item) => isRecentAchievement(item.achievedAt, now))
            .map((item) => item.key)
    );
    const latest = new Map(
        summary.earnedRecords.map((item) => [item.key, item.achievedAt])
    );
    const strip = [...highestAchievementTiers(summary.earnedRecords)].sort(
        ([keyA, tierA], [keyB, tierB]) =>
            tierB - tierA ||
            String(latest.get(keyB) ?? "").localeCompare(
                String(latest.get(keyA) ?? "")
            )
    );
    const earnedKeys = new Set(strip.map(([key]) => key));
    const cells: [string, number][] = [
        ...strip,
        ...ACHIEVEMENT_DEFINITIONS.filter(
            (definition) => !earnedKeys.has(definition.key)
        ).map((definition): [string, number] => [definition.key, 0]),
    ];
    const more = cells.length > slots;
    const shown = cells.slice(0, more ? slots - 1 : slots);
    return (
        <section
            id="profile-achievements"
            className="nl-profile-section nl-profile-achievements"
            aria-labelledby="profile-achievements-title"
        >
            <div className="nl-heading-row">
                <h2
                    id="profile-achievements-title"
                    className="nl-section-title"
                >
                    {t("achievement.title")}
                </h2>
                <IntentLink
                    href={href(`/profile/${userId}/achievements`)}
                    className="nl-heading-link nl-control"
                    aria-label={`${t("achievement.all")} · ${t(
                        "achievement.count",
                        {
                            earned: summary.earned.toLocaleString(locale),
                            total: summary.total.toLocaleString(locale),
                        }
                    )}`}
                >
                    {summary.earned.toLocaleString(locale)} /{" "}
                    {summary.total.toLocaleString(locale)}
                    <ChevronRight aria-hidden />
                </IntentLink>
            </div>
            {cells.length ? (
                <>
                    <ul
                        ref={stripRef}
                        className="nl-profile-achievements__strip"
                        data-measured={measured || undefined}
                    >
                        {shown.map(([key, tier]) => (
                            <li
                                key={key}
                                className="nl-profile-achievements__item"
                            >
                                <AchievementInfoBadge
                                    achievementKey={key}
                                    tier={tier}
                                    achievedAt={
                                        summary.earnedRecords.find(
                                            (item) =>
                                                item.key === key &&
                                                item.tier === tier
                                        )?.achievedAt
                                    }
                                    recipients={
                                        summary.recipients[
                                            recipientKey(key, tier)
                                        ]
                                    }
                                    size="row"
                                    href={href(
                                        `/profile/${userId}/achievements#achievement-${key}`
                                    )}
                                />
                                {recentKeys.has(key) ? (
                                    <span
                                        className="nl-unread-dot nl-profile-achievements__recent-dot"
                                        role="img"
                                        aria-label={t("achievement.recent")}
                                    />
                                ) : null}
                            </li>
                        ))}
                        {more ? (
                            <li className="nl-profile-achievements__more">
                                <IntentLink
                                    href={href(
                                        `/profile/${userId}/achievements`
                                    )}
                                    aria-label={t("achievement.all")}
                                >
                                    <span aria-hidden>···</span>
                                </IntentLink>
                            </li>
                        ) : null}
                    </ul>
                </>
            ) : (
                <p className="nl-body-secondary nl-muted">
                    {t("achievement.empty")}
                </p>
            )}
        </section>
    );
}
