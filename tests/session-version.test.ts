import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    session: {} as Record<string, unknown>,
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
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
    default: {
        user: {
            findUnique: mocks.findUnique,
            update: mocks.update,
            updateMany: mocks.updateMany,
        },
    },
}));

import { logoutAccount } from "@/app/(site)/settings/account-actions";
import { revokeUserSessions } from "@/features/users/server/user-session-service";
import getSession, { getUncheckedSession } from "@/lib/session";
import { getSessionUser } from "@/lib/user";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-15T00:00:00Z").getTime();

describe("세션 버전", () => {
    beforeEach(() => {
        mocks.session = { id: 1, profileCompleted: true };
        mocks.findUnique.mockResolvedValue({
            id: 1,
            role: "user",
            sessionVersion: 0,
        });
    });

    it("버전이 없는 기존 쿠키는 0 으로 보고 통과시킨다", async () => {
        expect((await getSession()).id).toBe(1);
    });

    it("버전이 다르면 로그아웃으로 돌려주고 재확인 값도 버린다", async () => {
        mocks.session.adminVerification = { userId: 1 };
        mocks.findUnique.mockResolvedValue({ sessionVersion: 1 });
        const session = await getSession();
        expect(session.id).toBeUndefined();
        expect(session.adminVerification).toBeUndefined();
    });

    it("탈퇴로 사용자가 없어진 쿠키도 로그아웃으로 돌려준다", async () => {
        mocks.findUnique.mockResolvedValue(null);
        expect((await getSession()).id).toBeUndefined();
    });

    it("로그아웃은 쿠키를 지우기 전에 버전을 올려 복사된 쿠키도 끊는다", async () => {
        const destroy = vi.fn();
        mocks.session.destroy = destroy;
        await logoutAccount();
        expect(mocks.updateMany).toHaveBeenCalledWith({
            where: { id: 1 },
            data: { sessionVersion: { increment: 1 } },
        });
        expect(mocks.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
            destroy.mock.invocationCallOrder[0]
        );
    });

    it("버전이 같으면 통과시킨다", async () => {
        mocks.session.sessionVersion = 3;
        mocks.findUnique.mockResolvedValue({ sessionVersion: 3 });
        expect((await getSession()).id).toBe(1);
    });

    it("끊긴 쿠키로는 getSessionUser 도 사용자를 받지 못한다", async () => {
        mocks.findUnique.mockResolvedValue({ sessionVersion: 1 });
        const { session, user } = await getSessionUser();
        expect(user).toBeNull();
        expect(session.id).toBeUndefined();
    });

    it("로그인하지 않았으면 DB 를 읽지 않는다", async () => {
        mocks.session = {};
        await getSession();
        expect(mocks.findUnique).not.toHaveBeenCalled();
    });

    it("proxy 용 세션은 DB 를 읽지 않는다", async () => {
        expect((await getUncheckedSession()).id).toBe(1);
        expect(mocks.findUnique).not.toHaveBeenCalled();
    });

    it.each([
        [undefined, "user"],
        [false, "user"],
        [true, "admin"],
    ])("mfa %s 인 관리자의 역할은 %s", async (mfa, role) => {
        mocks.session.discordMfaEnabled = mfa;
        mocks.findUnique.mockResolvedValue({
            id: 1,
            role: "admin",
            sessionVersion: 0,
        });
        expect((await getSessionUser()).user?.role).toBe(role);
    });

    it("세션과 사용자는 User 를 한 번만 읽고 버전은 돌려주지 않는다", async () => {
        const { user } = await getSessionUser();
        expect(user).toEqual({ id: 1, role: "user" });
        expect(mocks.findUnique).toHaveBeenCalledTimes(1);
        expect(mocks.findUnique.mock.calls[0][0].select).toMatchObject({
            sessionVersion: true,
            role: true,
        });
    });

    it.each([
        ["사용자가 없으면", null, { id: 1 }],
        ["버전이 다르면", { id: 1, sessionVersion: 1 }, { id: 1 }],
        [
            "가입을 마치지 않았으면",
            { id: 1, role: "admin", sessionVersion: 0 },
            { id: 1, profileCompleted: false, discordMfaEnabled: true },
        ],
    ])("%s 읽은 사용자 행을 돌려주지 않는다", async (_, row, cookie) => {
        mocks.session = { ...cookie };
        mocks.findUnique.mockResolvedValue(row);
        const { session, user } = await getSessionUser();
        expect(user).toBeNull();
        expect(session.id).toBeUndefined();
    });

    it("끊는 함수는 버전을 올리고 기록을 남긴다", async () => {
        const log = vi.spyOn(console, "warn").mockImplementation(() => {});
        await revokeUserSessions(5);
        expect(mocks.update).toHaveBeenCalledWith({
            where: { id: 5 },
            data: { sessionVersion: { increment: 1 } },
            select: { id: true },
        });
        expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({
            event: "auth.sessions-revoked",
            targetUserId: 5,
        });
        log.mockRestore();
    });
});

describe("세션 절대 수명", () => {
    beforeEach(() => {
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

describe("가입 미완료 세션", () => {
    beforeEach(() => {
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
