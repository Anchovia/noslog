import { NextResponse } from "next/server";

import {
    createXAuthorization,
    isXConfigured,
    X_CONNECT_COOKIE,
} from "@/features/social/server/x-token-store";
import { requireAdmin } from "@/lib/admin";
import { SITE_URL } from "@/lib/metadata/site";

export const dynamic = "force-dynamic";

/** @noslog77 연결 시작은 관리자만 할 수 있습니다. PKCE와 state를 짧게 사는 쿠키에 두고 X 동의 화면으로 보냅니다. */
export async function GET(request: Request) {
    await requireAdmin();
    // 다른 사이트가 연결을 시작시키지 못하게 합니다(Fetch Metadata). 헤더를 안 보내는 옛 브라우저는 그대로 둡니다.
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
        return NextResponse.redirect(new URL("/admin", SITE_URL), 303);
    }
    if (!isXConfigured()) {
        return NextResponse.redirect(
            new URL("/admin?social_x=not_configured", SITE_URL),
            303
        );
    }
    const { state, verifier, url } = createXAuthorization(
        `${SITE_URL}/admin/social/x/callback`
    );
    const response = NextResponse.redirect(url, 303);
    response.cookies.set(
        X_CONNECT_COOKIE,
        JSON.stringify({ state, verifier }),
        {
            httpOnly: true,
            secure: SITE_URL.startsWith("https://"),
            sameSite: "lax",
            path: "/admin/social/x",
            maxAge: 600,
        }
    );
    return response;
}
