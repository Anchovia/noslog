import { config } from "zod";

// 운영 CSP는 eval을 막습니다. zod가 첫 스키마에서 Function("")으로 eval을 시험하면 화면마다 CSP 위반 보고가 나가므로 그 시험을 끕니다.
config({ jitless: true });

performance.mark("noslog:instrumentation-ready");
