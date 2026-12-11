import { ChevronRight, Pin } from "lucide-react";

import IntentLink from "@/components/ui/intent-link";
import { announcementImage } from "@/features/announcements/components/announcement-body";
import AnnouncementCategoryTag from "@/features/announcements/components/announcement-category-tag";
import { announcementDate } from "@/features/announcements/components/announcement-row";
import type { HomeAnnouncementSummary } from "@/features/announcements/schemas/public-announcement-schema";
import { EventBanner } from "@/features/events/components/event-parts";
import { getLocalizedHref } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

interface HomeAnnouncementsProps {
    items: { announcement: HomeAnnouncementSummary; pinned: boolean }[];
}

export default async function HomeAnnouncements({
    items,
}: HomeAnnouncementsProps) {
    if (!items.length) return null;
    const { locale, t } = await getServerI18n();
    return (
        <section className="nl-home-update nl-home-announcements">
            <div className="nl-heading-row">
                <h2 className="nl-section-title">{t("home.announcements")}</h2>
                <IntentLink
                    href={getLocalizedHref("/announcements", locale)}
                    className="nl-heading-link nl-control"
                >
                    {t("home.allAnnouncements")}
                    {/* 공용 제목 링크(nl-heading-link)이며 꺾쇠는 16, 간격은 4, 광학 보정은 -4입니다. */}
                    <ChevronRight aria-hidden />
                </IntentLink>
            </div>
            <ul className="nl-home-announcements__list">
                {items.map(({ announcement, pinned }, index) => (
                    <li key={announcement.id}>
                        <IntentLink
                            prefetch={false}
                            href={getLocalizedHref(
                                `/announcements/${announcement.slug}`,
                                locale
                            )}
                            className="nl-event-card nl-home-announcement-card"
                        >
                            <EventBanner
                                src={
                                    announcement.bannerUrl
                                        ? announcementImage(
                                              announcement.bannerUrl
                                          )
                                        : null
                                }
                                sizes="(min-width: 672px) 376px, 100vw"
                                priority={index === 0}
                            />
                            {pinned ? (
                                <span className="nl-tag nl-home-announcement-card__pinned">
                                    <Pin
                                        className="nl-icon-small"
                                        aria-hidden
                                    />
                                    {t("announcements.pinned")}
                                </span>
                            ) : null}
                            <span className="nl-home-announcement-card__body">
                                <span className="nl-announcement-meta">
                                    <AnnouncementCategoryTag
                                        category={announcement.category}
                                        label={t(
                                            `announcements.category.${announcement.category}`
                                        )}
                                    />
                                    <time
                                        className="nl-metadata"
                                        dateTime={announcement.publishedAt}
                                    >
                                        {announcementDate(
                                            announcement.publishedAt,
                                            locale
                                        )}
                                    </time>
                                </span>
                                <span className="nl-entity-title">
                                    {announcement.title}
                                </span>
                                {announcement.summary ? (
                                    <span className="nl-body">
                                        {announcement.summary}
                                    </span>
                                ) : null}
                            </span>
                        </IntentLink>
                    </li>
                ))}
            </ul>
        </section>
    );
}
