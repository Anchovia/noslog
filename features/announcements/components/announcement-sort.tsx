"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import SortMenu from "@/components/ui/sort-menu";

export default function AnnouncementSort() {
    const t = useTranslations();
    return (
        <SortMenu
            label={t("discovery.sortLabel")}
            value="newest"
            onValueChange={() => undefined}
            options={[{ value: "newest", label: t("community.sort.newest") }]}
        />
    );
}
