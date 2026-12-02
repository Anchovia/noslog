"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import SortMenu from "@/components/ui/sort-menu";

// 내 글 정렬 — 결정본에 보이는 「최신순」 하나만 있다
export default function MyEventsSort() {
    const t = useTranslations();
    return (
        <SortMenu
            label={t("discovery.sortLabel")}
            value="newest"
            options={[{ value: "newest", label: t("community.sort.newest") }]}
            onValueChange={() => {}}
        />
    );
}
