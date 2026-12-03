"use client";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import PageContainer from "@/components/layout/page-container";
import IntentLink from "@/components/ui/intent-link";

export default function RecoveryContent({ reset }: { reset?: () => void }) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const title = t(reset ? "common.pageError" : "common.notFoundTitle");
    return (
        <PageContainer width="reading" className="nl-recovery">
            {reset ? <title>{`${title} | NosLog`}</title> : null}
            <meta name="robots" content="noindex" />
            <h1 className="nl-page-title">{title}</h1>
            <p className="nl-metadata">
                {t(reset ? "common.retryLater" : "common.notFoundDescription")}
            </p>
            <IntentLink
                href={href("/")}
                className="nl-link nl-text-link--underlined nl-control"
            >
                {t("common.goHome")}
            </IntentLink>
        </PageContainer>
    );
}
