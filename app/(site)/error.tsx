"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import RecoveryContent from "@/features/recovery/components/recovery-content";
import { stripLocaleFromPath } from "@/lib/i18n/routing";
import { recordClientError } from "@/lib/observability/client";

export default function OrdinaryError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const router = useRouter();
    const path = stripLocaleFromPath(usePathname());
    const preserved =
        /^\/admin(?:\/|$)/.test(path) ||
        /^\/music\/[^/]+\/[^/]+\/pattern(?:\/|$)/.test(path);
    useEffect(() => {
        if (!preserved) recordClientError(error, "ordinary-error-boundary");
    }, [error, preserved]);
    // 잠긴 화면의 오류는 이 중첩 경계가 아니라 원래 부모 경계(원래 셸 교체 포함)까지
    // 올라가야 합니다.
    if (preserved) throw error;
    return (
        <RecoveryContent
            reset={() => {
                router.refresh();
                reset();
            }}
        />
    );
}
