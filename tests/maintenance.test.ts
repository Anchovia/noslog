import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
    getSession: vi.fn(),
    getUncheckedSession: vi.fn(),
    findUser: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
    default: mocks.getSession,
    getUncheckedSession: mocks.getUncheckedSession,
}));
vi.mock("@/lib/db", () => ({
    default: { user: { findUnique: mocks.findUser } },
}));

import { proxy } from "@/proxy";
import { getMaintenanceConfig } from "@/features/recovery/server/maintenance-config";

describe("점검 모드", () => {
    const originalMaintenanceMode = process.env.MAINTENANCE_MODE;

    beforeEach(() => {
        vi.clearAllMocks();
        process.env.MAINTENANCE_MODE = "true";
        vi.stubEnv("MAINTENANCE_EXPECTED_END_AT", "");
        vi.stubEnv("MAINTENANCE_UPDATED_AT", "");
        vi.stubEnv("MAINTENANCE_RETRY_AFTER_SECONDS", "");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        if (originalMaintenanceMode === undefined) {
            delete process.env.MAINTENANCE_MODE;
        } else {
            process.env.MAINTENANCE_MODE = originalMaintenanceMode;
        }
    });

    it("일반 페이지를 503 점검 화면으로 전환한다", async () => {
        const response = await proxy(
            new NextRequest("https://noslog.app/music?category=bemani")
        );

        expect(response?.status).toBe(503);
        expect(response?.headers.get("x-middleware-rewrite")).toBe(
            "https://noslog.app/maintenance"
        );
        expect(response?.headers.get("Cache-Control")).toBe("no-store");
        expect(mocks.getSession).not.toHaveBeenCalled();
    });

    describe("관리자 미리 보기", () => {
        const withCookie = (path: string, method = "GET") =>
            new NextRequest(`https://noslog.app${path}`, {
                method,
                headers: { cookie: "user_session_cookie=sealed" },
            });
        const rewritten = (response: Response | undefined) =>
            response?.headers.get("x-middleware-rewrite") ===
            "https://noslog.app/maintenance";

        beforeEach(() => {
            mocks.getUncheckedSession.mockResolvedValue({
                id: 7,
                sessionVersion: 2,
                locale: "ko",
            });
            mocks.findUser.mockResolvedValue({
                role: "admin",
                sessionVersion: 2,
            });
        });

        it("DB 로 확인한 관리자는 점검 중에도 화면을 본다", async () => {
            const response = await proxy(withCookie("/music"));
            expect(rewritten(response)).toBe(false);
            expect(response?.status).not.toBe(503);
        });

        it("관리자가 아니면 점검 화면이다", async () => {
            mocks.findUser.mockResolvedValue({
                role: "user",
                sessionVersion: 2,
            });
            expect(rewritten(await proxy(withCookie("/music")))).toBe(true);
        });

        it("세션 버전이 다르면 점검 화면이다", async () => {
            mocks.findUser.mockResolvedValue({
                role: "admin",
                sessionVersion: 3,
            });
            expect(rewritten(await proxy(withCookie("/music")))).toBe(true);
        });

        it("DB 를 못 읽으면 점검 화면이다", async () => {
            mocks.findUser.mockRejectedValue(new Error("down"));
            expect(rewritten(await proxy(withCookie("/music")))).toBe(true);
        });

        it("쿠키가 없으면 DB 를 읽지 않는다", async () => {
            const response = await proxy(
                new NextRequest("https://noslog.app/music")
            );
            expect(rewritten(response)).toBe(true);
            expect(mocks.findUser).not.toHaveBeenCalled();
        });

        it("API 와 쓰기 요청은 관리자도 막는다", async () => {
            const api = await proxy(withCookie("/api/rankings"));
            expect(api?.status).toBe(503);
            const post = await proxy(withCookie("/music", "POST"));
            expect(rewritten(post)).toBe(true);
        });
    });

    it("API 요청에는 503 JSON을 반환한다", async () => {
        const response = await proxy(
            new NextRequest("https://noslog.app/api/rankings")
        );

        expect(response?.status).toBe(503);
        await expect(response?.json()).resolves.toMatchObject({
            isSuccess: false,
            code: "MAINTENANCE",
            result: null,
            message: expect.any(String),
        });
        expect(response?.headers.get("Retry-After")).toBeNull();
    });

    it.each(["/login", "/discord/start", "/admin"])(
        "%s 경로는 점검 중에도 허용한다",
        async (pathname) => {
            mocks.getSession.mockResolvedValue({});

            const response = await proxy(
                new NextRequest(`https://noslog.app${pathname}`)
            );

            // 점검 화면으로 돌리지 않고 그대로 내보냅니다.
            expect(response?.status ?? 200).toBe(200);
            expect(response?.headers.get("x-middleware-rewrite")).toBeFalsy();
            expect(mocks.getSession).not.toHaveBeenCalled();
        }
    );

    it.each(["/login", "/admin/events/1"])(
        "점검 중에도 %s 화면은 스크립트 정책을 받는다",
        async (pathname) => {
            const response = await proxy(
                new NextRequest(`https://noslog.app${pathname}`)
            );

            const policy = response?.headers.get("content-security-policy");
            expect(policy).toContain("'strict-dynamic'");
            expect(policy).toContain("frame-ancestors 'none'");
            expect(mocks.getSession).not.toHaveBeenCalled();
        }
    );

    it.each(["ko", "ja", "en"])(
        "%s maintenance preserves locale for pages and APIs",
        async (locale) => {
            const page = await proxy(
                new NextRequest(`https://noslog.app/${locale}/maintenance`)
            );
            expect(page?.status).toBe(503);
            expect(
                page?.headers.get("x-middleware-request-x-noslog-locale")
            ).toBe(locale);
            const api = await proxy(
                new NextRequest("https://noslog.app/api/rankings", {
                    headers: { "accept-language": locale },
                })
            );
            const message = (await api!.json()).message;
            expect(message).toBe(
                locale === "ko"
                    ? "더 안정적인 서비스를 위해 잠시 점검하고 있습니다. 잠시 후 다시 이용해주세요."
                    : locale === "ja"
                      ? "より安定したサービス提供のため、現在メンテナンスを実施しています。しばらくしてからご利用ください。"
                      : "We're briefly improving service stability. Please try again soon."
            );
        }
    );

    it("uses a real maintained future end, not an expired or fabricated promise", () => {
        const now = new Date("2026-09-07T00:00:00Z");
        expect(
            getMaintenanceConfig(
                {
                    MAINTENANCE_EXPECTED_END_AT: "2026-09-07T10:00:00+09:00",
                    MAINTENANCE_UPDATED_AT: "2026-09-07T08:00:00+09:00",
                },
                now
            )
        ).toEqual({
            expectedEnd: "2026-09-07T10:00:00+09:00",
            updatedAt: "2026-09-07T08:00:00+09:00",
            retryAfter: "Mon, 07 Sep 2026 01:00:00 GMT",
        });
        expect(
            getMaintenanceConfig(
                {
                    MAINTENANCE_EXPECTED_END_AT: "2026-09-06T10:00:00+09:00",
                    MAINTENANCE_UPDATED_AT: "tomorrow",
                },
                now
            )
        ).toEqual({ expectedEnd: null, updatedAt: null, retryAfter: null });
        expect(
            getMaintenanceConfig(
                { MAINTENANCE_RETRY_AFTER_SECONDS: "120" },
                now
            ).retryAfter
        ).toBe("120");
        expect(
            getMaintenanceConfig(
                {
                    MAINTENANCE_RETRY_AFTER_SECONDS: "-1",
                    MAINTENANCE_EXPECTED_END_AT: "invalid",
                },
                now
            ).retryAfter
        ).toBeNull();
    });
});
