import { afterEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
    serverEnv: {
        DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1/token",
    } as Record<string, string | undefined>,
}));
vi.mock("@/lib/env/server", () => env);

import {
    deleteDiscordMessage,
    editDiscordMessage,
    sendDiscordMessage,
} from "@/features/social/server/discord-webhook";

const body = { content: "x", allowed_mentions: { parse: [] as [] } };

afterEach(() => vi.unstubAllGlobals());

describe("디스코드 웹훅", () => {
    it("wait=true 로 보내 메시지 id 를 받는다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValue(
                new Response(JSON.stringify({ id: "555" }), { status: 200 })
            );
        vi.stubGlobal("fetch", fetch);
        expect(await sendDiscordMessage(body)).toEqual({
            kind: "delivered",
            status: 200,
            externalId: "555",
        });
        expect(fetch.mock.calls[0]![0]).toBe(
            "https://discord.com/api/webhooks/1/token?wait=true"
        );
        expect(fetch.mock.calls[0]![1].method).toBe("POST");
    });

    it("고치기는 PATCH, 지우기는 DELETE 로 그 메시지 주소에 보낸다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(new Response("{}", { status: 200 }))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        vi.stubGlobal("fetch", fetch);
        await editDiscordMessage("555", body);
        expect(await deleteDiscordMessage("555")).toEqual({
            kind: "delivered",
            status: 204,
            externalId: null,
        });
        expect(
            fetch.mock.calls.map(([url, init]) => [url, init.method])
        ).toEqual([
            ["https://discord.com/api/webhooks/1/token/messages/555", "PATCH"],
            ["https://discord.com/api/webhooks/1/token/messages/555", "DELETE"],
        ]);
    });

    it("429 는 Retry-After 만큼 기다려 다시, 5xx 와 네트워크 오류도 다시", async () => {
        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockResolvedValueOnce(
                    new Response("{}", {
                        status: 429,
                        headers: { "retry-after": "2.5" },
                    })
                )
                .mockResolvedValueOnce(new Response("", { status: 502 }))
                .mockRejectedValueOnce(new DOMException("t", "TimeoutError"))
        );
        expect(await sendDiscordMessage(body)).toEqual({
            kind: "retry",
            status: 429,
            error: "http_429",
            retryAfterMs: 2500,
        });
        expect(await sendDiscordMessage(body)).toMatchObject({
            kind: "retry",
            status: 502,
        });
        expect(await sendDiscordMessage(body)).toEqual({
            kind: "retry",
            status: null,
            error: "TimeoutError",
        });
    });

    it("웹훅이 없다는 404 · 잘못된 요청 400 은 다시 보내지 않고, 이미 지운 메시지 삭제 404 는 지운 것으로 본다", async () => {
        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockResolvedValueOnce(new Response("{}", { status: 404 }))
                .mockResolvedValueOnce(new Response("{}", { status: 400 }))
                .mockResolvedValueOnce(new Response("{}", { status: 404 }))
                .mockResolvedValueOnce(new Response("{}", { status: 404 }))
        );
        expect(await sendDiscordMessage(body)).toMatchObject({
            kind: "dead",
            status: 404,
        });
        expect(await sendDiscordMessage(body)).toMatchObject({
            kind: "dead",
            status: 400,
        });
        expect(await editDiscordMessage("1", body)).toMatchObject({
            kind: "dead",
            error: "message_missing",
        });
        expect(await deleteDiscordMessage("1")).toMatchObject({
            kind: "delivered",
            externalId: null,
        });
    });
});
