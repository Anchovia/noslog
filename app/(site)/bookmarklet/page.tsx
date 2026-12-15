import { headers } from "next/headers";

import SyncPage from "@/features/sync/components/sync-page";
import { getSyncStatus } from "@/features/sync/server/sync-status-service";
import { createBookmarkletHref, createSyncToken } from "@/lib/bookmarklet";
import { serverEnv } from "@/lib/env/server";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";
import { getUser } from "@/lib/user";

export async function generateMetadata() {
    const { locale, t } = await getServerI18n();
    return createPageMetadata({
        title: t("sync.title"),
        description: t("sync.metaDescription"),
        path: localizePath("/bookmarklet", locale),
    });
}

async function requestOrigin() {
    // 주소에 동기화 토큰이 실리므로 요청 헤더보다 설정한 주소를 먼저 씁니다.
    if (serverEnv.APP_URL) return serverEnv.APP_URL.replace(/\/$/, "");
    const requestHeaders = await headers();
    const host =
        requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    const protocol =
        requestHeaders.get("x-forwarded-proto") ??
        (host?.startsWith("localhost") || host?.startsWith("192.168.")
            ? "http"
            : "https");

    if (host) return `${protocol}://${host}`;

    throw new Error("Application origin could not be resolved");
}

export default async function BookmarkletPage() {
    const [{ locale }, user] = await Promise.all([getServerI18n(), getUser()]);
    if (!user)
        return <SyncPage bookmarklet={null} initialData={null} userId={null} />;
    const [origin, initialData] = await Promise.all([
        requestOrigin(),
        getSyncStatus(user.id),
    ]);
    const bookmarklet = createBookmarkletHref(
        origin,
        createSyncToken({
            userId: user.id,
            version: user.syncTokenVersion,
            // getUser가 2단계 없는 관리자를 user로 낮추므로 admin이면 2단계가 켜진 세션입니다.
            adminMfa: user.role === "admin" ? true : undefined,
        }),
        locale
    );
    return (
        <SyncPage
            bookmarklet={bookmarklet}
            initialData={initialData}
            userId={user.id}
        />
    );
}
