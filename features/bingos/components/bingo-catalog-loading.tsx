"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { LoadingStatus } from "@/components/ui/skeleton";

import { BingoCatalogCardSkeleton } from "./bingo-catalog-card";

export default function BingoCatalogLoading() {
    const t = useTranslations();
    return (
        <div className="nl-bingo-catalog" aria-busy="true">
            <LoadingStatus label={t("bingo.loading")} />
            <h1 className="nl-page-title">{t("bingo.title")}</h1>
            <div className="nl-bingo-catalog__controls" aria-hidden="true">
                <div className="nl-bingo-catalog__tools">
                    <span className="nl-skeleton nl-skeleton-control" />
                </div>
            </div>
            <ul className="nl-bingo-catalog__grid" aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => (
                    <li key={index}>
                        <BingoCatalogCardSkeleton />
                    </li>
                ))}
            </ul>
        </div>
    );
}
