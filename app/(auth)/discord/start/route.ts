import { randomBytes } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { getSafeAuthReturnPath } from "@/lib/auth-return-path";
import { serverEnv } from "@/lib/env/server";
import {
    getPathLocale,
    isLocale,
    LOCALE_COOKIE_NAME,
    localeFromAcceptLanguage,
    localizePath,
} from "@/lib/i18n/routing";
import getSession from "@/lib/session";

export async function GET(request: NextRequest) {
    const returnTo =
        getSafeAuthReturnPath(
            request.nextUrl.searchParams.get("returnTo") ?? undefined
        ) ?? "/";
    const session = await getSession({ allowIncompleteProfile: true });
    const requestedMode = request.nextUrl.searchParams.get("mode");
    const mode =
        requestedMode === "refresh" ||
        requestedMode === "change" ||
        requestedMode === "delete" ||
        requestedMode === "admin"
            ? requestedMode
            : undefined;
    const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
    const locale =
        getPathLocale(returnTo) ??
        session.locale ??
        (isLocale(cookieLocale)
            ? cookieLocale
            : localeFromAcceptLanguage(request.headers.get("accept-language")));
    // 다른 사이트의 링크가 진행 중인 인증 값과 재확인 값을 지우지 못하게 합니다(Fetch Metadata). 헤더를 안 보내는 옛 브라우저는 그대로 둡니다.
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
        const url = new URL(
            session.id ? returnTo : localizePath("/login", locale),
            request.url
        );
        if (!session.id) url.searchParams.set("returnTo", returnTo);
        return NextResponse.redirect(url);
    }
    const clientId = serverEnv.DISCORD_CLIENT_ID;
    const redirectUri = serverEnv.DISCORD_REDIRECT_URI;
    if (mode && (!session.id || !session.profileCompleted)) {
        const login = new URL(localizePath("/login", locale), request.url);
        login.searchParams.set("returnTo", returnTo);
        return NextResponse.redirect(login);
    }
    if (!clientId || !redirectUri) {
        const url = new URL(
            session.id ? returnTo : localizePath("/login", locale),
            request.url
        );
        if (!session.id) url.searchParams.set("returnTo", returnTo);
        url.searchParams.set(
            session.id ? "discordError" : "error",
            "oauth_config"
        );
        return NextResponse.redirect(url);
    }

    const state = randomBytes(32).toString("hex");
    delete session.deletionVerification;
    delete session.adminVerification;
    // 계정 변경은 재확인 뒤 한 번 더 시작하므로 그 값만 남깁니다.
    if (mode !== "change") delete session.discordChangeVerification;
    session.discordOAuthState = state;
    session.discordOAuthReturnTo = returnTo;
    session.discordOAuthMode = mode;
    session.discordOAuthUserId = mode ? session.id : undefined;
    session.locale = locale;
    await session.save();

    const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        scope: "identify",
        state,
        redirect_uri: redirectUri,
    });

    return NextResponse.redirect(
        `https://discord.com/oauth2/authorize?${params.toString()}`
    );
}
