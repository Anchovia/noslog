import type { Metadata } from "next";

import PolicyHistoryList from "@/features/privacy/components/policy-history-list";
import { privacyHistoryCopy } from "@/features/privacy/content/privacy-content";
import { TERMS_PREVIOUS_VERSIONS } from "@/features/terms/content/terms-content";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

export async function generateMetadata(): Promise<Metadata> {
    const { locale } = await getServerI18n();
    return createPageMetadata({
        title: privacyHistoryCopy[locale].title,
        path: localizePath("/terms/history", locale),
    });
}

export default function TermsHistoryPage() {
    return (
        <PolicyHistoryList
            versions={TERMS_PREVIOUS_VERSIONS}
            basePath="/terms/history"
        />
    );
}
