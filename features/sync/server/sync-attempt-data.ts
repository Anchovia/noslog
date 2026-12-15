import "server-only";

import { notifyAdminTodo } from "@/features/social/server/admin-alert";
import db from "@/lib/db";

// 동기화 시도 기록(DataSync) 읽기와 쓰기입니다(동기화 API에서 옮겼습니다)
const SYNC_COOLDOWN_MS = 30 * 1000;
const SYNC_PROCESSING_TIMEOUT_MS = 5 * 60 * 1000;

export type SyncAttemptResult =
    | { allowed: true; syncId: number; previousCompleted: boolean }
    | { allowed: false; reason: "processing" | "cooldown"; retryAfter: number };

type SyncBlock = Extract<SyncAttemptResult, { allowed: false }>;

// 처리 중인 시도가 있거나 직전 시도가 너무 가까우면 막는 이유를 돌려줍니다. 처리 시간이 지난 시도는 막지 않습니다.
function syncBlockOf(
    latestSync: { status: string; startedAt: Date } | null,
    now: Date
): SyncBlock | null {
    if (!latestSync) return null;
    const elapsed = now.getTime() - latestSync.startedAt.getTime();
    const processing = latestSync.status === "processing";
    const waitMs = processing ? SYNC_PROCESSING_TIMEOUT_MS : SYNC_COOLDOWN_MS;
    if (elapsed >= waitMs) return null;
    return {
        allowed: false,
        reason: processing ? "processing" : "cooldown",
        retryAfter: Math.max(1, Math.ceil((waitMs - elapsed) / 1000)),
    };
}

/**
 * 전체 채보를 읽기 전에 보는 읽기 전용 확인입니다. 막힌 사람의 요청에 채보 읽기 비용을 쓰지 않습니다.
 * 시작 여부는 createSyncAttempt가 잠금 안에서 다시 정합니다.
 */
export async function getSyncBlock(userId: number): Promise<SyncBlock | null> {
    const latestSync = await db.dataSync.findFirst({
        where: { userId: userId },
        select: { status: true, startedAt: true },
        orderBy: { startedAt: "desc" },
    });
    return syncBlockOf(latestSync, new Date());
}

/** 연동 토큰 확인과 권한과 동기화 전 Grd를 담습니다. Grd가 바뀌었는지로 공용 캐시를 비웁니다. */
export function getSyncUser(userId: number) {
    return db.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            syncTokenVersion: true,
            role: true,
            stats: { select: { gradeBasic: true, gradeRecital: true } },
        },
    });
}

// 사용자별 DB 잠금으로 여러 서버 인스턴스에서도 동기화 시작을 직렬로 처리합니다.
export async function createSyncAttempt(
    userId: number,
    syncScope: "full" | "recent",
    receivedPlays: number
): Promise<SyncAttemptResult> {
    let timedOut = false;
    const attempt = await db.$transaction<SyncAttemptResult>(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(73051, ${userId}::integer)`;

        const now = new Date();
        const latestSync = await tx.dataSync.findFirst({
            where: { userId: userId },
            select: { id: true, status: true, startedAt: true },
            orderBy: { startedAt: "desc" },
        });

        const blocked = syncBlockOf(latestSync, now);
        if (blocked) return blocked;
        if (latestSync?.status === "processing") {
            await tx.dataSync.update({
                where: { id: latestSync.id },
                data: {
                    status: "failed",
                    errorMessage: "동기화 처리 시간이 초과되었습니다.",
                    completedAt: now,
                },
            });
            timedOut = true;
        }

        const sync = await tx.dataSync.create({
            data: {
                userId: userId,
                syncScope: syncScope,
                receivedPlays: receivedPlays,
            },
            select: { id: true },
        });
        return {
            allowed: true,
            syncId: sync.id,
            previousCompleted: latestSync?.status === "completed",
        };
    });
    // 처리 시간이 지난 이전 시도를 실패로 닫은 것도 새 실패 건입니다.
    if (timedOut) notifyAdminTodo("syncFailed", userId);
    return attempt;
}

/** 처리를 마친 시도입니다. 안내(제외한 채보 등)가 있으면 errorMessage에 남깁니다. */
export async function completeSyncAttempt(
    syncId: number,
    result: {
        insertedPlays: number;
        changedRecords: number;
        notice: string | null;
    }
) {
    await db.dataSync.update({
        where: { id: syncId },
        data: {
            status: "completed",
            insertedPlays: result.insertedPlays,
            changedRecords: result.changedRecords,
            errorMessage: result.notice,
            completedAt: new Date(),
        },
    });
}

/** 처리 중 실패한 시도입니다. */
export async function failSyncAttempt(
    syncId: number,
    userId: number,
    message: string
) {
    await db.dataSync.update({
        where: { id: syncId },
        data: {
            status: "failed",
            errorMessage: message,
            completedAt: new Date(),
        },
    });
    notifyAdminTodo("syncFailed", userId);
}
