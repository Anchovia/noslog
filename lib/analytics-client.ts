import type { ExternalEvent } from "@/lib/analytics-routes";

type AnalyticsBeacon =
    { type: "view"; path: string } | { type: "event"; name: ExternalEvent };

// 브라우저에서 방문 통계를 보냅니다. 페이지를 떠나도 전송되도록 sendBeacon을 먼저 쓰고,
// 자동화 브라우저(navigator.webdriver인 테스트 도구)에서는 보내지 않습니다.
export function sendAnalytics(body: AnalyticsBeacon) {
    if (typeof navigator === "undefined" || navigator.webdriver) return;
    const data = JSON.stringify(body);
    try {
        if (navigator.sendBeacon?.("/api/analytics", data)) return;
    } catch {
        // sendBeacon이 막힌 브라우저는 아래 fetch로 보냅니다.
    }
    void fetch("/api/analytics", {
        method: "POST",
        body: data,
        keepalive: true,
    }).catch(() => null);
}
