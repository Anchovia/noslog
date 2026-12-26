import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PostDetailLoading } from "@/features/announcements/components/news-loading";
import EventDetail from "@/features/events/components/event-detail";
import {
    getOwnEvent,
    getPublicEventDetail,
    isPublishedEventAuthor,
} from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { markdownExcerpt } from "@/lib/metadata/excerpt";
import { createPageMetadata } from "@/lib/metadata/site";
import getSession from "@/lib/session";

type Params = Promise<{ id: string }>;
function parseId(value: string) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 && String(id) === value
        ? id
        : null;
}
export async function generateMetadata({
    params,
}: {
    params: Params;
}): Promise<Metadata> {
    const [{ locale }, { id }] = await Promise.all([getServerI18n(), params]);
    const eventId = parseId(id);
    const event = eventId ? await getPublicEventDetail(eventId) : null;
    if (!event) notFound();
    return createPageMetadata({
        title: event.title,
        description: markdownExcerpt(event.content) ?? event.title,
        path: localizePath(`/events/${event.id}`, locale),
    });
}
// 하위 라우트(edit)에 상세 틀이 번지지 않게 loading.tsx 대신 이 페이지 안에서만 Suspense로 감쌉니다.
export default function EventPage({ params }: { params: Params }) {
    return (
        <Suspense fallback={<PostDetailLoading kind="events" />}>
            <EventContent params={params} />
        </Suspense>
    );
}
async function EventContent({ params }: { params: Params }) {
    const { id } = await params;
    const eventId = parseId(id);
    const event = eventId ? await getPublicEventDetail(eventId) : null;
    if (!event) notFound();
    // 내 글인지만 봅니다. 작성 자격(동기화 기록)은 여기서 쓰지 않아 조회하지 않습니다.
    // 작성자가 아니면 캐시한 목록으로 끝내고, 작성자만 작성 중인 판을 읽습니다.
    const session = await getSession();
    const own =
        session.id && (await isPublishedEventAuthor(session.id, event.id))
            ? await getOwnEvent(session.id, event.id)
            : null;
    return (
        <EventDetail
            event={event}
            own={
                own
                    ? {
                          // 공개판과 다른 작성 중인 판이 있으면 공개 상태가 아닌 채로 고치는 중입니다.
                          editing: own.status !== "approved",
                      }
                    : null
            }
        />
    );
}
