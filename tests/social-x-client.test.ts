import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getXAccess: vi.fn() }));
vi.mock("@/features/social/server/x-token-store", () => ({
    getXAccess: mocks.getXAccess,
}));

import {
    createXPost,
    deleteXPost,
    repostOnX,
} from "@/features/social/server/x-client";

const draft = {
    text: "공지\nhttps://noslog.app/ko/announcements/a",
    imageUrl: "https://blob.example/b.png",
};
const json = (
    value: unknown,
    status = 200,
    headers: Record<string, string> = {}
) => new Response(JSON.stringify(value), { status, headers });
const image = () =>
    new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "content-type": "image/png" },
    });

afterEach(() => {
    vi.unstubAllGlobals();
    mocks.getXAccess.mockResolvedValue({
        ok: true,
        accessToken: "access",
        xUserId: "77",
    });
});
mocks.getXAccess.mockResolvedValue({
    ok: true,
    accessToken: "access",
    xUserId: "77",
});

describe("X 쓰기", () => {
    it("배너를 올려 media id 를 글에 붙이고 글 id 를 돌려준다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(image())
            .mockResolvedValueOnce(json({ data: { id: "media-1" } }))
            .mockResolvedValueOnce(json({ data: { id: "tweet-1" } }, 201));
        vi.stubGlobal("fetch", fetch);
        expect(await createXPost(draft)).toEqual({
            kind: "delivered",
            status: 201,
            externalId: "tweet-1",
        });
        const [, upload, post] = fetch.mock.calls;
        expect(upload![0]).toBe("https://api.x.com/2/media/upload");
        expect(JSON.parse(upload![1].body)).toEqual({
            media: Buffer.from([1, 2, 3]).toString("base64"),
            media_category: "tweet_image",
        });
        expect(upload![1].headers.Authorization).toBe("Bearer access");
        expect(post![0]).toBe("https://api.x.com/2/tweets");
        expect(JSON.parse(post![1].body)).toEqual({
            text: draft.text,
            media: { media_ids: ["media-1"] },
        });
    });

    it("이미지를 못 쓰면(형식 · 없음) 글만 올리고, 이미지 서버가 일시 실패면 글 올리기를 다시 하게 한다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(
                new Response("x", { headers: { "content-type": "text/html" } })
            )
            .mockResolvedValueOnce(json({ data: { id: "tweet-2" } }, 201));
        vi.stubGlobal("fetch", fetch);
        await createXPost(draft);
        expect(JSON.parse(fetch.mock.calls[1]![1].body)).toEqual({
            text: draft.text,
        });

        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValueOnce(new Response("", { status: 503 }))
        );
        expect(await createXPost(draft)).toMatchObject({ kind: "retry" });
    });

    it("429 는 x-rate-limit-reset 까지 기다려 다시, 403 중복 글 같은 4xx 는 dead", async () => {
        const reset = String(Math.floor(Date.now() / 1000) + 600);
        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockResolvedValueOnce(
                    json({}, 429, { "x-rate-limit-reset": reset })
                )
                .mockResolvedValueOnce(json({ title: "Forbidden" }, 403))
        );
        const limited = await createXPost({ ...draft, imageUrl: null });
        expect(limited).toMatchObject({ kind: "retry", status: 429 });
        expect(
            (limited as { retryAfterMs: number }).retryAfterMs
        ).toBeGreaterThan(590_000);
        expect(await createXPost({ ...draft, imageUrl: null })).toMatchObject({
            kind: "dead",
            status: 403,
        });
    });

    it("지우기는 DELETE, 이미 없는 글(404)은 지운 것으로 본다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(json({ data: { deleted: true } }))
            .mockResolvedValueOnce(json({}, 404));
        vi.stubGlobal("fetch", fetch);
        expect(await deleteXPost("t-1")).toMatchObject({
            kind: "delivered",
            externalId: null,
        });
        expect(await deleteXPost("t-2")).toMatchObject({
            kind: "delivered",
            externalId: null,
        });
        expect(fetch.mock.calls[0]![0]).toBe("https://api.x.com/2/tweets/t-1");
        expect(fetch.mock.calls[0]![1].method).toBe("DELETE");
    });

    it("리포스트는 연결한 계정 id 의 retweets 에 tweet_id 를 보낸다", async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(json({ data: { retweeted: true } }));
        vi.stubGlobal("fetch", fetch);
        expect(await repostOnX("999")).toEqual({
            kind: "delivered",
            status: 200,
        });
        expect(fetch.mock.calls[0]![0]).toBe(
            "https://api.x.com/2/users/77/retweets"
        );
        expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({
            tweet_id: "999",
        });
    });

    it("X 가 연결되지 않았으면 보내지 않고 다시 보낼 줄로 둔다", async () => {
        const fetch = vi.fn();
        vi.stubGlobal("fetch", fetch);
        mocks.getXAccess.mockResolvedValue({
            ok: false,
            error: "x_not_connected",
        });
        expect(await repostOnX("1")).toEqual({
            kind: "retry",
            status: null,
            error: "x_not_connected",
        });
        expect(fetch).not.toHaveBeenCalled();
    });
});
