import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    session: {} as Record<string, unknown>,
    findUnique: vi.fn(),
}));

vi.mock("react", async (original) => ({
    ...(await original<typeof import("react")>()),
    cache: <T>(fn: T) => fn,
}));
vi.mock("iron-session", () => ({
    getIronSession: async () => mocks.session,
}));
vi.mock("next/headers", () => ({ cookies: async () => ({}) }));
vi.mock("@/lib/env/server", () => ({
    serverEnv: { COOKIE_PASSWORD: "x" },
}));
vi.mock("@/lib/db", () => ({
    default: { user: { findUnique: mocks.findUnique } },
}));

import getSession, { getUncheckedSession } from "@/lib/session";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-15T00:00:00Z").getTime();

describe("세션 절대 수명", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
        mocks.session = { id: 1, profileCompleted: true };
        mocks.findUnique.mockResolvedValue({ sessionVersion: 0 });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("로그인한 지 30일이 안 된 세션은 통과시킨다", async () => {
        mocks.session.authenticatedAt = NOW - 30 * DAY_MS;
        expect((await getSession()).id).toBe(1);
    });

    it("로그인한 지 30일이 넘은 세션은 DB 를 읽지 않고 로그아웃으로 돌려준다", async () => {
        mocks.session.authenticatedAt = NOW - 30 * DAY_MS - 1;
        mocks.session.adminVerification = { userId: 1 };
        mocks.session.discordMfaEnabled = true;
        const session = await getSession();
        expect(session.id).toBeUndefined();
        expect(session.adminVerification).toBeUndefined();
        expect(session.discordMfaEnabled).toBeUndefined();
        expect(mocks.findUnique).not.toHaveBeenCalled();
    });

    it("proxy 용 세션도 30일이 넘으면 로그아웃으로 돌려준다", async () => {
        mocks.session.authenticatedAt = NOW - 31 * DAY_MS;
        expect((await getUncheckedSession()).id).toBeUndefined();
    });

    it("다시 저장해 쿠키 수명이 늘어도 로그인한 때는 그대로다", async () => {
        mocks.session.authenticatedAt = NOW - 29 * DAY_MS;
        expect((await getSession()).authenticatedAt).toBe(NOW - 29 * DAY_MS);
        vi.setSystemTime(NOW + 2 * DAY_MS);
        expect((await getSession()).id).toBeUndefined();
    });

    it("로그인한 때가 없는 옛 쿠키는 통과시키고 지금부터 센다", async () => {
        const session = await getSession();
        expect(session.id).toBe(1);
        expect(session.authenticatedAt).toBe(NOW);
    });

    it("로그인하지 않은 세션에는 로그인한 때를 넣지 않는다", async () => {
        mocks.session = {};
        expect((await getUncheckedSession()).authenticatedAt).toBeUndefined();
    });
});
