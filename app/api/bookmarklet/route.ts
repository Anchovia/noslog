import { NextRequest } from "next/server";

import { createBookmarkletScript } from "@/lib/bookmarklet";
import { resolveLocale } from "@/lib/i18n/routing";

// 북마클릿 로더가 NOSTALGIA 페이지에 붙이는 동기화 본체입니다. 토큰은 담지 않습니다(로더의 data-token을 씁니다)
export function GET(request: NextRequest) {
    const locale = request.nextUrl.searchParams.get("locale");
    const script = createBookmarkletScript(
        request.nextUrl.origin,
        resolveLocale(locale)
    );

    return new Response(script, {
        headers: {
            "Content-Type": "text/javascript; charset=utf-8",
            "Cache-Control": "no-store",
        },
    });
}
