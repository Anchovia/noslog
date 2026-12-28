import { dispatchPartnerOutbox } from "@/features/partner/server/partner-outbox";
import { createCronRoute } from "@/lib/api/cron-route";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** 파트너에게 못 보낸 알림(해제, 캐시 무효화)을 다시 보냅니다. Vercel Cron이 부릅니다. */
export const GET = createCronRoute({
    event: "partner-outbox.dispatch.failed",
    routePath: "/api/cron/partner-outbox",
    failureMessage: "파트너 알림 재전송에 실패했습니다.",
    run: dispatchPartnerOutbox,
});
