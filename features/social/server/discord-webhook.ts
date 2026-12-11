import "server-only";

import {
    networkFailure,
    retryOrDead,
    type SocialDeliveryResult,
} from "@/features/social/server/social-delivery";
import type { DiscordMessageBody } from "@/features/social/server/social-message-format";
import { serverEnv } from "@/lib/env/server";

const DISCORD_TIMEOUT_MS = 10_000;

export function isDiscordConfigured() {
    return Boolean(serverEnv.DISCORD_WEBHOOK_URL);
}

async function retryAfterMs(response: Response) {
    const header = Number(response.headers.get("retry-after"));
    if (Number.isFinite(header) && header > 0) return Math.ceil(header * 1000);
    const body = (await response.json().catch(() => null)) as {
        retry_after?: unknown;
    } | null;
    return typeof body?.retry_after === "number"
        ? Math.ceil(body.retry_after * 1000)
        : undefined;
}

async function call(
    method: "POST" | "PATCH" | "DELETE",
    path: string,
    body?: DiscordMessageBody
) {
    const base = serverEnv.DISCORD_WEBHOOK_URL;
    if (!base) throw new Error("DISCORD_WEBHOOK_URL is not configured");
    return fetch(`${base}${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS),
        cache: "no-store",
    });
}

async function failure(response: Response): Promise<SocialDeliveryResult> {
    return retryOrDead(
        response.status,
        `http_${response.status}`,
        response.status === 429 ? await retryAfterMs(response) : undefined
    );
}

/** 웹훅으로 새 메시지를 올립니다. wait=true라야 메시지 id를 받고 그 id로 나중에 고치거나 지웁니다. */
export async function sendDiscordMessage(
    body: DiscordMessageBody
): Promise<SocialDeliveryResult> {
    try {
        const response = await call("POST", "?wait=true", body);
        if (!response.ok) return await failure(response);
        const json = (await response.json().catch(() => null)) as {
            id?: unknown;
        } | null;
        if (typeof json?.id !== "string") {
            return { kind: "dead", status: response.status, error: "no_id" };
        }
        return {
            kind: "delivered",
            status: response.status,
            externalId: json.id,
        };
    } catch (error) {
        return networkFailure(error);
    }
}

export async function editDiscordMessage(
    messageId: string,
    body: DiscordMessageBody
): Promise<SocialDeliveryResult> {
    try {
        const response = await call("PATCH", `/messages/${messageId}`, body);
        if (response.status === 404) {
            return { kind: "dead", status: 404, error: "message_missing" };
        }
        if (!response.ok) return await failure(response);
        return { kind: "delivered", status: response.status };
    } catch (error) {
        return networkFailure(error);
    }
}

export async function deleteDiscordMessage(
    messageId: string
): Promise<SocialDeliveryResult> {
    try {
        const response = await call("DELETE", `/messages/${messageId}`);
        // 이미 지워진 메시지는 지운 것과 같습니다.
        if (response.status === 404) {
            return { kind: "delivered", status: 404, externalId: null };
        }
        if (!response.ok) return await failure(response);
        return { kind: "delivered", status: response.status, externalId: null };
    } catch (error) {
        return networkFailure(error);
    }
}

export function isDiscordAdminConfigured() {
    return Boolean(serverEnv.DISCORD_ADMIN_WEBHOOK_URL);
}

/** 운영자 전용 채널 웹훅으로 일반 메시지 한 줄을 보냅니다. 메시지 id를 쓰지 않아 wait 없이 보냅니다. */
export async function sendDiscordAdminMessage(
    body: DiscordMessageBody
): Promise<SocialDeliveryResult> {
    const base = serverEnv.DISCORD_ADMIN_WEBHOOK_URL;
    if (!base) throw new Error("DISCORD_ADMIN_WEBHOOK_URL is not configured");
    try {
        const response = await fetch(base, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS),
            cache: "no-store",
        });
        if (!response.ok) return await failure(response);
        return { kind: "delivered", status: response.status };
    } catch (error) {
        return networkFailure(error);
    }
}
