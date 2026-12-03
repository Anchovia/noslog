"use client";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import IntentLink from "@/components/ui/intent-link";
import { SkeletonText } from "@/components/ui/skeleton";
import type { BingoCatalogItem } from "@/features/bingos/schemas/public-bingo-schema";

export default function BingoCatalogCard({
    item,
    isAuthenticated,
}: {
    item: BingoCatalogItem;
    isAuthenticated: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const completed = new Set(item.completedPositions);
    const reward = `${item.rewardNos.toLocaleString(locale)} nos`;
    const percent = completed.size * 4;
    const status =
        completed.size === 25
            ? t("bingo.fullBoard")
            : item.completedLines >= item.requiredLines
              ? t("bingo.unlocked")
              : t("bingo.catalog.progress");
    return (
        <IntentLink href={href(`/bingo/${item.id}`)} className="nl-bingo-card">
            <span className="nl-bingo-card__title">
                {item.sourceVersion ? (
                    <span className="nl-bingo-card__version nl-caption nl-caption--bold">
                        {item.sourceVersion}
                    </span>
                ) : null}
                <span className="nl-entity-title nl-truncate">
                    {item.title}
                </span>
            </span>
            <span className="nl-bingo-card__main">
                <MusicJacket
                    appearance="foundation"
                    index={item.musicIndex}
                    background={item.background}
                    title={item.title}
                    className="nl-bingo-card__jacket"
                />
                <span className="nl-bingo-card__status nl-control">
                    {isAuthenticated ? (
                        <span>
                            {status}
                            {item.chanceLines > 0
                                ? ` · ${t("bingo.chance", { count: item.chanceLines })}`
                                : ""}
                        </span>
                    ) : null}
                    <strong>{reward}</strong>
                </span>
            </span>
            {isAuthenticated ? (
                <span className="nl-bingo-card__progress">
                    <span className="nl-bingo-card__count nl-control">
                        <strong>{completed.size}/25</strong>
                        <strong>{percent}%</strong>
                    </span>
                    <span className="nl-bingo-card__track" aria-hidden="true">
                        <span style={{ width: `${percent}%` }} />
                    </span>
                </span>
            ) : null}
        </IntentLink>
    );
}

export function BingoCatalogCardSkeleton() {
    return (
        <div className="nl-bingo-card" aria-hidden="true">
            <span className="nl-bingo-card__title">
                <SkeletonText className="nl-entity-title" width="l" />
            </span>
            <span className="nl-bingo-card__main">
                <span className="nl-jacket nl-bingo-card__jacket nl-skeleton" />
            </span>
        </div>
    );
}
