import "server-only";

import { Prisma } from "@prisma/client";
import { revalidatePath, unstable_cache, updateTag } from "next/cache";
import { cache } from "react";

import {
    adjacentEvents,
    canAuthorEdit,
    createEventFormSchema,
    eventDateEnd,
    eventDateStart,
    type EventFormValues,
    eventInputFromFormData,
    type EventStatus,
    groupPublicEvents,
    isEventBannerMissing,
    publicEvent,
} from "@/features/events/schemas/event-schema";
import {
    type PublishedPollSaveError,
    savePollWithPost,
    savePublishedPoll,
} from "@/features/polls/server/poll-service";
import {
    dispatchSocialAfterResponse,
    queueEventSocialRemoval,
} from "@/features/social/server/social-publish";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import {
    createImageUploadToken,
    deleteBlobIfOwned,
    hasInvalidBodyImage,
    isImageContentType,
    isValidImageBlob,
} from "@/lib/blob";
import { PUBLIC_DATA_REVALIDATE_SECONDS } from "@/lib/cache-policy";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import {
    createTranslator,
    getMessages,
    translatorFor,
} from "@/lib/i18n/messages";
import { type Locale, resolveLocale } from "@/lib/i18n/routing";
import { logServerError } from "@/lib/observability/server";
import getSession from "@/lib/session";
import {
    claimUploadTokenQuota,
    getUploadLimitMessage,
    releaseUploadTokenQuota,
} from "@/lib/upload-rate-limit";

type EventFieldName = Extract<keyof EventFormValues, string>;

const bannerPrefix = (userId: number) => `events/${userId}/banner`;

// 공개 전 글은 채보 초안과 같은 수까지 둡니다.
const EVENT_OPEN_LIMIT = 50;

export function invalidateEvents() {
    updateTag(CACHE_TAGS.events);
    revalidatePath("/events", "layout");
    revalidatePath("/admin/events", "layout");
}

const queryPublished = unstable_cache(
    async () =>
        db.communityEvent.findMany({
            where: { publishedAt: { not: null }, status: { not: "rejected" } },
            select: {
                id: true,
                status: true,
                publishedTitle: true,
                publishedContent: true,
                publishedStartsAt: true,
                publishedEndsAt: true,
                publishedBannerUrl: true,
                publishedAt: true,
                authorId: true,
                author: { select: { username: true } },
            },
        }),
    ["community-events-v2"],
    { tags: [CACHE_TAGS.events], revalidate: PUBLIC_DATA_REVALIDATE_SECONDS }
);

// 상세는 메타데이터, 본문, 작성자 확인이 같은 목록을 써서 한 요청에서 캐시를 한 번만 읽습니다.
const readPublished = cache(() => queryPublished());

/** 공개한 이벤트의 작성자인지 확인합니다. 작성자 번호는 화면에 내보내는 값에 싣지 않습니다. */
export async function isPublishedEventAuthor(userId: number, id: number) {
    return (await readPublished()).some(
        (record) => record.id === id && record.authorId === userId
    );
}

async function publishedEvents() {
    const now = new Date();
    // unstable_cache를 거치면 Date가 ISO 문자열로 돌아옵니다. 다시 Date로 바꿔 줍니다.
    const date = (value: Date | string | null) =>
        value === null ? null : new Date(value);
    return (await readPublished()).flatMap((record) => {
        const event = publicEvent(
            {
                ...record,
                publishedStartsAt: date(record.publishedStartsAt),
                publishedEndsAt: date(record.publishedEndsAt),
                publishedAt: date(record.publishedAt),
            },
            now
        );
        return event
            ? [{ ...event, authorName: record.author.username ?? null }]
            : [];
    });
}
export type PublicEventItem = Awaited<
    ReturnType<typeof publishedEvents>
>[number];

export async function getEventBoard() {
    return groupPublicEvents(await publishedEvents()) as Record<
        "live" | "upcoming" | "ended",
        PublicEventItem[]
    >;
}
// 사이트맵에는 공개판이 있는 글을 전부 싣습니다(진행 중, 예정, 종료). 마지막 수정은 공개판이 마지막으로 바뀐 때입니다
// (승인 상태면 마지막 검토 시각을 쓰고, 고친 판을 검토 중이면 그 전 공개 시각을 알 수 없어서 처음 공개 시각을 씁니다).
export async function getSitemapEvents() {
    const rows = await db.communityEvent.findMany({
        where: { publishedAt: { not: null }, status: { not: "rejected" } },
        select: { id: true, status: true, publishedAt: true, reviewedAt: true },
    });
    return rows.map((row) => ({
        id: row.id,
        lastModified:
            row.status === "approved" && row.reviewedAt
                ? row.reviewedAt
                : row.publishedAt!,
    }));
}

// 홈에는 진행 중 가운데 끝나는 순으로 2개를 보입니다. 이벤트 조회가 실패해도 홈은 그대로 뜨고 실패는 빈 목록과 따로 알립니다.
export async function getHomeLiveEvents(): Promise<
    { status: "ready"; events: PublicEventItem[] } | { status: "error" }
> {
    try {
        return {
            status: "ready",
            events: (await getEventBoard()).live.slice(0, 2),
        };
    } catch (error) {
        logServerError(error, {
            event: "events.home.failed",
            routePath: "/",
            routeType: "page",
        });
        return { status: "error" };
    }
}
export async function getPublicEventDetail(id: number) {
    const events = await publishedEvents();
    const event = events.find((item) => item.id === id);
    if (!event) return null;
    return { ...event, ...adjacentEvents(events, id) };
}

/** 이벤트 글쓰기와 내 글을 임시로 닫습니다. 다시 열 때 true로 바꿉니다. */
export const EVENT_WRITING_OPEN = false;

// 쓸 수 있는 사람은 로그인했고 기록을 한 번 이상 동기화한 사람입니다.
export async function getEventWriter() {
    const session = await getSession();
    if (!session.id) return { userId: null, eligible: false } as const;
    const synced = await db.dataSync.findFirst({
        where: { userId: session.id, status: "completed" },
        select: { id: true },
    });
    return { userId: session.id, eligible: Boolean(synced) } as const;
}

export async function getMyEvents(userId: number) {
    return db.communityEvent.findMany({
        where: { authorId: userId },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        select: {
            id: true,
            status: true,
            title: true,
            updatedAt: true,
            publishedAt: true,
        },
    });
}

export async function getOwnEvent(userId: number, id: number) {
    return db.communityEvent.findFirst({
        where: { id, authorId: userId },
        select: {
            id: true,
            status: true,
            title: true,
            content: true,
            startsAt: true,
            endsAt: true,
            bannerUrl: true,
            publishedAt: true,
            reviewNote: true,
            submittedAt: true,
        },
    });
}

function localeFrom(formData: FormData): Locale {
    const value = String(formData.get("locale") ?? "");
    return resolveLocale(value);
}

// 임시저장과 게시 요청은 한 액션입니다. 게시 요청이면 검토 대기로, 아니면 임시저장으로 처리합니다.
// 공개판은 건드리지 않습니다(승인 때만 바뀝니다).
// 투표 저장이 막힌 이유를 담는 화면 문구 키입니다.
class PollSaveAbort extends Error {
    constructor(readonly reason: PublishedPollSaveError) {
        super(reason);
    }
}
const POLL_SAVE_MESSAGE_KEYS = {
    invalid: "poll.error.invalid",
    locked: "poll.error.locked",
    published: "poll.error.published",
    closed: "poll.error.closed",
    question: "poll.error.question",
    options: "poll.error.options",
    duplicate: "poll.error.duplicate",
    maxChoices: "poll.error.maxChoices",
    closesAt: "poll.error.closesAt",
} as const satisfies Record<PublishedPollSaveError, string>;

export async function saveEvent(
    formData: FormData
): Promise<ActionResult<{ id: number }, EventFieldName>> {
    const t = createTranslator(getMessages(localeFrom(formData)));
    const writer = await getEventWriter();
    if (!writer.userId)
        return { success: false, message: t("events.loginRequired") };
    if (!writer.eligible)
        return { success: false, message: t("events.lock.record") };
    const parsed = createEventFormSchema(t).safeParse(
        eventInputFromFormData(formData)
    );
    if (!parsed.success)
        return actionValidationFailure(parsed.error, {
            message: t("events.checkInput"),
            alwaysIncludeFieldErrors: true,
        });
    const idValue = Number(formData.get("id"));
    const id = Number.isSafeInteger(idValue) && idValue > 0 ? idValue : null;
    const submit = formData.get("submit") === "true";
    const existing = id ? await getOwnEvent(writer.userId, id) : null;
    if (id && !existing)
        return { success: false, message: t("events.notFound") };
    if (existing && !canAuthorEdit(existing.status))
        return { success: false, message: t("events.rejected.body") };
    if (!existing) {
        const open = await db.communityEvent.count({
            where: {
                authorId: writer.userId,
                publishedAt: null,
                status: { not: "rejected" },
            },
        });
        if (open >= EVENT_OPEN_LIMIT)
            return {
                success: false,
                message: t("events.limit", { count: EVENT_OPEN_LIMIT }),
            };
    }

    const bannerUrl = parsed.data.bannerUrl || null;
    if (isEventBannerMissing(parsed.data.bannerUrl, submit))
        return {
            success: false,
            message: t("events.bannerRequired"),
            fieldErrors: { bannerUrl: [t("events.bannerRequired")] },
        };
    if (
        bannerUrl &&
        bannerUrl !== existing?.bannerUrl &&
        !(await isValidImageBlob(bannerUrl, bannerPrefix(writer.userId)))
    )
        return {
            success: false,
            message: t("events.invalidBanner"),
            fieldErrors: { bannerUrl: [t("events.invalidBanner")] },
        };
    if (await hasInvalidBodyImage(parsed.data.content, existing?.content))
        return { success: false, message: t("events.invalidImage") };

    const now = new Date();
    const data = {
        title: parsed.data.title,
        content: parsed.data.content,
        startsAt: eventDateStart(parsed.data.startDate),
        endsAt: eventDateEnd(parsed.data.endDate),
        bannerUrl,
        // 임시저장은 수정 요청 상태를 그대로 둡니다. 사유는 다시 요청할 때까지 편집 화면 맨 위에 남습니다.
        status: (submit
            ? "pending"
            : existing?.status === "changes_requested"
              ? "changes_requested"
              : "draft") as EventStatus,
        ...(submit ? { submittedAt: now } : {}),
    };
    try {
        const quota = await claimUploadTokenQuota(writer.userId, "event-save");
        if (!quota.allowed)
            return { success: false, message: t("common.tooManyRequests") };
        // 글과 투표를 한 번에 저장합니다. 투표가 규칙에 막히면 글 저장도 되돌립니다.
        const saved = await db.$transaction(async (tx) => {
            // 앞서 읽은 뒤에 반려됐으면 행을 찾지 못해서 대기로 되돌리지 않습니다.
            const row = existing
                ? await tx.communityEvent.update({
                      where: { id: existing.id, status: { not: "rejected" } },
                      data,
                      select: { id: true, publishedAt: true },
                  })
                : await tx.communityEvent.create({
                      data: { ...data, authorId: writer.userId },
                      select: { id: true, publishedAt: true },
                  });
            // 공개판이 있으면 투표는 이미 공개 화면에 나가 있습니다. 검토 없이 바뀌지 않게 마감 날짜만 받습니다.
            // 공개 여부는 이 트랜잭션에서 고친 행으로 봅니다. 앞서 읽은 뒤에 승인됐어도 막습니다.
            const save = row.publishedAt ? savePublishedPoll : savePollWithPost;
            const failed = await save(
                tx,
                { eventId: row.id },
                parsed.data.poll ?? null,
                now
            );
            if (failed) throw new PollSaveAbort(failed);
            return row;
        });
        // 바꾼 배너의 옛 파일은 작성자 폴더의 파일이고 공개판이 쓰고 있지 않을 때만 지웁니다
        // (deleteBlobIfOwned는 저장소 안 파일이면 무엇이든 지우므로 폴더를 먼저 확인합니다).
        if (
            existing?.bannerUrl &&
            existing.bannerUrl !== bannerUrl &&
            (await isValidImageBlob(
                existing.bannerUrl,
                bannerPrefix(writer.userId)
            ))
        ) {
            const inUse = await db.communityEvent.count({
                where: { publishedBannerUrl: existing.bannerUrl },
            });
            if (!inUse) await deleteBlobIfOwned(existing.bannerUrl);
        }
        invalidateEvents();
        return {
            success: true,
            message: submit ? t("events.submitted") : t("events.saved"),
            id: saved.id,
        };
    } catch (error) {
        if (error instanceof PollSaveAbort)
            return {
                success: false,
                message: t(POLL_SAVE_MESSAGE_KEYS[error.reason]),
            };
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2025"
        )
            return { success: false, message: t("events.rejected.body") };
        logServerError(error, {
            event: "events.save.failed",
            routePath: "/events",
            routeType: "action",
        });
        if (bannerUrl && bannerUrl !== existing?.bannerUrl)
            await deleteBlobIfOwned(bannerUrl).catch(() => null);
        return { success: false, message: t("events.saveFailed") };
    }
}

async function requestEventUpload(
    kind: "banner" | "image",
    contentType: string,
    requestedLocale?: string
): Promise<ActionResult<{ pathname: string; token: string }>> {
    const locale = resolveLocale(requestedLocale);
    const t = createTranslator(getMessages(locale));
    const writer = await getEventWriter();
    if (!writer.userId)
        return { success: false, message: t("events.loginRequired") };
    if (!writer.eligible)
        return { success: false, message: t("events.lock.record") };
    if (!isImageContentType(contentType))
        return { success: false, message: t("events.invalidImage") };
    let grantId: number | null = null;
    try {
        const quota = await claimUploadTokenQuota(
            writer.userId,
            kind === "banner" ? "event-banner" : "event-image"
        );
        if (!quota.allowed)
            return { success: false, message: getUploadLimitMessage(locale) };
        grantId = quota.grantId;
        const upload = await createImageUploadToken(
            kind === "banner"
                ? bannerPrefix(writer.userId)
                : `events/${writer.userId}/image`,
            contentType
        );
        if (!upload) throw new Error("invalid image type");
        return { success: true, message: "", ...upload };
    } catch (error) {
        logServerError(error, {
            event: `events.${kind}-upload.request.failed`,
            routePath: "/events",
            routeType: "action",
        });
        if (grantId !== null)
            await releaseUploadTokenQuota(writer.userId, grantId).catch(
                () => null
            );
        return { success: false, message: t("events.uploadFailed") };
    }
}

export async function requestEventBannerUpload(
    contentType: string,
    requestedLocale?: string
) {
    return requestEventUpload("banner", contentType, requestedLocale);
}
// 본문 이미지는 대표 이미지와 같은 규칙과 한도를 쓰고 폴더만 events/{작성자}/image입니다.
export async function requestEventImageUpload(
    contentType: string,
    requestedLocale?: string
) {
    return requestEventUpload("image", contentType, requestedLocale);
}

// 저장하지 않고 버린 새 배너는 내 폴더의 파일이고 어떤 글도 쓰지 않을 때만 지웁니다.
export async function discardEventBanner(url: string) {
    const writer = await getEventWriter();
    if (!writer.userId || !url) return;
    if (!(await isValidImageBlob(url, bannerPrefix(writer.userId)))) return;
    const inUse = await db.communityEvent.count({
        where: { OR: [{ bannerUrl: url }, { publishedBannerUrl: url }] },
    });
    if (!inUse) await deleteBlobIfOwned(url);
}

// 작성자 삭제는 상태와 관계없이 자기 글을 지웁니다. 공개 중이면 목록과 홈에서도 바로 사라집니다.
// 배너 파일은 작성자 폴더의 파일이고 다른 글이 쓰지 않을 때만 함께 지웁니다.
export async function deleteOwnEvent(
    id: number,
    requestedLocale?: string
): Promise<ActionResult> {
    const t = translatorFor(requestedLocale);
    const session = await getSession();
    if (!session.id)
        return { success: false, message: t("events.loginRequired") };
    if (!Number.isSafeInteger(id) || id < 1)
        return { success: false, message: t("events.notFound") };
    const event = await db.communityEvent.findFirst({
        where: { id, authorId: session.id },
        select: { bannerUrl: true, publishedBannerUrl: true },
    });
    if (!event) return { success: false, message: t("events.notFound") };
    try {
        await db.$transaction(async (tx) => {
            await tx.communityEvent.delete({ where: { id } });
            await queueEventSocialRemoval(tx, id);
        });
        const files = [
            ...new Set([event.bannerUrl, event.publishedBannerUrl]),
        ].filter((url): url is string => Boolean(url));
        for (const url of files) {
            if (!(await isValidImageBlob(url, bannerPrefix(session.id))))
                continue;
            const inUse = await db.communityEvent.count({
                where: {
                    OR: [{ bannerUrl: url }, { publishedBannerUrl: url }],
                },
            });
            if (!inUse) await deleteBlobIfOwned(url);
        }
        invalidateEvents();
        dispatchSocialAfterResponse();
        return { success: true, message: t("events.delete.done") };
    } catch (error) {
        logServerError(error, {
            event: "events.delete.failed",
            routePath: "/events",
            routeType: "action",
        });
        return { success: false, message: t("events.delete.failed") };
    }
}
