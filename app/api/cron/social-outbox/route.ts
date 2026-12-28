import { dispatchSocialOutbox } from "@/features/social/server/social-outbox";
import { createCronRoute } from "@/lib/api/cron-route";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** 디스코드와 X에 못 보낸 공지, 이벤트, 공식 X 새 글을 다시 보냅니다. Vercel Cron이 부릅니다. */
export const GET = createCronRoute({
    event: "social-outbox.dispatch.failed",
    routePath: "/api/cron/social-outbox",
    failureMessage: "자동 게시 재전송에 실패했습니다.",
    run: dispatchSocialOutbox,
});
