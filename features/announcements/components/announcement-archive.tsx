import PageContainer, { PageHeading } from "@/components/layout/page-container";
import FilterChipLinks from "@/components/ui/filter-chip-links";
import type {
    AnnouncementCategory,
    PublicAnnouncementSummary,
} from "@/features/announcements/schemas/public-announcement-schema";
import {
    ANNOUNCEMENT_CATEGORIES,
    announcementsQuery,
} from "@/features/announcements/schemas/public-announcement-schema";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

import AnnouncementPagination from "./announcement-pagination";
import AnnouncementRow from "./announcement-row";
import AnnouncementSearch from "./announcement-search";
import AnnouncementSort from "./announcement-sort";
import NewsTabs from "./news-tabs";

export default async function AnnouncementArchive({
    category,
    search,
    pinned,
    announcements,
    page,
    totalPages,
}: {
    category: AnnouncementCategory | null;
    search: string;
    pinned: PublicAnnouncementSummary[];
    announcements: PublicAnnouncementSummary[];
    page: number;
    totalPages: number;
}) {
    const { locale, t } = await getServerI18n();
    const base = localizePath("/announcements", locale);
    const categoryLabel = (item: PublicAnnouncementSummary) =>
        t(`announcements.category.${item.category}`);
    return (
        <PageContainer width="standard" className="nl-announcements">
            <PageHeading
                title={t("news.title")}
                action={
                    <AnnouncementSearch
                        category={category}
                        search={search}
                        phoneNoScope
                    />
                }
            />
            <NewsTabs current="announcements" />
            {/* 분류 필터는 태그를 누르게 하지 않고 목록 위에 따로 둡니다. */}
            <div className="nl-announcements__controls">
                <AnnouncementSort />
                <FilterChipLinks
                    className="nl-chips--wrapped"
                    label={t("announcements.filter")}
                    options={[null, ...ANNOUNCEMENT_CATEGORIES].map(
                        (value) => ({
                            key: value ?? "all",
                            label: value
                                ? t(`announcements.category.${value}`)
                                : t("announcements.all"),
                            href: `${base}${announcementsQuery(value, 1, search)}`,
                            selected: value === category,
                        })
                    )}
                />
            </div>
            {pinned.length || announcements.length ? (
                <div className="nl-announcements__rows">
                    {pinned.length ? (
                        <ul className="nl-announcements__pinned">
                            {pinned.map((announcement) => (
                                <li key={announcement.id}>
                                    <AnnouncementRow
                                        announcement={announcement}
                                        locale={locale}
                                        categoryLabel={categoryLabel(
                                            announcement
                                        )}
                                        pinned
                                        pinnedLabel={t("announcements.pinned")}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {announcements.length ? (
                        <ul className="nl-announcements__list">
                            {/* 월 제목은 없습니다. 날짜가 줄마다 오른쪽에 있습니다. */}
                            {announcements.map((announcement) => (
                                <li key={announcement.id}>
                                    <AnnouncementRow
                                        announcement={announcement}
                                        locale={locale}
                                        categoryLabel={categoryLabel(
                                            announcement
                                        )}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
            ) : (
                <p className="nl-body-secondary nl-muted">
                    {search
                        ? t("announcements.noResults")
                        : t("announcements.empty")}
                </p>
            )}
            <AnnouncementPagination
                page={page}
                totalPages={totalPages}
                category={category}
                search={search}
            />
        </PageContainer>
    );
}
