import type { Metadata } from "next";
import { Suspense } from "react";

import PolicyLoading from "@/features/privacy/components/policy-loading";
import TermsPage from "@/features/terms/components/terms-page";
import { getTermsCopy } from "@/features/terms/content/terms-content";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

export async function generateMetadata(): Promise<Metadata> {
    const { locale, t } = await getServerI18n();
    return createPageMetadata({
        title: getTermsCopy(locale).title,
        description: t("terms.metaDescription"),
        path: localizePath("/terms", locale),
    });
}

// 하위 라우트(history)에 문서 틀이 번지지 않게 loading.tsx 대신 이 페이지 안에서만 Suspense로 감쌉니다.
export default function TermsRoute() {
    return (
        <Suspense fallback={<PolicyLoading kind="terms" />}>
            <TermsOfServicePage />
        </Suspense>
    );
}
async function TermsOfServicePage() {
    const { locale } = await getServerI18n();
    return <TermsPage locale={locale} copy={getTermsCopy(locale)} />;
}
