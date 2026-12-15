import "server-only";

import {
    networkFailure,
    retryOrDead,
    type SocialDeliveryResult,
} from "@/features/social/server/social-delivery";
import { getXAccess } from "@/features/social/server/x-token-store";

const X_API = "https://api.x.com/2";
/** X 요청 하나의 시간 상한입니다. */
export const X_TIMEOUT_MS = 15_000;
/** 글에 붙이는 이미지(tweet_image) 한도는 5MB 입니다(X 공식 문서) */
const X_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const X_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

async function failure(response: Response): Promise<SocialDeliveryResult> {
    let waitMs: number | undefined;
    if (response.status === 429) {
        // 한도가 풀리는 시각입니다(x-rate-limit-reset, 초 단위 에포크)
        const reset = Number(response.headers.get("x-rate-limit-reset"));
        if (Number.isFinite(reset) && reset > 0) {
            waitMs = Math.max(0, reset * 1000 - Date.now());
        }
    }
    return retryOrDead(response.status, `http_${response.status}`, waitMs);
}

async function xFetch(
    accessToken: string,
    method: "POST" | "DELETE",
    path: string,
    body?: unknown
) {
    return fetch(`${X_API}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(X_TIMEOUT_MS),
        cache: "no-store",
    });
}

/**
 * 배너를 내려받아 올립니다. 이미지 문제(없음, 5MB 초과, 형식)는 글만 올리도록 null로 답하고,
 * 429, 5xx 같은 일시 실패는 throw로 알려 글 올리기 전체를 다시 하게 합니다.
 */
async function uploadImage(accessToken: string, imageUrl: string) {
    if (!imageUrl.startsWith("https://")) return null;
    const image = await fetch(imageUrl, {
        signal: AbortSignal.timeout(X_TIMEOUT_MS),
        cache: "no-store",
    });
    if (!image.ok) {
        if (image.status >= 500) throw new Error("image_fetch_failed");
        return null;
    }
    const type = image.headers.get("content-type")?.split(";")[0]?.trim();
    if (!type || !X_IMAGE_TYPES.includes(type)) return null;
    const bytes = Buffer.from(await image.arrayBuffer());
    if (bytes.length === 0 || bytes.length > X_IMAGE_MAX_BYTES) return null;
    const response = await xFetch(accessToken, "POST", "/media/upload", {
        media: bytes.toString("base64"),
        media_category: "tweet_image",
    });
    if (response.status === 429 || response.status >= 500) {
        throw new Error(`media_upload_${response.status}`);
    }
    if (!response.ok) return null;
    const json = (await response.json().catch(() => null)) as {
        data?: { id?: unknown };
    } | null;
    return typeof json?.data?.id === "string" ? json.data.id : null;
}

export async function createXPost(draft: {
    text: string;
    imageUrl: string | null;
}): Promise<SocialDeliveryResult> {
    const access = await getXAccess();
    if (!access.ok) return { kind: "retry", status: null, error: access.error };
    try {
        const mediaId = draft.imageUrl
            ? await uploadImage(access.accessToken, draft.imageUrl)
            : null;
        const response = await xFetch(access.accessToken, "POST", "/tweets", {
            text: draft.text,
            ...(mediaId ? { media: { media_ids: [mediaId] } } : {}),
        });
        if (!response.ok) return await failure(response);
        const json = (await response.json().catch(() => null)) as {
            data?: { id?: unknown };
        } | null;
        if (typeof json?.data?.id !== "string") {
            return { kind: "dead", status: response.status, error: "no_id" };
        }
        return {
            kind: "delivered",
            status: response.status,
            externalId: json.data.id,
        };
    } catch (error) {
        return networkFailure(error);
    }
}

export async function deleteXPost(
    postId: string
): Promise<SocialDeliveryResult> {
    const access = await getXAccess();
    if (!access.ok) return { kind: "retry", status: null, error: access.error };
    try {
        const response = await xFetch(
            access.accessToken,
            "DELETE",
            `/tweets/${encodeURIComponent(postId)}`
        );
        // 이미 지워진 글은 지운 것과 같습니다.
        if (response.status === 404) {
            return { kind: "delivered", status: 404, externalId: null };
        }
        if (!response.ok) return await failure(response);
        return { kind: "delivered", status: response.status, externalId: null };
    } catch (error) {
        return networkFailure(error);
    }
}

/** 공식 NOSTALGIA X의 글을 @noslog77 이 리포스트합니다(인용은 Enterprise 요금제 전용이라 쓰지 않습니다) */
export async function repostOnX(postId: string): Promise<SocialDeliveryResult> {
    const access = await getXAccess();
    if (!access.ok) return { kind: "retry", status: null, error: access.error };
    try {
        const response = await xFetch(
            access.accessToken,
            "POST",
            `/users/${encodeURIComponent(access.xUserId)}/retweets`,
            { tweet_id: postId }
        );
        if (!response.ok) return await failure(response);
        return { kind: "delivered", status: response.status };
    } catch (error) {
        return networkFailure(error);
    }
}
