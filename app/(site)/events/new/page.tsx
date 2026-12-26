import { redirect } from "next/navigation";

import EventEditorPage from "@/features/events/components/event-editor-page";
import {
    EVENT_WRITING_OPEN,
    getEventWriter,
} from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

export async function generateMetadata() {
    const { locale, t } = await getServerI18n();
    return {
        ...createPageMetadata({
            title: t("events.editor.new"),
            path: localizePath("/events/new", locale),
        }),
        robots: { index: false, follow: false },
    };
}
export default async function NewEventPage() {
    const [{ locale }, writer] = await Promise.all([
        getServerI18n(),
        // 글쓰기가 닫힌 동안에는 아래에서 돌려보내므로 자격을 조회하지 않습니다.
        EVENT_WRITING_OPEN
            ? getEventWriter()
            : ({ userId: null, eligible: false } as const),
    ]);
    if (!EVENT_WRITING_OPEN || !writer.userId)
        redirect(localizePath("/events", locale));
    return <EventEditorPage event={null} eligible={writer.eligible} />;
}
