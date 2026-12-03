import PageContainer from "@/components/layout/page-container";
import type {
    PublicAnnouncement,
    PublicAnnouncementSummary,
} from "@/features/announcements/schemas/public-announcement-schema";
import PollWidget from "@/features/polls/components/poll-widget";
import { getPublicPoll } from "@/features/polls/server/poll-service";
import { getServerI18n } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/metadata/site";
import { getUser } from "@/lib/user";

import AnnouncementBanner from "./announcement-banner";
import AnnouncementBody from "./announcement-body";
import AnnouncementCategoryTag from "./announcement-category-tag";
import { announcementDate } from "./announcement-row";
import PostPager from "./post-pager";

export default async function AnnouncementDetail({
    announcement,
}: {
    announcement: PublicAnnouncement & {
        older: PublicAnnouncementSummary | null;
        newer: PublicAnnouncementSummary | null;
    };
}) {
    const { locale, t } = await getServerI18n();
    const user = await getUser();
    const poll = await getPublicPoll(
        { announcementId: announcement.id },
        locale,
        user?.id ?? null
    );
    return (
        <PageContainer width="reading" className="nl-announcements">
            <article className="nl-announcements__detail">
                {/* 이벤트 상세와 같은 머리 — 가운데 정렬, 분류 태그 → 제목 → 게시일 · 수정일 */}
                <header className="nl-announcements__heading">
                    <AnnouncementCategoryTag
                        category={announcement.category}
                        label={t(
                            `announcements.category.${announcement.category}`
                        )}
                    />
                    <h1 className="nl-page-title">{announcement.title}</h1>
                    <p className="nl-announcements__meta">
                        <span className="nl-post-meta__item">
                            {t("announcements.published")}{" "}
                            <time dateTime={announcement.publishedAt}>
                                {announcementDate(
                                    announcement.publishedAt,
                                    locale
                                )}
                            </time>
                        </span>
                        {announcement.modifiedAt ? (
                            <>
                                <span className="nl-post-meta__sep" aria-hidden>
                                    {" · "}
                                </span>
                                <span className="nl-post-meta__item">
                                    {t("announcements.updated")}{" "}
                                    <time dateTime={announcement.modifiedAt}>
                                        {announcementDate(
                                            announcement.modifiedAt,
                                            locale
                                        )}
                                    </time>
                                </span>
                            </>
                        ) : null}
                    </p>
                </header>
                <AnnouncementBanner
                    url={announcement.bannerUrl}
                    title={announcement.title}
                />
                <AnnouncementBody
                    content={announcement.content}
                    locale={locale}
                    siteUrl={SITE_URL}
                    externalLabel={t("shell.externalLink")}
                />
                {/* 글에 딸린 투표(2026-09-23 V2) — 본문 끝에 붙는다 */}
                {poll ? (
                    <PollWidget poll={poll} isAuthenticated={Boolean(user)} />
                ) : null}
                <PostPager
                    older={toPagerItem(announcement.older)}
                    newer={toPagerItem(announcement.newer)}
                    label={t("announcements.pager")}
                    olderLabel={t("announcements.older")}
                    newerLabel={t("announcements.newer")}
                    locale={locale}
                />
            </article>
        </PageContainer>
    );
}

function toPagerItem(item: PublicAnnouncementSummary | null) {
    return item
        ? {
              path: `/announcements/${item.slug}`,
              title: item.title,
              publishedAt: item.publishedAt,
          }
        : null;
}
