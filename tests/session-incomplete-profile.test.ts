import { beforeEach, describe, expect, it, vi } from "vitest";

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

import getSession from "@/lib/session";
import { getSessionUser } from "@/lib/user";

describe("가입 미완료 세션", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.findUnique.mockResolvedValue({
            id: 1,
            role: "user",
            sessionVersion: 0,
        });
    });

    it("공용 입구는 가입 미완료 세션을 로그아웃 상태로 돌려준다", async () => {
        mocks.session = { id: 1, profileCompleted: false, role: "admin" };
        const session = await getSession();
        expect(session.id).toBeUndefined();
        expect(session.role).toBeUndefined();
    });

    it("사용자 읽기도 가입 미완료 세션에는 사용자를 주지 않는다", async () => {
        mocks.session = { id: 1, profileCompleted: false };
        expect((await getSessionUser()).user).toBeNull();
    });

    it("가입 흐름이 허용을 켜면 가입 미완료 세션을 그대로 받는다", async () => {
        mocks.session = { id: 1, profileCompleted: false };
        expect((await getSession({ allowIncompleteProfile: true })).id).toBe(1);
    });

    it("가입을 마친 세션과 값이 없는 옛 세션은 그대로 통과한다", async () => {
        mocks.session = { id: 1, profileCompleted: true };
        expect((await getSession()).id).toBe(1);
        mocks.session = { id: 1 };
        expect((await getSession()).id).toBe(1);
    });
});
