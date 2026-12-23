import { ChevronRight } from "lucide-react";

import PageContainer, { PageHeading } from "@/components/layout/page-container";
import FilterChipLinks from "@/components/ui/filter-chip-links";
import IntentLink from "@/components/ui/intent-link";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import { ANNOUNCEMENT_CATEGORIES } from "@/features/announcements/schemas/public-announcement-schema";
import { EventCardSkeleton } from "@/features/events/components/event-parts";
import { EVENT_PHASES } from "@/features/events/schemas/event-schema";
import { EVENT_WRITING_OPEN } from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import getSession from "@/lib/session";

import { AnnouncementRowSkeleton } from "./announcement-row";
import AnnouncementSearch from "./announcement-search";
import AnnouncementSort from "./announcement-sort";
import NewsTabs from "./news-tabs";

// 소식 목록과 글 상세 불러오기에서는 제목, 탭, 칩, 검색은 실제 부품을 쓰고 줄, 카드, 본문 자리만 스켈레톤으로 둡니다.
export async function AnnouncementArchiveLoading() {
    const { locale, t } = await getServerI18n();
    const base = localizePath("/announcements", locale);
    return (
        <PageContainer
            width="standard"
            className="nl-announcements"
            aria-busy="true"
        >
            <LoadingStatus label={t("common.loading")} />
            <PageHeading
                title={t("news.title")}
                action={
                    <AnnouncementSearch
                        category={null}
                        search=""
                        phoneNoScope
                    />
                }
            />
            <NewsTabs current="announcements" />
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
                            href: value
                                ? `${base}?category=${value.toLowerCase()}`
                                : base,
                            selected: value === null,
                        })
                    )}
                />
            </div>
            <div className="nl-announcements__rows" aria-hidden="true">
                <ul className="nl-announcements__list">
                    {Array.from({ length: 8 }, (_, index) => (
                        <li key={index}>
                            <AnnouncementRowSkeleton />
                        </li>
                    ))}
                </ul>
            </div>
        </PageContainer>
    );
}

export async function EventBoardLoading() {
    const [{ locale, t }, session] = await Promise.all([
        getServerI18n(),
        getSession(),
    ]);
    const newPath = localizePath("/events/new", locale);
    const base = localizePath("/events", locale);
    return (
        <PageContainer className="nl-events" aria-busy="true">
            <LoadingStatus label={t("common.loading")} />
            <PageHeading
                title={t("news.title")}
                action={
                    <div className="nl-events__heading-tools">
                        <AnnouncementSearch search="" keep={{}} phoneNoScope />
                        {session.id || !EVENT_WRITING_OPEN ? null : (
                            <IntentLink
                                className="nl-heading-link nl-control"
                                href={`${localizePath("/login", locale)}?returnTo=${encodeURIComponent(newPath)}`}
                            >
                                {t("events.loginToWrite")}
                                <ChevronRight aria-hidden />
                            </IntentLink>
                        )}
                    </div>
                }
            />
            <NewsTabs current="events" />
            <div className="nl-events__filters">
                <AnnouncementSort />
                <FilterChipLinks
                    className="nl-chips--wrapped"
                    label={t("events.tabs")}
                    options={EVENT_PHASES.map((item) => ({
                        key: item,
                        label: (
                            <>
                                {t(`events.phase.${item}`)}{" "}
                                <SkeletonText className="nl-body" sample="0" />
                            </>
                        ),
                        href: item === "live" ? base : `${base}?tab=${item}`,
                        selected: item === "live",
                    }))}
                />
            </div>
            <ul className="nl-events__cards" aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => (
                    <li key={index}>
                        <EventCardSkeleton />
                    </li>
                ))}
            </ul>
        </PageContainer>
    );
}

// 공지와 이벤트 상세는 같은 머리(태그, 제목, 한 줄)와 본문 단락을 씁니다.
export async function PostDetailLoading({
    kind,
}: {
    kind: "announcements" | "events";
}) {
    const { t } = await getServerI18n();
    return (
        <PageContainer
            width="reading"
            className={kind === "events" ? "nl-events" : "nl-announcements"}
            aria-busy="true"
        >
            <LoadingStatus label={t("common.loading")} />
            <article className={`nl-${kind}__detail`} aria-hidden="true">
                <header className={`nl-${kind}__heading`}>
                    <span className="nl-tag nl-metadata">
                        <SkeletonText className="nl-metadata" sample="00" />
                    </span>
                    <h1 className="nl-page-title" style={{ width: "100%" }}>
                        <SkeletonText className="nl-page-title" width="l" />
                    </h1>
                    <p className={`nl-${kind}__meta`} style={{ width: "50%" }}>
                        <SkeletonText className="nl-metadata" width="full" />
                    </p>
                </header>
                <div className="nl-announcement-body nl-body-reading">
                    {[0, 1, 2, 3].map((paragraph) => (
                        <p key={paragraph}>
                            <SkeletonText className="nl-body-reading" />
                            <SkeletonText className="nl-body-reading" />
                            <SkeletonText
                                className="nl-body-reading"
                                width="m"
                            />
                        </p>
                    ))}
                </div>
            </article>
        </PageContainer>
    );
}
