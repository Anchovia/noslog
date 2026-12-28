"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import { StatusMessage } from "@/components/ui/status-message";

/** 구역 불러오기에 실패하면 quiet 안내에 다시 시도 단추를 붙입니다. */
export default function LoadErrorMessage({
    title,
    onRetry,
}: {
    title: string;
    onRetry: () => void;
}) {
    const t = useTranslations();
    return (
        <StatusMessage
            tone="quiet"
            severity="danger"
            role="alert"
            title={title}
            action={
                <Button variant="ghost" size="sm" onClick={onRetry}>
                    {t("common.retry")}
                </Button>
            }
        />
    );
}
