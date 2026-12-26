import { notFound, redirect } from "next/navigation";

import EventEditorPage from "@/features/events/components/event-editor-page";
import {
    EVENT_WRITING_OPEN,
    getEventWriter,
    getOwnEvent,
} from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

export const metadata = { robots: { index: false, follow: false } };

export default async function EditEventPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const [{ locale }, { id }, writer] = await Promise.all([
        getServerI18n(),
        params,
        // 글쓰기가 닫힌 동안에는 아래에서 돌려보내므로 자격을 조회하지 않습니다.
        EVENT_WRITING_OPEN
            ? getEventWriter()
            : ({ userId: null, eligible: false } as const),
    ]);
    if (!EVENT_WRITING_OPEN || !writer.userId)
        redirect(localizePath("/events", locale));
    const eventId = Number(id);
    if (!Number.isSafeInteger(eventId) || eventId < 1) notFound();
    const event = await getOwnEvent(writer.userId, eventId);
    if (!event) notFound();
    return <EventEditorPage event={event} eligible={writer.eligible} />;
}
