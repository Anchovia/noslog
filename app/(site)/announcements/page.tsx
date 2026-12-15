import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import AnnouncementArchive from "@/features/announcements/components/announcement-archive";
import { AnnouncementArchiveLoading } from "@/features/announcements/components/news-loading";
import {
    announcementCategoryFromQuery,
    announcementSearchFromQuery,
    announcementsQuery,
} from "@/features/announcements/schemas/public-announcement-schema";
import { getAnnouncementArchive } from "@/features/announcements/server/public-announcement-service";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

type Search = Promise<{ page?: string; category?: string; q?: string }>;
export async function generateMetadata({
    searchParams,
}: {
    searchParams: Search;
}) {
    const [{ locale, t }, query] = await Promise.all([
        getServerI18n(),
        searchParams,
    ]);
    const page = Number(query.page);
    return createPageMetadata({
        title: `${t("news.title")} · ${t("home.announcements")}`,
        description: t("announcements.metaDescription"),
        path: `${localizePath("/announcements", locale)}${announcementsQuery(
            announcementCategoryFromQuery(query.category) ?? null,
            Number.isSafeInteger(page) ? page : 1,
            announcementSearchFromQuery(query.q)
        )}`,
    });
}
// 상세([slug])가 이 목록 틀 뒤에 가려지지 않게 loading.tsx 대신 이 페이지 안에서만 Suspense로 감쌉니다.
export default function AnnouncementsPage({
    searchParams,
}: {
    searchParams: Search;
}) {
    return (
        <Suspense fallback={<AnnouncementArchiveLoading />}>
            <AnnouncementsContent searchParams={searchParams} />
        </Suspense>
    );
}
async function AnnouncementsContent({
    searchParams,
}: {
    searchParams: Search;
}) {
    const [{ locale }, query] = await Promise.all([
        getServerI18n(),
        searchParams,
    ]);
    const home = localizePath("/announcements", locale);
    const category = announcementCategoryFromQuery(query.category);
    if (category === undefined) redirect(home);
    const search = announcementSearchFromQuery(query.q);
    const page = query.page === undefined ? 1 : Number(query.page);
    if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        (query.page !== undefined && String(page) !== query.page)
    )
        redirect(`${home}${announcementsQuery(category, 1, search)}`);
    if (query.page === "1")
        redirect(`${home}${announcementsQuery(category, 1, search)}`);
    const data = await getAnnouncementArchive(locale, category, page, search);
    if (!data) notFound();
    return <AnnouncementArchive {...data} />;
}
