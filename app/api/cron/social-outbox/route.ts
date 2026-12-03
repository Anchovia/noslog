import { NextResponse } from "next/server";

import { dispatchSocialOutbox } from "@/features/social/server/social-outbox";
import { runCronRoute } from "@/lib/api/cron-route";
import { serverEnv } from "@/lib/env/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** 디스코드 · X 에 못 보낸 공지 · 이벤트 · 공식 X 새 글을 다시 보낸다 — Vercel Cron 이 부른다 */
export async function GET(request: Request) {
    const headers = { "Cache-Control": "no-store" };
    return runCronRoute(request, {
        secret: serverEnv.CRON_SECRET,
        event: "social-outbox.dispatch.failed",
        routePath: "/api/cron/social-outbox",
        unauthorized: () =>
            NextResponse.json(
                { message: "접근할 수 없습니다." },
                { status: 401 }
            ),
        run: async () =>
            NextResponse.json(await dispatchSocialOutbox(), { headers }),
        failed: () =>
            NextResponse.json(
                { message: "자동 게시 재전송에 실패했습니다." },
                { status: 500, headers }
            ),
    });
}
