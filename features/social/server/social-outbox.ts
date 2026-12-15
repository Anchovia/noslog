import "server-only";

import type {
    Prisma,
    SocialAction,
    SocialChannel,
    SocialSource,
} from "@prisma/client";

import { isDiscordConfigured } from "@/features/social/server/discord-webhook";
import type { SocialDeliveryResult } from "@/features/social/server/social-delivery";
import { sendSocialMessage } from "@/features/social/server/social-senders";
import { X_TIMEOUT_MS } from "@/features/social/server/x-client";
import {
    isXConfigured,
    X_REFRESH_TX_MAX_WAIT_MS,
    X_REFRESH_TX_TIMEOUT_MS,
    X_TOKEN_TIMEOUT_MS,
} from "@/features/social/server/x-token-store";
import {
    isSocialContent,
    type SocialContent,
} from "@/features/social/types/social-content";
import db from "@/lib/db";
import { logServerError } from "@/lib/observability/server";

/** 못 보낸 글은 하루 동안 다시 보냅니다. */
const GIVE_UP_AFTER_MS = 24 * 60 * 60 * 1000;
const BACKOFF_BASE_MS = 10_000;
const BACKOFF_CAP_MS = 60 * 60 * 1000;
// 한 번 실행은 cron의 maxDuration 안에 끝나야 합니다. 끊기면 올라간 뒤 기록 전인 줄이 다시 나가 중복됩니다.
// 줄 하나가 가장 오래 걸리는 경우를 기준으로 삼습니다. X에서는 토큰 갱신 트랜잭션의 대기(잠금 대기 포함 상한), 트랜잭션 timeout이 끊지 못하는 갱신 요청, 이미지 내려받기, 업로드, 글쓰기가 모두 시간 상한까지 걸립니다.
// 남은 시간이 그보다 클 때만 새 줄을 시작합니다. 디스코드는 한 번 호출이라 이보다 짧습니다
// route.ts의 maxDuration은 정적 값이라 여기서 가져다 쓸 수 없습니다. 두 값이 같은지는 테스트가 지킵니다.
export const CRON_MAX_DURATION_MS = 120_000;
export const LINE_WORST_MS =
    X_REFRESH_TX_MAX_WAIT_MS +
    X_REFRESH_TX_TIMEOUT_MS +
    X_TOKEN_TIMEOUT_MS +
    3 * X_TIMEOUT_MS;
// DB 쿼리(줄 가져오기, 결과 기록)에는 시간 상한이 없습니다(풀러 연결에는 세션 SET을 쓰지 않습니다). 그만큼을 여유로 덮습니다.
export const CRON_SAFETY_MARGIN_MS = 20_000;
// 예산을 넘겨 못 처리한 줄도 다음 실행이 집지 못하는 시간입니다.
const LOCK_SECONDS = 300;

/** AWS Full Jitter 입니다. 0 부터 min(상한, 기본 x 2^시도) 사이에서 무작위로 고릅니다. */
export function nextSocialAttemptDelay(attempts: number, random = Math.random) {
    const ceiling = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempts);
    return Math.round(random() * ceiling);
}

interface PlannedMessage {
    channel: SocialChannel;
    action: SocialAction;
    payload: Prisma.InputJsonValue;
}

function configuredChannels(): SocialChannel[] {
    const channels: SocialChannel[] = [];
    if (isDiscordConfigured()) channels.push("discord");
    if (isXConfigured()) channels.push("x");
    return channels;
}

async function addMessage(
    tx: Prisma.TransactionClient,
    source: SocialSource,
    sourceId: string,
    planned: PlannedMessage,
    postData: { deletedAt: Date | null } | null
) {
    const post = await tx.socialPost.upsert({
        where: {
            source_sourceId_channel: {
                source,
                sourceId,
                channel: planned.channel,
            },
        },
        create: {
            source,
            sourceId,
            channel: planned.channel,
            deletedAt: postData?.deletedAt ?? null,
        },
        update: postData ? { deletedAt: postData.deletedAt } : {},
        select: { id: true },
    });
    await tx.socialOutboxMessage.create({
        data: {
            postId: post.id,
            action: planned.action,
            payload: planned.payload,
            giveUpAt: new Date(Date.now() + GIVE_UP_AFTER_MS),
        },
    });
}

/**
 * 원본이 공개 상태일 때(처음 공개, 공개 중 수정) 보낼 줄을 넣습니다. 상태를 바꾸는 같은 트랜잭션 안에서 부릅니다.
 * 처음이거나 내렸다가 다시 공개한 글은 새로 올리고, 이미 올라간 글은 디스코드만 고칩니다(X 글은 고치지 않고 삭제만 반영합니다)
 */
export async function enqueueSocialPublish(
    tx: Prisma.TransactionClient,
    source: SocialSource,
    sourceId: string,
    content: SocialContent
) {
    for (const channel of configuredChannels()) {
        const existing = await tx.socialPost.findUnique({
            where: {
                source_sourceId_channel: { source, sourceId, channel },
            },
            select: { deletedAt: true },
        });
        if (source === "official_x") {
            // 공식 X 새 글은 같은 글을 두 번 올리지 않습니다.
            if (existing) continue;
            await addMessage(
                tx,
                source,
                sourceId,
                {
                    channel,
                    action: channel === "x" ? "repost" : "create",
                    payload: content,
                },
                null
            );
            continue;
        }
        if (!existing || existing.deletedAt) {
            await addMessage(
                tx,
                source,
                sourceId,
                { channel, action: "create", payload: content },
                { deletedAt: null }
            );
        } else if (channel === "discord") {
            await addMessage(
                tx,
                source,
                sourceId,
                { channel, action: "update", payload: content },
                null
            );
        }
    }
}

/** 원본이 내려가거나 지워졌을 때 올라간 글을 지우는 줄을 넣습니다. 올라간 적 없거나 이미 지운 글은 넣지 않습니다. */
export async function enqueueSocialRemoval(
    tx: Prisma.TransactionClient,
    source: SocialSource,
    sourceId: string
) {
    for (const channel of configuredChannels()) {
        const existing = await tx.socialPost.findUnique({
            where: {
                source_sourceId_channel: { source, sourceId, channel },
            },
            select: { deletedAt: true },
        });
        if (!existing || existing.deletedAt) continue;
        await addMessage(
            tx,
            source,
            sourceId,
            { channel, action: "delete", payload: {} },
            { deletedAt: new Date() }
        );
    }
}

export interface ClaimedSocialMessage {
    id: string;
    action: SocialAction;
    payload: Prisma.JsonValue;
    attempts: number;
    giveUpAt: Date;
    post: {
        id: string;
        source: SocialSource;
        sourceId: string;
        channel: SocialChannel;
        externalId: string | null;
        deletedAt: Date | null;
    };
}

export type SocialSender = (
    message: ClaimedSocialMessage,
    content: SocialContent | null
) => Promise<SocialDeliveryResult>;

/**
 * 보낼 때가 된 줄을 잠그고 가져옵니다(FOR UPDATE SKIP LOCKED, 여러 실행이 같은 줄을 집지 않게).
 * 같은 글에 앞선 줄(올리기)이 아직 대기 중이면 뒤 줄(고치기, 지우기)은 집지 않습니다. 올리기 전에 고치는 일을 막습니다.
 */
async function claimDueMessages(limit: number) {
    const rows = await db.$queryRaw<{ id: string }[]>`
        UPDATE social_outbox_messages
        SET locked_until = now() + make_interval(secs => ${LOCK_SECONDS})
        WHERE id IN (
            SELECT m.id FROM social_outbox_messages m
            WHERE m.status = 'pending'
              AND m.next_attempt_at <= now()
              AND (m.locked_until IS NULL OR m.locked_until < now())
              AND NOT EXISTS (
                  SELECT 1 FROM social_outbox_messages earlier
                  WHERE earlier.post_id = m.post_id
                    AND earlier.status = 'pending'
                    AND earlier.created_at < m.created_at
              )
            ORDER BY m.created_at
            LIMIT ${limit}
            FOR UPDATE OF m SKIP LOCKED
        )
        RETURNING id`;
    if (rows.length === 0) return [];
    return db.socialOutboxMessage.findMany({
        where: { id: { in: rows.map((row) => row.id) } },
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            action: true,
            payload: true,
            attempts: true,
            giveUpAt: true,
            post: {
                select: {
                    id: true,
                    source: true,
                    sourceId: true,
                    channel: true,
                    externalId: true,
                    deletedAt: true,
                },
            },
        },
    });
}

export async function dispatchSocialOutbox({
    limit = 10,
    sender = sendSocialMessage,
    maxDurationMs = CRON_MAX_DURATION_MS,
    lineWorstMs = LINE_WORST_MS,
    marginMs = CRON_SAFETY_MARGIN_MS,
}: {
    limit?: number;
    sender?: SocialSender;
    maxDurationMs?: number;
    lineWorstMs?: number;
    marginMs?: number;
} = {}) {
    const startedAt = Date.now();
    const messages = await claimDueMessages(limit);
    let delivered = 0;
    for (const message of messages) {
        if (Date.now() - startedAt + lineWorstMs + marginMs > maxDurationMs) {
            // 시간이 다 됐습니다. 잠금만 풀어 다음 실행이 바로 집게 합니다.
            await db.socialOutboxMessage.update({
                where: { id: message.id },
                data: { lockedUntil: null },
            });
            continue;
        }
        const now = new Date();
        const content = isSocialContent(message.payload)
            ? message.payload
            : null;
        let result: SocialDeliveryResult;
        try {
            result = await sender(message, content);
        } catch (error) {
            logServerError(error, { event: "social_outbox_send" });
            result = { kind: "retry", status: null, error: "sender_error" };
        }
        if (result.kind === "delivered" || result.kind === "skipped") {
            if (result.kind === "delivered") delivered += 1;
            await db.$transaction([
                db.socialOutboxMessage.update({
                    where: { id: message.id },
                    data: {
                        status: "delivered",
                        deliveredAt: now,
                        lastHttpStatus:
                            result.kind === "delivered" ? result.status : null,
                        lastError:
                            result.kind === "skipped" ? result.reason : null,
                        lockedUntil: null,
                    },
                }),
                ...(result.kind === "delivered" &&
                result.externalId !== undefined
                    ? [
                          db.socialPost.update({
                              where: { id: message.post.id },
                              data: { externalId: result.externalId },
                          }),
                      ]
                    : []),
            ]);
            continue;
        }
        const retry = result.kind === "retry";
        const attempts = message.attempts + 1;
        const giveUp = !retry || message.giveUpAt <= now;
        await db.socialOutboxMessage.update({
            where: { id: message.id },
            data: {
                attempts,
                status: giveUp ? "dead" : "pending",
                lastHttpStatus: result.status,
                lastError: result.error,
                lockedUntil: null,
                nextAttemptAt: new Date(
                    now.getTime() +
                        Math.max(
                            result.kind === "retry"
                                ? (result.retryAfterMs ?? 0)
                                : 0,
                            nextSocialAttemptDelay(attempts)
                        )
                ),
            },
        });
    }
    return { claimed: messages.length, delivered };
}
