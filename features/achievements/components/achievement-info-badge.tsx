"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import TermHelp from "@/components/ui/term-help";
import {
    achievementSteps,
    getAchievementDefinition,
} from "@/features/achievements/achievement-definitions";
import AchievementHex from "@/features/achievements/components/achievement-hex";
import { useAchievementText } from "@/features/achievements/components/use-achievement-text";
import { formatProfileDate } from "@/features/profile/profile-utils";
import type { MessageKey } from "@/lib/i18n/message-types";

export function formatAchievementDate(value: string, locale: string) {
    if (locale === "ko")
        return formatProfileDate(value, "ko", "", "Asia/Seoul");
    return new Date(value).toLocaleDateString(locale, {
        timeZone: "Asia/Seoul",
    });
}

/**
 * 누르거나 올리면 정보 카드가 뜨는 업적 배지입니다. 프로필 머리 진열과 업적 페이지 촘촘한 격자가 같이 씁니다.
 * 카드는 osu! 메달 창 순서(분류, 큰 육각, 제목, 조건, 구분선, 달성 인원, 달성일)를 따릅니다. 창 동작은 `TermHelp`가 맡습니다.
 * 못 얻은 업적은 흐린 육각에 첫 단계 조건만 보이고 달성 정보는 없습니다.
 */
export default function AchievementInfoBadge({
    achievementKey,
    tier,
    achievedAt,
    recipients,
    size,
    cell,
    href,
}: {
    achievementKey: string;
    /** 0은 아직 없다는 뜻입니다. */
    tier: number;
    achievedAt?: string;
    recipients?: number;
    size: "inline" | "row";
    cell?: ReactNode;
    /** 주면 누를 때 정보 카드를 고정하지 않고 이 주소로 갑니다(올리면 카드는 그대로 뜹니다). */
    href?: string;
}) {
    const router = useRouter();
    const t = useTranslations();
    const locale = useLocale();
    const text = useAchievementText();
    const definition = getAchievementDefinition(achievementKey);
    const conditionTier =
        tier || (definition ? achievementSteps(definition)[0]?.tier : 0) || 1;
    const facts = [
        tier && recipients
            ? t("achievement.recipients", {
                  count: recipients.toLocaleString(locale),
              })
            : null,
        tier && achievedAt
            ? t("achievement.achievedOn", {
                  date: formatAchievementDate(achievedAt, locale),
              })
            : null,
    ].filter(Boolean);
    const card = (
        <div className="nl-achievement-card">
            {definition ? (
                <span className="nl-metadata nl-muted">
                    {t(
                        `achievement.category.${definition.category}` as MessageKey
                    )}
                </span>
            ) : null}
            <AchievementHex
                achievementKey={achievementKey}
                tier={tier}
                size="large"
            />
            <strong className="nl-entity-title">
                {text.titled(achievementKey, tier)}
            </strong>
            <p className="nl-control">
                {text.condition(achievementKey, conditionTier)}
            </p>
            {facts.length ? (
                <div className="nl-achievement-card__facts">
                    {facts.map((fact) => (
                        <p key={fact} className="nl-metadata nl-muted">
                            {fact}
                        </p>
                    ))}
                </div>
            ) : null}
        </div>
    );
    return (
        <TermHelp
            plain
            ariaLabel={text.aria(achievementKey, tier)}
            onActivate={href ? () => router.push(href) : undefined}
            content={card}
            popoverClassName="nl-floating-panel nl-achievement-card-popover"
        >
            {cell ?? (
                <AchievementHex
                    achievementKey={achievementKey}
                    tier={tier}
                    size={size}
                />
            )}
        </TermHelp>
    );
}
