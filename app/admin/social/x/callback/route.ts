import { NextResponse } from "next/server";

import {
    completeXConnect,
    X_CONNECT_COOKIE,
} from "@/features/social/server/x-token-store";
import { requireAdmin } from "@/lib/admin";
import { SITE_URL } from "@/lib/metadata/site";

export const dynamic = "force-dynamic";

function pendingConnect(raw: string | undefined) {
    try {
        const value = JSON.parse(raw ?? "") as {
            state?: unknown;
            verifier?: unknown;
        };
        return typeof value.state === "string" &&
            typeof value.verifier === "string"
            ? { state: value.state, verifier: value.verifier }
            : null;
    } catch {
        return null;
    }
}

/** X 동의 뒤 돌아오는 곳(콜백 주소)입니다. state를 확인하고 code를 토큰으로 교환해 암호화해 저장합니다. */
export async function GET(request: Request) {
    await requireAdmin();
    const params = new URL(request.url).searchParams;
    const cookie = request.headers
        .get("cookie")
        ?.split(/;\s*/)
        .find((item) => item.startsWith(`${X_CONNECT_COOKIE}=`))
        ?.slice(X_CONNECT_COOKIE.length + 1);
    const pending = pendingConnect(
        cookie ? decodeURIComponent(cookie) : undefined
    );
    let outcome = "invalid_state";
    const code = params.get("code");
    if (pending && params.get("state") === pending.state) {
        outcome = params.get("error") || !code ? "denied" : "";
        if (!outcome && code) {
            const result = await completeXConnect({
                code,
                verifier: pending.verifier,
                redirectUri: `${SITE_URL}/admin/social/x/callback`,
            }).catch(() => ({ ok: false as const, error: "token_exchange" }));
            outcome = result.ok ? "connected" : result.error;
        }
    }
    const response = NextResponse.redirect(
        new URL(`/admin?social_x=${outcome}`, SITE_URL),
        303
    );
    response.cookies.delete({
        name: X_CONNECT_COOKIE,
        path: "/admin/social/x",
    });
    return response;
}
