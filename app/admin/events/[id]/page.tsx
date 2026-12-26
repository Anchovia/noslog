import { notFound } from "next/navigation";

import { AdminCrumb } from "@/components/admin/admin-nav";
import PageContainer, { PageHeading } from "@/components/layout/page-container";
import BackLink from "@/components/ui/back-link";
import { StatusMessage } from "@/components/ui/status-message";
import AnnouncementBody from "@/features/announcements/components/announcement-body";
import EventReviewForm from "@/features/events/components/event-review-form";
import {
    EventBanner,
    eventPeriod,
} from "@/features/events/components/event-parts";
import { getAdminEvent } from "@/features/events/server/event-admin-service";
import { pickLocaleText } from "@/features/polls/schemas/poll-schema";
import { getPollInput } from "@/features/polls/server/poll-service";
import { SITE_URL } from "@/lib/metadata/site";
import { requireAdmin } from "@/lib/admin";

const LABELS = {
    draft: "임시저장",
    pending: "검토 대기",
    changes_requested: "수정 요청",
    approved: "공개",
    rejected: "반려",
} as const;
const dateFormat = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
});

// 이벤트 한 건을 검토합니다. 작성 중인 판을 공개 화면 렌더러로 그대로 보고, 아래에서 승인, 수정 요청, 반려를 합니다.
export default async function AdminEventPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    await requireAdmin();
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id < 1) notFound();
    // 투표는 글의 작성판과 공개판과 따로 한 벌만 저장됩니다. 검토할 때 지금 저장된 투표를 함께 봅니다.
    const [event, poll] = await Promise.all([
        getAdminEvent(id),
        getPollInput({ eventId: id }),
    ]);
    if (!event) notFound();
    const editingPublished =
        event.publishedAt !== null && event.status !== "approved";
    return (
        <PageContainer width="reading">
            <AdminCrumb>{event.title}</AdminCrumb>
            <BackLink href="/admin/events">이벤트</BackLink>
            <PageHeading
                title={event.title}
                description={[
                    LABELS[event.status],
                    event.author.username ?? `#${event.author.id}`,
                    `기간 ${eventPeriod(event.startsAt.toISOString(), event.endsAt.toISOString(), "ko")}`,
                    event.submittedAt
                        ? `요청 ${dateFormat.format(event.submittedAt)}`
                        : null,
                ]
                    .filter(Boolean)
                    .join(" · ")}
            />
            {editingPublished ? (
                <StatusMessage
                    tone="boxed"
                    severity="info"
                    title="공개 중인 글을 고친 판입니다"
                    description="승인하면 공개판이 이 내용으로 바뀝니다. 수정 요청하면 지금 공개판이 그대로 남고, 반려하면 글 전체가 내려갑니다."
                />
            ) : null}
            {event.reviewNote ? (
                <StatusMessage
                    tone="boxed"
                    severity="warning"
                    title={`지난 검토 사유${event.reviewedBy?.username ? ` · ${event.reviewedBy.username}` : ""}`}
                    description={event.reviewNote}
                />
            ) : null}
            {event.bannerUrl ? (
                <EventBanner src={event.bannerUrl} sizes="768px" />
            ) : null}
            <AnnouncementBody
                content={event.content}
                locale="ko"
                siteUrl={SITE_URL}
                externalLabel="외부 링크"
            />
            {poll ? (
                <section className="flex flex-col gap-nl-8">
                    <h2 className="nl-component-title">투표</h2>
                    <p className="nl-body-secondary">
                        {pickLocaleText(poll.input.question, "ko")}
                    </p>
                    <ol className="nl-body-secondary nl-muted">
                        {poll.input.options.map((option, index) => (
                            <li key={option.id ?? index}>
                                {pickLocaleText(option.text, "ko")}
                            </li>
                        ))}
                    </ol>
                </section>
            ) : null}
            {event.status === "pending" ? (
                <EventReviewForm
                    id={event.id}
                    updatedAt={event.updatedAt.toISOString()}
                />
            ) : (
                <p className="nl-body-secondary nl-muted">
                    검토 대기인 글만 처리할 수 있습니다.
                </p>
            )}
        </PageContainer>
    );
}
