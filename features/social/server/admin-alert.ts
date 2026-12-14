import "server-only";

import { after } from "next/server";

import {
    isDiscordAdminConfigured,
    sendDiscordAdminMessage,
} from "@/features/social/server/discord-webhook";
import { SITE_URL } from "@/lib/metadata/site";
import { logServerError } from "@/lib/observability/server";
import { claimUploadTokenQuota } from "@/lib/upload-rate-limit";

/** 관리자 대시보드 처리할 일 표와 같은 이름과 링크입니다. 새 건이 생기는 자리마다 종류 하나를 겁니다. */
export const ADMIN_ALERTS = {
    examSubmission: {
        label: "인증 심사 대기",
        href: "/admin/submissions?status=pending",
    },
    feedback: { label: "피드백 접수", href: "/admin/feedback?status=open" },
    arcadeReport: { label: "오락실 제보", href: "/admin/feedback?status=open" },
    syncFailed: { label: "동기화 실패", href: "/admin/syncs?status=failed" },
    catalogUpdate: { label: "업데이트 대기", href: "/admin/catalog" },
    proposal: { label: "기여 제안", href: "/admin/contributions" },
    chartDraft: {
        label: "채보 검토",
        href: "/admin/contributions?kind=chart",
    },
} as const;

export type AdminAlertKind = keyof typeof ADMIN_ALERTS;

const MAX_ATTEMPTS = 3;
const MAX_WAIT_MS = 5_000;

export function buildAdminAlertMessage(kind: AdminAlertKind, base = SITE_URL) {
    const { label, href } = ADMIN_ALERTS[kind];
    return {
        content: `${label} 새 건 ${base}${href}`,
        allowed_mentions: { parse: [] as [] },
    };
}

function wait(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/**
 * 운영자 채널에 알림 한 줄을 보냅니다. 429, 5xx, 네트워크 오류는 몇 번 다시 보내고, 끝내 안 되면 로그만 남깁니다
 * (보낼 일 대기열 표를 쓰지 않아 크론 재시도는 없습니다)
 */
export async function sendAdminAlert(
    kind: AdminAlertKind,
    sleep: (ms: number) => Promise<void> = wait
) {
    if (!isDiscordAdminConfigured()) return;
    const body = buildAdminAlertMessage(kind);
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
        const result = await sendDiscordAdminMessage(body);
        if (result.kind === "delivered") return;
        if (result.kind === "skipped") return;
        if (result.kind === "dead" || attempt === MAX_ATTEMPTS) {
            logServerError(
                new Error(`admin alert ${kind} failed: ${result.error}`),
                { event: "admin_alert_failed" }
            );
            return;
        }
        await sleep(
            Math.min(MAX_WAIT_MS, result.retryAfterMs ?? attempt * 1_000)
        );
    }
}

/**
 * 새 건을 저장한 뒤 응답 뒤에 알립니다. 알림이 실패해도 요청은 실패하지 않습니다.
 * 한 사람이 거듭 만들 수 있는 건은 `fromUserId`를 넘깁니다. 그 사람의 알림이 한 시간 한도를 넘으면 건은 그대로 두고 알림만 건너뜁니다.
 * 한 계정이 웹훅 한도를 채우면 다른 알림이 버려지기 때문입니다.
 */
export function notifyAdminTodo(kind: AdminAlertKind, fromUserId?: number) {
    if (!isDiscordAdminConfigured()) return;
    after(async () => {
        try {
            if (
                fromUserId !== undefined &&
                !(await claimUploadTokenQuota(fromUserId, "admin-alert"))
                    .allowed
            )
                return;
            await sendAdminAlert(kind);
        } catch (error) {
            logServerError(error, { event: "admin_alert_failed" });
        }
    });
}
