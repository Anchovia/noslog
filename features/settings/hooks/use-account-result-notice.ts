"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { useTranslations } from "@/components/i18n/locale-provider";

export default function useAccountResultNotice() {
    const t = useTranslations();
    const pathname = usePathname();
    const consumed = useRef(false);
    useEffect(() => {
        if (consumed.current) return;
        const url = new URL(window.location.href);
        if (!/^\/(ko|ja|en)\/?$/.test(url.pathname)) return;
        const status = url.searchParams.get("accountStatus");
        if (status !== "logged-out" && status !== "deleted") return;
        // 이 부모 효과는 Toaster 자식의 구독 효과 뒤에 실행됩니다.
        consumed.current = true;
        url.searchParams.delete("accountStatus");
        window.history.replaceState(window.history.state, "", url);
        toast.success(
            t(status === "deleted" ? "settings.deleted" : "settings.loggedOut")
        );
    }, [t, pathname]);
}
