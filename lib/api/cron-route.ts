import { NextResponse } from "next/server";

import { hasBearerSecret } from "@/lib/api/bearer-secret";
import { withRouteErrorLog } from "@/lib/api/route-response";
import { serverEnv } from "@/lib/env/server";

export function runCronRoute(
    request: Request,
    {
        secret,
        event,
        routePath,
        unauthorized,
        run,
        failed,
    }: {
        secret: string | undefined;
        event: string;
        routePath: string;
        unauthorized: () => Response;
        run: () => Promise<Response>;
        failed: () => Response;
    }
) {
    if (!hasBearerSecret(request, secret)) return unauthorized();
    return withRouteErrorLog({ event, routePath }, run, failed);
}

/** CRON_SECRET으로 지키고 `run`의 결과를 그대로 JSON으로 답하는 예약 작업 라우트를 만듭니다. */
export function createCronRoute({
    event,
    routePath,
    failureMessage,
    run,
}: {
    event: string;
    routePath: string;
    failureMessage: string;
    run: () => Promise<unknown>;
}) {
    const headers = { "Cache-Control": "no-store" };
    return (request: Request) =>
        runCronRoute(request, {
            secret: serverEnv.CRON_SECRET,
            event,
            routePath,
            unauthorized: () =>
                NextResponse.json(
                    { message: "접근할 수 없습니다." },
                    { status: 401 }
                ),
            run: async () => NextResponse.json(await run(), { headers }),
            failed: () =>
                NextResponse.json(
                    { message: failureMessage },
                    { status: 500, headers }
                ),
        });
}
