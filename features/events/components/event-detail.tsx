import PageContainer from "@/components/layout/page-container";
import ButtonLink from "@/components/ui/button-link";
import { StatusMessage } from "@/components/ui/status-message";
import AnnouncementBody from "@/features/announcements/components/announcement-body";
import PostPager from "@/features/announcements/components/post-pager";
import type { PublicEventItem } from "@/features/events/server/event-service";
import PollWidget from "@/features/polls/components/poll-widget";
import { getPublicPoll } from "@/features/polls/server/poll-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/metadata/site";
import { getUser } from "@/lib/user";

import { EventBanner, eventPeriod, EventStatusTag } from "./event-parts";

// 이벤트 상세는 공지 상세와 같은 문법(상태, 기간 한 줄, 제목)에 대표 이미지와 본문(공지 렌더러)을 더합니다.
export default async function EventDetail({
    event,
    own,
}: {
    event: PublicEventItem & {
        older: PublicEventItem | null;
        newer: PublicEventItem | null;
    };
    /** 작성자가 보는 중이면 공개판과 다른 고친 판이 있을 때 안내와 고치기 링크를 보여 줍니다. */
    own: { editing: boolean } | null;
}) {
    const [{ locale, t }, user] = await Promise.all([
        getServerI18n(),
        getUser(),
    ]);
    const poll = await getPublicPoll(
        { eventId: event.id },
        locale,
        user?.id ?? null
    );
    return (
        <PageContainer width="reading" className="nl-events">
            <article className="nl-events__detail">
                {own?.editing ? (
                    <StatusMessage
                        severity="info"
                        title={t("events.reviewingEdit.title")}
                        description={t("events.reviewingEdit.body")}
                    />
                ) : null}
                <header className="nl-events__heading">
                    <EventStatusTag
                        status={event.phase}
                        label={t(`events.phase.${event.phase}`)}
                    />
                    <h1 className="nl-page-title">{event.title}</h1>
                    <p className="nl-events__meta">
                        {event.authorName ? (
                            <>
                                <span className="nl-post-meta__item">
                                    {t("events.author", {
                                        name: event.authorName,
                                    })}
                                </span>
                                <span className="nl-post-meta__sep" aria-hidden>
                                    {" · "}
                                </span>
                            </>
                        ) : null}
                        <span className="nl-post-meta__item">
                            {eventPeriod(event.startsAt, event.endsAt, locale)}
                        </span>
                    </p>
                </header>
                {event.bannerUrl ? (
                    <EventBanner
                        src={event.bannerUrl}
                        sizes="(min-width: 800px) 768px, 100vw"
                        priority
                    />
                ) : null}
                <AnnouncementBody
                    content={event.content}
                    locale={locale}
                    siteUrl={SITE_URL}
                    externalLabel={t("shell.externalLink")}
                />
                {/* 글에 딸린 투표입니다. */}
                {poll ? (
                    <PollWidget poll={poll} isAuthenticated={Boolean(user)} />
                ) : null}
                {own ? (
                    <ButtonLink
                        href={localizePath(`/events/${event.id}/edit`, locale)}
                        variant="secondary"
                    >
                        {t("events.editor.edit")}
                    </ButtonLink>
                ) : null}
                <PostPager
                    older={toPagerItem(event.older)}
                    newer={toPagerItem(event.newer)}
                    label={t("events.pager")}
                    olderLabel={t("announcements.older")}
                    newerLabel={t("announcements.newer")}
                    locale={locale}
                />
            </article>
        </PageContainer>
    );
}

function toPagerItem(item: PublicEventItem | null) {
    return item
        ? {
              path: `/events/${item.id}`,
              title: item.title,
              publishedAt: item.publishedAt,
          }
        : null;
}
