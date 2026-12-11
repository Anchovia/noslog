import "server-only";

import { NextResponse } from "next/server";

/** OAuth 응답은 캐시하지 않습니다(RFC 6749 5.1절). 토큰과 오류 모두 해당합니다. */
export function oauthJson(
    body: unknown,
    status = 200,
    headers: Record<string, string> = {}
) {
    return NextResponse.json(body, {
        status,
        headers: {
            "Cache-Control": "no-store",
            Pragma: "no-cache",
            ...headers,
        },
    });
}

export function oauthError(
    error: string,
    status = 400,
    headers: Record<string, string> = {}
) {
    return oauthJson({ error }, status, headers);
}

/** 클라이언트 인증 실패는 401과 Basic 안내로 응답합니다(RFC 6749 5.2절). */
export function invalidClient() {
    return oauthError("invalid_client", 401, {
        "WWW-Authenticate": 'Basic realm="noslog"',
    });
}

/** Bearer 실패는 RFC 6750 3절을 따릅니다. */
export function bearerError(error: "invalid_token" | "insufficient_scope") {
    return oauthError(error, error === "invalid_token" ? 401 : 403, {
        "WWW-Authenticate": `Bearer realm="noslog", error="${error}"`,
    });
}

const MAX_OAUTH_FORM_BYTES = 8 * 1024;

/** token과 revoke는 application/x-www-form-urlencoded 본문만 받습니다. */
export async function readOAuthForm(request: Request) {
    const type = request.headers.get("content-type") ?? "";
    if (!type.toLowerCase().startsWith("application/x-www-form-urlencoded")) {
        return null;
    }
    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_OAUTH_FORM_BYTES) {
        return null;
    }
    const text = await request.text();
    if (Buffer.byteLength(text) > MAX_OAUTH_FORM_BYTES) return null;
    const form = new URLSearchParams(text);
    // RFC 6749 3.2절에 따라 같은 파라미터를 두 번 보내면 거절합니다.
    const names = [...form.keys()];
    return new Set(names).size === names.length ? form : null;
}
