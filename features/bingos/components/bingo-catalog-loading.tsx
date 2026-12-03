"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import FilterChips from "@/components/ui/filter-chips";
import SearchField from "@/components/ui/search-field";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import SortMenu from "@/components/ui/sort-menu";
import useWideLayout from "@/lib/hooks/use-wide-layout";

import { BingoCatalogCardSkeleton } from "./bingo-catalog-card";

const noop = () => {};

export default function BingoCatalogLoading() {
    const t = useTranslations();
    const wideLayout = useWideLayout();
    return (
        <div className="nl-bingo-catalog" aria-busy="true">
            <LoadingStatus label={t("bingo.loading")} />
            <h1 className="nl-page-title">{t("bingo.title")}</h1>
            <div
                className="nl-bingo-catalog__controls"
                aria-hidden="true"
                inert
            >
                <FilterChips
                    row
                    className="nl-chips--wrapped"
                    label={t("bingo.catalog.status")}
                    multiple={false}
                    value={["all"]}
                    onValueChange={noop}
                    options={(["all", "unlocked", "full"] as const).map(
                        (value) => ({
                            value,
                            label: t(`bingo.catalog.${value}`),
                            count: (
                                <SkeletonText
                                    className="nl-metadata"
                                    sample="00"
                                />
                            ),
                        })
                    )}
                />
                <div className="nl-bingo-catalog__tools">
                    <SortMenu
                        label={t("discovery.sortLabel")}
                        value="release"
                        options={(
                            ["release", "recent", "progress"] as const
                        ).map((value) => ({
                            value,
                            label: t(`bingo.catalog.sort.${value}`),
                        }))}
                        onValueChange={noop}
                        size={wideLayout ? undefined : "sm"}
                    />
                    <SearchField
                        value=""
                        onChange={noop}
                        maxLength={200}
                        aria-label={t("bingo.search")}
                        placeholder={t("bingo.searchPlaceholder")}
                        clearLabel={t("discovery.clearQuery")}
                        onClear={noop}
                    />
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
