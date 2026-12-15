import type { Metadata } from "next";

import PolicyHistoryList from "@/features/privacy/components/policy-history-list";
import {
    PRIVACY_PREVIOUS_VERSIONS,
    privacyHistoryCopy,
} from "@/features/privacy/content/privacy-content";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";
import { createPageMetadata } from "@/lib/metadata/site";

export async function generateMetadata(): Promise<Metadata> {
    const { locale } = await getServerI18n();
    return createPageMetadata({
        title: privacyHistoryCopy[locale].title,
        path: localizePath("/privacy/history", locale),
    });
}

export default function PrivacyHistoryPage() {
    return (
        <PolicyHistoryList
            versions={PRIVACY_PREVIOUS_VERSIONS}
            basePath="/privacy/history"
        />
    );
}
