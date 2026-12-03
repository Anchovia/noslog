import { beforeEach, describe, expect, it, vi } from "vitest";

const { env, dispatch } = vi.hoisted(() => ({
    env: {
        CRON_SECRET: "test-only-cron-secret-with-32-or-more-chars" as
            string | undefined,
    },
    dispatch: vi.fn(),
}));
vi.mock("@/lib/env/server", () => ({ serverEnv: env }));
vi.mock("@/features/social/server/social-outbox", () => ({
    dispatchSocialOutbox: dispatch,
}));
vi.mock("@/lib/observability/server", () => ({ logServerError: vi.fn() }));

import { GET } from "@/app/api/cron/social-outbox/route";

const request = (value?: string) =>
    new Request("http://localhost/api/cron/social-outbox", {
        headers: value ? { authorization: value } : {},
    });

beforeEach(() => {
    env.CRON_SECRET = "test-only-cron-secret-with-32-or-more-chars";
    dispatch.mockReset();
});

describe("자동 게시 재전송 cron", () => {
    it.each([undefined, "Bearer wrong"])(
        "인증이 없거나 틀리면 보내지 않는다",
        async (value) => {
            expect((await GET(request(value))).status).toBe(401);
            expect(dispatch).not.toHaveBeenCalled();
        }
    );

    it("서버에 비밀값이 없으면 항상 거절한다", async () => {
        env.CRON_SECRET = undefined;
        expect((await GET(request("Bearer undefined"))).status).toBe(401);
    });

    it("인증되면 못 보낸 줄을 보내고 결과를 캐시 없이 돌려준다", async () => {
        dispatch.mockResolvedValue({ claimed: 2, delivered: 1 });
        const response = await GET(request(`Bearer ${env.CRON_SECRET}`));
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await response.json()).toEqual({ claimed: 2, delivered: 1 });
    });

    it("보내다 던지면 500", async () => {
        dispatch.mockRejectedValue(new Error("boom"));
        expect((await GET(request(`Bearer ${env.CRON_SECRET}`))).status).toBe(
            500
        );
    });
});
