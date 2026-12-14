import type { Locale } from "@/lib/i18n/routing";
import { getLocalizedHref, stripLocaleFromPath } from "@/lib/i18n/routing";

// 복귀 주소는 세션 쿠키에 실립니다. 더 길면 쿠키가 4096바이트를 넘어 세션 저장이 실패합니다.
const AUTH_RETURN_PATH_MAX_LENGTH = 2048;

export function getSafeAuthReturnPath(value: string | undefined) {
    if (
        !value?.startsWith("/") ||
        value.startsWith("//") ||
        value.includes("\\") ||
        /[\u0000-\u001f\u007f]/.test(value)
    )
        return null;
    const base = "https://noslog.invalid";
    try {
        const target = new URL(value, base);
        if (target.origin !== base) return null;
        const pathname = decodeURIComponent(target.pathname);
        if (pathname.includes("\\") || /[\u0000-\u001f\u007f]/.test(pathname))
            return null;
        const path = stripLocaleFromPath(pathname);
        if (
            path !== "/" &&
            !/^\/(music|rankings|tiers|bingo|exams|arcades|bookmarklet|profile|settings|feedback|privacy|terms|announcements|authorize|gamecenter)(?:\/|$)/.test(
                path
            )
        )
            return null;
        const safePath = `${target.pathname}${target.search}${target.hash}`;
        return safePath.length > AUTH_RETURN_PATH_MAX_LENGTH ? null : safePath;
    } catch {
        return null;
    }
}

export function getAuthReturnPath(value: string | undefined, locale: Locale) {
    return getLocalizedHref(getSafeAuthReturnPath(value) ?? "/", locale);
}
