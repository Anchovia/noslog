"use client";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import {
    achievementSteps,
    type AchievementTier,
    examGradeFromScore,
    getAchievementDefinition,
} from "@/features/achievements/achievement-definitions";
import { TIER_NUMERALS } from "@/features/achievements/components/achievement-hex";
import type { MessageKey } from "@/lib/i18n/message-types";

/** 카테고리 업적의 조건 글에 넣는 이름입니다(고유명사라 번역하지 않습니다). */
const CATEGORY_NAMES: Record<string, string> = {
    "category-bm": "BEMANI",
    "category-org": "ORIGINAL",
    "category-cljz": "CLASSIC · JAZZ",
    "category-var": "VARIETY",
};

/** 업적 이름, 단계, 조건 글을 만듭니다. 목록, 머리, 동기화 결과가 같은 말을 씁니다. */
export function useAchievementText() {
    const t = useTranslations();
    const locale = useLocale();
    const name = (key: string) => t(`achievement.name.${key}` as MessageKey);
    const roman = (tier: number) => TIER_NUMERALS[tier] ?? "";
    /** 예를 들어 피아니스트 III을 만듭니다. */
    const titled = (key: string, tier: number) =>
        tier ? `${name(key)} ${roman(tier)}` : name(key);
    /** 그 단계의 조건을 만듭니다. 예를 들어 S 이상 200곡입니다. */
    const condition = (key: string, tier: number) => {
        const definition = getAchievementDefinition(key);
        if (!definition) return "";
        // 그 등급의 기준입니다. 이 업적에 없는 등급이면 첫 단계 기준을 씁니다.
        const threshold =
            definition.thresholds[tier as AchievementTier] ??
            achievementSteps(definition)[0]?.threshold ??
            0;
        if (definition.unit === "ratio")
            return t("achievement.condition.category", {
                category: CATEGORY_NAMES[key] ?? key,
                percent: Math.round(threshold * 100),
            });
        if (definition.unit === "lamp")
            return t(`achievement.condition.${key}.${threshold}` as MessageKey);
        if (definition.unit === "exam")
            return t("achievement.condition.exam", {
                mode: key === "exam-recital" ? "Recital" : "Basic",
                grade: examGradeFromScore(threshold),
            });
        return t(`achievement.condition.${key}` as MessageKey, {
            count: threshold.toLocaleString(locale),
        });
    };
    /** 그림 접근 이름은 피아니스트 3단계, 금처럼 이름과 단계와 등급을 잇고, 없으면 아직 얻지 않음 문구를 잇습니다. */
    const aria = (key: string, tier: number) =>
        tier
            ? t("achievement.tierAria", {
                  name: name(key),
                  tier,
                  metal: t(`achievement.tier.${tier}` as MessageKey),
              })
            : t("achievement.lockedAria", { name: name(key) });
    return { name, roman, titled, condition, aria };
}
