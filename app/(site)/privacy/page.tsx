import type { Metadata } from "next";
import { Suspense } from "react";

import PolicyLoading from "@/features/privacy/components/policy-loading";
import PrivacyPage from "@/features/privacy/components/privacy-page";
import { getPrivacyCopy } from "@/features/privacy/content/privacy-content";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";
import getSession from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
    const { locale, t } = await getServerI18n();
    const copy = getPrivacyCopy(locale);
    return createPageMetadata({
        title: copy.title,
        description: t("privacy.metaDescription"),
        path: localizePath("/privacy", locale),
    });
}

// 하위 라우트(history)에 문서 틀이 번지지 않게 loading.tsx 대신 이 페이지 안에서만 Suspense로 감쌉니다.
export default function PrivacyRoute() {
    return (
        <Suspense fallback={<PolicyLoading kind="privacy" />}>
            <PrivacyPolicyPage />
        </Suspense>
    );
}
async function PrivacyPolicyPage() {
    const [{ locale }, session] = await Promise.all([
        getServerI18n(),
        getSession(),
    ]);
    return <PrivacyPage locale={locale} isAuthenticated={!!session.id} />;
}
