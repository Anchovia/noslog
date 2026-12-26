import { getAdminAnnouncement } from "@/features/announcements/server/announcement-admin-data";
import { notFound } from "next/navigation";
import { getPollInput } from "@/features/polls/server/poll-service";

import { AdminCrumb } from "@/components/admin/admin-nav";
import BackLink from "@/components/ui/back-link";
import PageContainer, { PageHeading } from "@/components/layout/page-container";
import AnnouncementEditor, {
    type AnnouncementEditorData,
} from "@/features/announcements/components/announcement-editor";
import {
    ANNOUNCEMENT_LOCALES,
    announcementIdSchema,
    toDateTimeLocalValue,
} from "@/features/announcements/schemas/announcement-schema";
import { SITE_URL } from "@/lib/metadata/site";
import { requireAdmin } from "@/lib/admin";

// 관리자 화면의 시각은 서버 시간대와 무관하게 한국 시간으로 보여 줍니다.
const dateFormat = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
});

export default async function EditAnnouncementPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    await requireAdmin();
    const parsed = announcementIdSchema.safeParse((await params).id);
    if (!parsed.success) notFound();
    const [announcement, poll] = await Promise.all([
        getAdminAnnouncement(parsed.data),
        getPollInput({ announcementId: parsed.data }),
    ]);
    if (!announcement) notFound();

    // 다국어 모델 이전에 만든 공지는 legacy 제목과 본문을 한국어 초안으로 끌어옵니다.
    const translations = Object.fromEntries(
        ANNOUNCEMENT_LOCALES.map((locale) => {
            const row = announcement.translations.find(
                (item) => item.locale === locale
            );
            return [
                locale,
                row
                    ? {
                          title: row.title,
                          content: row.content,
                          bannerUrl: row.bannerUrl ?? "",
                      }
                    : { title: "", content: "", bannerUrl: "" },
            ];
        })
    ) as AnnouncementEditorData["translations"];

    const data: AnnouncementEditorData = {
        id: announcement.id,
        publicSlug: announcement.publicSlug ?? "",
        placement: announcement.placement,
        category: announcement.category,
        priority: announcement.priority,
        activeFrom: toDateTimeLocalValue(announcement.activeFrom),
        expiresAt: toDateTimeLocalValue(announcement.expiresAt),
        isPublished: announcement.isPublished,
        translations,
        poll: poll ? { input: poll.input, votes: poll.votes } : null,
    };
    const modifiedAt = announcement.translations
        .map((item) => item.modifiedAt)
        .filter((value): value is Date => value !== null)
        .sort((a, b) => b.getTime() - a.getTime())[0];

    return (
        <PageContainer width="reading">
            <AdminCrumb>{translations.ko.title || "제목 없음"}</AdminCrumb>
            <BackLink href="/admin/announcements">공지사항</BackLink>
            <PageHeading
                title={translations.ko.title || "제목 없음"}
                description={[
                    announcement.publishedAt
                        ? `공개 ${dateFormat.format(announcement.publishedAt)}`
                        : `작성 ${dateFormat.format(announcement.createdAt)}`,
                    modifiedAt ? `수정 ${dateFormat.format(modifiedAt)}` : null,
                ]
                    .filter(Boolean)
                    .join(" · ")}
            />
            <AnnouncementEditor announcement={data} siteUrl={SITE_URL} />
        </PageContainer>
    );
}
