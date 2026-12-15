import "server-only";

import type { Prisma } from "@prisma/client";
import { after } from "next/server";

import {
    dispatchSocialOutbox,
    enqueueSocialPublish,
    enqueueSocialRemoval,
} from "@/features/social/server/social-outbox";
import { logServerError } from "@/lib/observability/server";

/** 공지를 저장한 같은 트랜잭션 안에서 부릅니다. 공개 상태면 올리기와 고치기 줄을, 아니면 내리기 줄을 넣습니다. */
export async function queueAnnouncementSocial(
    tx: Prisma.TransactionClient,
    id: number
) {
    const announcement = await tx.announcement.findUnique({
        where: { id },
        select: {
            isPublished: true,
            publicSlug: true,
            translations: {
                select: {
                    locale: true,
                    title: true,
                    content: true,
                    bannerUrl: true,
                },
            },
        },
    });
    if (!announcement) return;
    const sourceId = String(id);
    const ko = announcement.translations.find((row) => row.locale === "ko");
    // 공개 목록은 공개 주소(publicSlug)가 있는 공지만 셉니다. 주소가 없으면 링크가 갈 곳이 없습니다.
    if (!announcement.isPublished || !announcement.publicSlug || !ko) {
        await enqueueSocialRemoval(tx, "announcement", sourceId);
        return;
    }
    const title = (locale: "ja" | "en") =>
        announcement.translations.find((row) => row.locale === locale)?.title ||
        ko.title;
    await enqueueSocialPublish(tx, "announcement", sourceId, {
        kind: "announcement",
        slug: announcement.publicSlug,
        ko: {
            title: ko.title,
            content: ko.content,
            bannerUrl: ko.bannerUrl,
        },
        ja: { title: title("ja") },
        en: { title: title("en") },
    });
}

export function queueAnnouncementSocialRemoval(
    tx: Prisma.TransactionClient,
    id: number
) {
    return enqueueSocialRemoval(tx, "announcement", String(id));
}

/** 이벤트 검토 결과를 저장한 같은 트랜잭션 안에서 부릅니다. 공개판이 있으면 올리기와 고치기 줄을, 없으면(반려) 내리기 줄을 넣습니다. */
export async function queueEventSocial(
    tx: Prisma.TransactionClient,
    id: number
) {
    const event = await tx.communityEvent.findUnique({
        where: { id },
        select: {
            publishedAt: true,
            publishedTitle: true,
            publishedContent: true,
            publishedBannerUrl: true,
        },
    });
    if (!event) return;
    const sourceId = String(id);
    if (
        !event.publishedAt ||
        !event.publishedTitle ||
        event.publishedContent === null
    ) {
        await enqueueSocialRemoval(tx, "event", sourceId);
        return;
    }
    await enqueueSocialPublish(tx, "event", sourceId, {
        kind: "event",
        id,
        title: event.publishedTitle,
        content: event.publishedContent,
        bannerUrl: event.publishedBannerUrl,
    });
}

export function queueEventSocialRemoval(
    tx: Prisma.TransactionClient,
    id: number
) {
    return enqueueSocialRemoval(tx, "event", String(id));
}

/** 공식 NOSTALGIA X의 새 글 하나를 처리합니다. 디스코드에는 링크를 보내고 X에서는 리포스트합니다. */
export function queueOfficialXSocial(
    tx: Prisma.TransactionClient,
    post: { id: string; url: string }
) {
    return enqueueSocialPublish(tx, "official_x", post.id, {
        kind: "official_x",
        postId: post.id,
        url: post.url,
    });
}

/** 저장이 끝난 뒤 바로 한 번 보내 봅니다. 실패한 줄은 cron이 다시 보냅니다. */
export function dispatchSocialAfterResponse() {
    after(() =>
        dispatchSocialOutbox().catch((error: unknown) => {
            logServerError(error, { event: "social_outbox_dispatch" });
        })
    );
}
