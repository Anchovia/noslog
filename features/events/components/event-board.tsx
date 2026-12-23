import { ChevronRight, PenLine } from "lucide-react";
import Link from "next/link";

import PageContainer, { PageHeading } from "@/components/layout/page-container";
import ButtonLink from "@/components/ui/button-link";
import FilterChipLinks from "@/components/ui/filter-chip-links";
import IntentLink from "@/components/ui/intent-link";
import AnnouncementSearch from "@/features/announcements/components/announcement-search";
import AnnouncementSort from "@/features/announcements/components/announcement-sort";
import NewsTabs from "@/features/announcements/components/news-tabs";
import {
    EVENT_PHASES,
    type EventPhase,
} from "@/features/events/schemas/event-schema";
import {
    EVENT_WRITING_OPEN,
    type PublicEventItem,
} from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

import { EventBanner, eventPeriod } from "./event-parts";

// 이벤트 목록은 소식 입구 탭 아래 상태 칩(진행 중, 예정, 종료)과 배너 카드로 이룹니다. 칩이 상태를 말하므로 카드에는 상태 태그가 없습니다.
export default async function EventBoard({
    phase,
    board,
    writer,
    search,
}: {
    phase: EventPhase;
    board: Record<EventPhase, PublicEventItem[]>;
    writer: { userId: number | null; eligible: boolean };
    search: string;
}) {
    const { locale, t } = await getServerI18n();
    const base = localizePath("/events", locale);
    const needle = search.toLowerCase();
    const events = needle
        ? board[phase].filter((event) =>
              event.title.toLowerCase().includes(needle)
          )
        : board[phase];
    const newPath = localizePath("/events/new", locale);
    return (
        <PageContainer className="nl-events">
            {/* 로그아웃이면 제목 줄 끝에 로그인하고 글쓰기 링크를 두고, 쓸 자격이 없으면 글쓰기 링크도 설명 문장도 두지 않습니다. */}
            <PageHeading
                title={t("news.title")}
                action={
                    <div className="nl-events__heading-tools">
                        <AnnouncementSearch
                            search={search}
                            keep={phase === "live" ? {} : { tab: phase }}
                            phoneNoScope
                        />
                        {EVENT_WRITING_OPEN ? (
                            writer.userId ? (
                                <div className="nl-events__actions">
                                    <ButtonLink
                                        href={localizePath(
                                            "/events/mine",
                                            locale
                                        )}
                                        variant="secondary"
                                        size="sm"
                                    >
                                        {t("events.mine")}
                                    </ButtonLink>
                                    {writer.eligible ? (
                                        <ButtonLink
                                            href={newPath}
                                            variant="primary"
                                            size="sm"
                                        >
                                            {t("events.write")}
                                        </ButtonLink>
                                    ) : null}
                                </div>
                            ) : (
                                <IntentLink
                                    className="nl-heading-link nl-control"
                                    href={`${localizePath("/login", locale)}?returnTo=${encodeURIComponent(newPath)}`}
                                >
                                    {t("events.loginToWrite")}
                                    <ChevronRight aria-hidden />
                                </IntentLink>
                            )
                        ) : null}
                    </div>
                }
            />
            {EVENT_WRITING_OPEN && writer.userId && writer.eligible ? (
                <IntentLink
                    href={newPath}
                    className="nl-events__fab"
                    aria-label={t("events.write")}
                >
                    <PenLine className="nl-icon" aria-hidden />
                </IntentLink>
            ) : null}
            <NewsTabs current="events" />
            <div className="nl-events__filters">
                <AnnouncementSort />
                <FilterChipLinks
                    className="nl-chips--wrapped"
                    label={t("events.tabs")}
                    options={EVENT_PHASES.map((item) => {
                        const params = new URLSearchParams();
                        if (item !== "live") params.set("tab", item);
                        if (search) params.set("q", search);
                        const query = params.toString();
                        return {
                            key: item,
                            label: `${t(`events.phase.${item}`)} ${board[item].length}`,
                            href: query ? `${base}?${query}` : base,
                            selected: item === phase,
                        };
                    })}
                />
            </div>
            {events.length ? (
                <ul className="nl-events__cards">
                    {events.map((event, index) => (
                        <li key={event.id}>
                            <Link
                                prefetch={false}
                                href={localizePath(
                                    `/events/${event.id}`,
                                    locale
                                )}
                                className="nl-event-card"
                            >
                                <EventBanner
                                    src={event.bannerUrl}
                                    sizes="(min-width: 1056px) 376px, (min-width: 672px) 50vw, 100vw"
                                    priority={index < 2}
                                />
                                <span className="nl-event-card__caption">
                                    <span className="nl-entity-title">
                                        {event.title}
                                    </span>
                                    <span className="nl-body-secondary nl-muted">
                                        {eventPeriod(
                                            event.startsAt,
                                            event.endsAt,
                                            locale
                                        )}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="nl-body-secondary nl-muted">
                    {t(`events.empty.${phase}`)}
                </p>
            )}
        </PageContainer>
    );
}
