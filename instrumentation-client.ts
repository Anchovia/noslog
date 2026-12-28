import { config } from "zod";

import {
    recordClientDiagnostic,
    recordClientError,
} from "@/lib/observability/client";

// 운영 CSP는 eval을 막습니다. zod가 첫 스키마에서 Function("")으로 eval을 시험하면 화면마다 CSP 위반 보고가 나가므로 그 시험을 끕니다.
config({ jitless: true });

try {
    performance.mark("noslog:instrumentation-ready");

    window.addEventListener("error", (event) => {
        recordClientError(event.error ?? event.message, "window");
    });

    window.addEventListener("unhandledrejection", (event) => {
        const reason =
            event.reason instanceof Error
                ? `${event.reason.name}: ${event.reason.message}`
                : String(event.reason);
        recordClientDiagnostic("unhandled-rejection", reason);
    });
} catch (error) {
    console.warn("NosLog client diagnostics could not start.", error);
}

export function onRouterTransitionStart(
    url: string,
    navigationType: "push" | "replace" | "traverse"
) {
    recordClientDiagnostic(
        "navigation",
        `${navigationType}: ${url.split(/[?#]/, 1)[0]}`
    );
}
