import { redirect } from "next/navigation";

import MyEvents from "@/features/events/components/my-events";
import type { EventStatus } from "@/features/events/schemas/event-schema";
import {
    EVENT_WRITING_OPEN,
    getEventWriter,
    getMyEvents,
} from "@/features/events/server/event-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

const STATUSES: readonly EventStatus[] = [
    "approved",
    "pending",
    "changes_requested",
    "rejected",
    "draft",
];

export const metadata = { robots: { index: false, follow: false } };

export default async function MyEventsPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string; q?: string }>;
}) {
    const [{ locale }, writer] = await Promise.all([
        getServerI18n(),
        // 글쓰기가 닫힌 동안에는 아래에서 돌려보내므로 자격을 조회하지 않습니다.
        EVENT_WRITING_OPEN
            ? getEventWriter()
            : ({ userId: null, eligible: false } as const),
    ]);
    if (!EVENT_WRITING_OPEN || !writer.userId)
        redirect(localizePath("/events", locale));
    const { status, q } = await searchParams;
    const filter = STATUSES.find((item) => item === status) ?? null;
    return (
        <MyEvents
            events={await getMyEvents(writer.userId)}
            filter={filter}
            search={(q ?? "").trim().slice(0, 100)}
        />
    );
}
