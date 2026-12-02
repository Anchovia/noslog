import PageContainer, { PageHeading } from "@/components/layout/page-container";
import { StatusMessage } from "@/components/ui/status-message";
import {
    eventDateInput,
    type EventStatus,
} from "@/features/events/schemas/event-schema";
import type { getOwnEvent } from "@/features/events/server/event-service";
import { getPollInput } from "@/features/polls/server/poll-service";
import { getServerI18n } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/metadata/site";

import EventDeleteButton from "./event-delete-button";
import EventEditor from "./event-editor";

type OwnEvent = NonNullable<Awaited<ReturnType<typeof getOwnEvent>>>;
const WEEK_MS = 6 * 24 * 60 * 60 * 1000;

// 글쓰기 · 고치기 페이지 — 수정 요청 · 반려 사유는 편집 화면 맨 위(2026-09-18 결정 2)
export default async function EventEditorPage({
    event,
    eligible,
}: {
    event: OwnEvent | null;
    eligible: boolean;
}) {
    const { t } = await getServerI18n();
    const saved = event ? await getPollInput({ eventId: event.id }) : null;
    const poll = saved ? { input: saved.input, votes: saved.votes } : null;
    const status = event?.status as EventStatus | undefined;
    const today = new Date();
    const values = event
        ? {
              title: event.title,
              content: event.content,
              startDate: eventDateInput(event.startsAt),
              endDate: eventDateInput(event.endsAt, true),
              bannerUrl: event.bannerUrl ?? "",
          }
        : {
              title: "",
              content: "",
              startDate: eventDateInput(today),
              endDate: eventDateInput(new Date(today.getTime() + WEEK_MS)),
              bannerUrl: "",
          };
    const showNote =
        event?.reviewNote &&
        (status === "changes_requested" || status === "rejected");
    if (status !== "rejected" && eligible) {
        return (
            <div className="nl-events nl-event-shell">
                {showNote ? (
                    <div className="nl-event-shell__note">
                        <StatusMessage
                            severity="info"
                            title={t("events.changes.title")}
                            description={event?.reviewNote}
                        />
                    </div>
                ) : null}
                <EventEditor
                    event={{
                        id: event?.id,
                        values,
                        submittedBefore: Boolean(event?.submittedAt),
                        isPublic: Boolean(event?.publishedAt),
                        poll,
                    }}
                    siteUrl={SITE_URL}
                />
            </div>
        );
    }
    return (
        <PageContainer width="reading" className="nl-events">
            <PageHeading
                title={event ? t("events.editor.edit") : t("events.editor.new")}
            />
            {showNote && status === "rejected" ? (
                <StatusMessage
                    severity="danger"
                    title={t("events.rejected.title")}
                    description={event?.reviewNote}
                />
            ) : null}
            {status === "rejected" && event ? (
                <div className="nl-events__rejected">
                    <p className="nl-body nl-muted">
                        {t("events.rejected.body")}
                    </p>
                    {/* 반려된 글은 고칠 수 없으니 남는 동작은 삭제 하나 */}
                    <EventDeleteButton
                        id={event.id}
                        title={event.title}
                        isPublic={false}
                    />
                </div>
            ) : (
                <p className="nl-body nl-muted">{t("events.lock.record")}</p>
            )}
        </PageContainer>
    );
}
