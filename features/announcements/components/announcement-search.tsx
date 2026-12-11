"use client";

import { usePathname, useRouter } from "next/navigation";

import { useTranslations } from "@/components/i18n/locale-provider";
import CompactSelect from "@/components/ui/compact-select";
import SearchField from "@/components/ui/search-field";
import type { AnnouncementCategory } from "@/features/announcements/schemas/public-announcement-schema";
import {
    ANNOUNCEMENT_SEARCH_MAX_LENGTH,
    announcementsQuery,
} from "@/features/announcements/schemas/public-announcement-schema";
import useUrlSearchField from "@/lib/hooks/use-url-search-field";

export default function AnnouncementSearch({
    category,
    search,
    keep,
    phoneNoScope,
}: {
    category?: AnnouncementCategory | null;
    search: string;
    keep?: Record<string, string>;
    /** 폰 폭에서 제목 선택을 뺍니다. */
    phoneNoScope?: boolean;
}) {
    const t = useTranslations();
    const router = useRouter();
    const pathname = usePathname();
    const field = useUrlSearchField({
        query: search,
        onCommit: (q) => {
            if (keep) {
                const params = new URLSearchParams(keep);
                if (q) params.set("q", q);
                const query = params.toString();
                router.replace(query ? `${pathname}?${query}` : pathname, {
                    scroll: false,
                });
                return;
            }
            router.replace(
                `${pathname}${announcementsQuery(category ?? null, 1, q)}`,
                { scroll: false }
            );
        },
    });
    return (
        <div
            className={[
                "nl-announcements__search-group",
                phoneNoScope && "nl-announcements__search-group--no-scope",
            ]
                .filter(Boolean)
                .join(" ")}
        >
            <CompactSelect
                size="sm"
                className="nl-announcements__scope"
                label={t("discovery.scope")}
                value="title"
                onValueChange={() => undefined}
                options={[
                    {
                        value: "title",
                        label: t("announcements.searchScopeTitle"),
                    },
                ]}
            />
            <SearchField
                {...field.inputProps}
                inline
                className="nl-announcements__search"
                maxLength={ANNOUNCEMENT_SEARCH_MAX_LENGTH}
                aria-label={t("announcements.searchPlaceholder")}
                placeholder={t("announcements.searchPlaceholder")}
                clearLabel={t("discovery.clearQuery")}
                onClear={field.clear}
            />
        </div>
    );
}
