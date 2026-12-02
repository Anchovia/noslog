"use client";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import PageContainer from "@/components/layout/page-container";
import IntentLink from "@/components/ui/intent-link";
import { StatusMessage } from "@/components/ui/status-message";

export default function ProfileError(_props: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    return (
        <PageContainer className="nl-profile">
            <StatusMessage
                severity="danger"
                role="alert"
                title={t("profile.loadFailed")}
                description={t("profile.recordsUnchanged")}
                action={
                    <IntentLink
                        href={href("/")}
                        className="nl-link nl-text-link--underlined nl-control"
                    >
                        {t("common.goHome")}
                    </IntentLink>
                }
            />
        </PageContainer>
    );
}
