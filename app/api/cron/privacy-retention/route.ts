import { runPrivacyRetention } from "@/features/privacy/server/privacy-retention";
import { createCronRoute } from "@/lib/api/cron-route";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const GET = createCronRoute({
    event: "privacy-retention.run.failed",
    routePath: "/api/cron/privacy-retention",
    failureMessage: "보존 기간이 지난 개인정보 정리에 실패했습니다.",
    run: runPrivacyRetention,
});
