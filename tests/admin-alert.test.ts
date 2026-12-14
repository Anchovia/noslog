import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    env: {
        serverEnv: {
            DISCORD_ADMIN_WEBHOOK_URL:
                "https://discord.com/api/webhooks/9/admin-token" as
                    string | undefined,
        },
    },
    afterCallbacks: [] as (() => unknown)[],
    logServerError: vi.fn(),
    claim: vi.fn(),
}));

vi.mock("@/lib/env/server", () => mocks.env);
vi.mock("@/lib/metadata/site", () => ({ SITE_URL: "https://noslog.app" }));
vi.mock("@/lib/observability/server", () => ({
    logServerError: mocks.logServerError,
}));
vi.mock("next/server", () => ({
    after: (callback: () => unknown) => mocks.afterCallbacks.push(callback),
}));
vi.mock("@/lib/upload-rate-limit", () => ({
    claimUploadTokenQuota: mocks.claim,
}));

import {
    ADMIN_ALERTS,
    type AdminAlertKind,
    buildAdminAlertMessage,
    notifyAdminTodo,
    sendAdminAlert,
} from "@/features/social/server/admin-alert";

const noWait = () => Promise.resolve();
const ok = () => new Response(null, { status: 204 });

beforeEach(() => {
    mocks.env.serverEnv.DISCORD_ADMIN_WEBHOOK_URL =
        "https://discord.com/api/webhooks/9/admin-token";
    mocks.afterCallbacks = [];
    mocks.logServerError.mockClear();
    mocks.claim.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("운영자 알림 문구", () => {
    it("대시보드 처리할 일과 같은 이름 · 링크로 종류마다 한 줄을 만든다", () => {
        const messages = (Object.keys(ADMIN_ALERTS) as AdminAlertKind[]).map(
            (kind) => buildAdminAlertMessage(kind).content
        );
        expect(messages).toEqual([
            "인증 심사 대기 새 건 https://noslog.app/admin/submissions?status=pending",
            "피드백 접수 새 건 https://noslog.app/admin/feedback?status=open",
            "오락실 제보 새 건 https://noslog.app/admin/feedback?status=open",
            "동기화 실패 새 건 https://noslog.app/admin/syncs?status=failed",
            "업데이트 대기 새 건 https://noslog.app/admin/catalog",
            "기여 제안 새 건 https://noslog.app/admin/contributions",
            "채보 검토 새 건 https://noslog.app/admin/contributions?kind=chart",
        ]);
    });

    it("임베드 없이 멘션을 막은 일반 메시지다", () => {
        const body = buildAdminAlertMessage("feedback");
        expect(body).toEqual({
            content: expect.any(String),
            allowed_mentions: { parse: [] },
        });
    });
});

describe("운영자 알림 보내기(가짜 디스코드 서버)", () => {
    it("운영자 웹훅 주소에 JSON 한 번 보낸다", async () => {
        const fetch = vi.fn().mockResolvedValue(ok());
        vi.stubGlobal("fetch", fetch);
        await sendAdminAlert("syncFailed", noWait);
        expect(fetch).toHaveBeenCalledTimes(1);
        const [url, init] = fetch.mock.calls[0]!;
        expect(url).toBe("https://discord.com/api/webhooks/9/admin-token");
        expect(init.method).toBe("POST");
        expect(JSON.parse(init.body)).toEqual({
            content:
                "동기화 실패 새 건 https://noslog.app/admin/syncs?status=failed",
            allowed_mentions: { parse: [] },
        });
    });

    it("환경 변수가 없으면 보내지 않는다", async () => {
        mocks.env.serverEnv.DISCORD_ADMIN_WEBHOOK_URL = undefined;
        const fetch = vi.fn();
        vi.stubGlobal("fetch", fetch);
        await sendAdminAlert("feedback", noWait);
        notifyAdminTodo("feedback");
        expect(fetch).not.toHaveBeenCalled();
        expect(mocks.afterCallbacks).toHaveLength(0);
    });

    it("429 는 알려 준 시간(상한 5초)만큼 기다린 뒤 다시 보내 성공하면 로그가 없다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(
                new Response("{}", {
                    status: 429,
                    headers: { "retry-after": "2" },
                })
            )
            .mockResolvedValueOnce(
                new Response("{}", {
                    status: 429,
                    headers: { "retry-after": "60" },
                })
            )
            .mockResolvedValueOnce(ok());
        vi.stubGlobal("fetch", fetch);
        const sleep = vi.fn().mockResolvedValue(undefined);
        await sendAdminAlert("proposal", sleep);
        expect(fetch).toHaveBeenCalledTimes(3);
        expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([2000, 5000]);
        expect(mocks.logServerError).not.toHaveBeenCalled();
    });

    it("5xx 와 네트워크 오류가 세 번 이어지면 로그만 남기고 던지지 않는다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(new Response("", { status: 502 }))
            .mockRejectedValueOnce(new DOMException("t", "TimeoutError"))
            .mockResolvedValueOnce(new Response("", { status: 503 }));
        vi.stubGlobal("fetch", fetch);
        await expect(sendAdminAlert("chartDraft", noWait)).resolves.toBe(
            undefined
        );
        expect(fetch).toHaveBeenCalledTimes(3);
        expect(mocks.logServerError).toHaveBeenCalledTimes(1);
        const message = (mocks.logServerError.mock.calls[0]![0] as Error)
            .message;
        expect(message).toBe("admin alert chartDraft failed: http_503");
        expect(message).not.toContain("admin-token");
    });

    it("웹훅이 없다는 404 같은 4xx 는 다시 보내지 않는다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValue(new Response("{}", { status: 404 }));
        vi.stubGlobal("fetch", fetch);
        await sendAdminAlert("catalogUpdate", noWait);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(mocks.logServerError).toHaveBeenCalledTimes(1);
    });

    it("notifyAdminTodo 는 응답 뒤(after)에 보내고 실패가 밖으로 나오지 않는다", async () => {
        const fetch = vi.fn().mockResolvedValue(ok());
        vi.stubGlobal("fetch", fetch);
        notifyAdminTodo("examSubmission");
        expect(fetch).not.toHaveBeenCalled();
        expect(mocks.afterCallbacks).toHaveLength(1);
        await mocks.afterCallbacks[0]!();
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(mocks.claim).not.toHaveBeenCalled();
    });

    it("한 사람의 알림이 한 시간 한도를 넘으면 보내지 않는다", async () => {
        const fetch = vi.fn().mockResolvedValue(ok());
        vi.stubGlobal("fetch", fetch);
        mocks.claim
            .mockResolvedValueOnce({ allowed: true, grantId: 1 })
            .mockResolvedValueOnce({ allowed: false, grantId: null });
        notifyAdminTodo("chartDraft", 7);
        notifyAdminTodo("chartDraft", 7);
        await mocks.afterCallbacks[0]!();
        await mocks.afterCallbacks[1]!();
        expect(mocks.claim).toHaveBeenCalledWith(7, "admin-alert");
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(mocks.logServerError).not.toHaveBeenCalled();
    });
});
