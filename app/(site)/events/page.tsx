import { redirect } from "next/navigation";
import { Suspense } from "react";

import { EventBoardLoading } from "@/features/announcements/components/news-loading";
import EventBoard from "@/features/events/components/event-board";
import { eventPhaseFromQuery } from "@/features/events/schemas/event-schema";
import {
    EVENT_WRITING_OPEN,
    getEventBoard,
    getEventWriter,
} from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

type Search = Promise<{ tab?: string; q?: string }>;
export async function generateMetadata() {
    const { locale, t } = await getServerI18n();
    return createPageMetadata({
        title: `${t("news.title")} · ${t("events.title")}`,
        description: t("events.metaDescription"),
        path: localizePath("/events", locale),
    });
}
// 하위 라우트(mine, new, edit)에 목록 틀이 번지지 않게 loading.tsx 대신 이 페이지 안에서만 Suspense로 감쌉니다.
export default function EventsPage({ searchParams }: { searchParams: Search }) {
    return (
        <Suspense fallback={<EventBoardLoading />}>
            <EventsContent searchParams={searchParams} />
        </Suspense>
    );
}
async function EventsContent({ searchParams }: { searchParams: Search }) {
    const [{ locale }, query] = await Promise.all([
        getServerI18n(),
        searchParams,
    ]);
    const phase = eventPhaseFromQuery(query.tab);
    if (!phase || query.tab === "live")
        redirect(localizePath("/events", locale));
    const [board, writer] = await Promise.all([
        getEventBoard(),
        // 글쓰기가 닫힌 동안에는 목록에 쓸 곳이 없어 자격을 조회하지 않습니다.
        EVENT_WRITING_OPEN
            ? getEventWriter()
            : ({ userId: null, eligible: false } as const),
    ]);
    return (
        <EventBoard
            phase={phase}
            board={board}
            writer={writer}
            search={(query.q ?? "").trim().slice(0, 100)}
        />
    );
}
