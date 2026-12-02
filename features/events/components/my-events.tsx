import Link from "next/link";

import PageContainer, { PageHeading } from "@/components/layout/page-container";
import FilterChipLinks from "@/components/ui/filter-chip-links";
import { announcementDate } from "@/features/announcements/components/announcement-row";
import AnnouncementSearch from "@/features/announcements/components/announcement-search";
import type { EventStatus } from "@/features/events/schemas/event-schema";
import type { getMyEvents } from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

import { EventStatusTag } from "./event-parts";
import MyEventsSort from "./my-events-sort";

const STATUSES = [
    "approved",
    "pending",
    "changes_requested",
    "rejected",
    "draft",
] as const;

// 내 글 — 공지 목록 줄(B1)과 같은 줄 부품: 상태 태그 · 날짜 한 줄 → 제목
export default async function MyEvents({
    events,
    filter,
    search,
}: {
    events: Awaited<ReturnType<typeof getMyEvents>>;
    filter: EventStatus | null;
    search: string;
}) {
    const { locale, t } = await getServerI18n();
    const base = localizePath("/events/mine", locale);
    const needle = search.toLowerCase();
    const shown = events.filter(
        (event) =>
            (!filter || event.status === filter) &&
            (!needle || (event.title ?? "").toLowerCase().includes(needle))
    );
    return (
        <PageContainer className="nl-events nl-announcements">
            <PageHeading
                title={t("events.mine")}
                action={
                    <AnnouncementSearch
                        search={search}
                        keep={filter ? { status: filter } : {}}
                    />
                }
            />
            <div className="nl-events__filters">
                <FilterChipLinks
                    className="nl-chips--wrapped"
                    label={t("events.mine")}
                    options={[
                        {
                            key: "all",
                            label: `${t("announcements.all")} ${events.length}`,
                            href: search
                                ? `${base}?q=${encodeURIComponent(search)}`
                                : base,
                            selected: filter === null,
                        },
                        ...STATUSES.map((item) => ({
                            key: item,
                            label: `${t(`events.status.${item}`)} ${events.filter((event) => event.status === item).length}`,
                            href: `${base}?status=${item}${search ? `&q=${encodeURIComponent(search)}` : ""}`,
                            selected: filter === item,
                        })),
                    ]}
                />
                <MyEventsSort />
            </div>
            {shown.length ? (
                <ul>
                    {shown.map((event) => {
                        const status = event.status as EventStatus;
                        return (
                            <li key={event.id} className="nl-my-events__row">
                                <p className="nl-entity-title">
                                    <Link
                                        prefetch={false}
                                        href={localizePath(
                                            status === "approved"
                                                ? `/events/${event.id}`
                                                : `/events/${event.id}/edit`,
                                            locale
                                        )}
                                    >
                                        {event.title ||
                                            t("events.mine.untitled")}
                                    </Link>
                                </p>
                                <div className="nl-my-events__status">
                                    <EventStatusTag
                                        status={status}
                                        label={t(`events.status.${status}`)}
                                    />
                                    {event.publishedAt &&
                                    status !== "approved" ? (
                                        <span className="nl-metadata nl-muted">
                                            {t("events.mine.public")}
                                        </span>
                                    ) : null}
                                </div>
                                <time
                                    className="nl-my-events__date nl-metadata"
                                    dateTime={event.updatedAt.toISOString()}
                                >
                                    {announcementDate(
                                        event.updatedAt.toISOString(),
                                        locale
                                    )}
                                </time>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="nl-body-secondary nl-muted">
                    {t("events.mine.empty")}
                </p>
            )}
        </PageContainer>
    );
}
