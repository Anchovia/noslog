import "server-only";

import { revalidatePath } from "next/cache";

import {
    bingoProgressSchema,
    bingoResetSchema,
} from "@/features/bingos/schemas/bingo-progress-schema";
import type { ActionResult } from "@/lib/actions/result";
import db from "@/lib/db";
import { translatorFor } from "@/lib/i18n/messages";
import { logServerError } from "@/lib/observability/server";
import { claimUploadTokenQuota } from "@/lib/upload-rate-limit";
import { getSessionUser } from "@/lib/user";

export type ToggleBingoCellResult = ActionResult<{ isCompleted: boolean }>;

// 현재 로그인한 사용자의 빙고 칸을 요청한 완료 상태로 저장합니다.
export async function setBingoCellCompletion(
    bingoCellId: number,
    isCompleted: boolean,
    requestedLocale = "ko"
): Promise<ToggleBingoCellResult> {
    const t = translatorFor(requestedLocale);
    const { session, user } = await getSessionUser();

    if (!user) {
        if (session.id) session.destroy();
        return {
            success: false,
            message: t("bingo.loginToSave"),
        };
    }

    if (!bingoProgressSchema.safeParse({ bingoCellId, isCompleted }).success) {
        return { success: false, message: t("bingo.invalidCell") };
    }

    let bingoId: number;
    try {
        if (!(await claimUploadTokenQuota(user.id, "bingo-write")).allowed)
            return { success: false, message: t("common.tooManyRequests") };
        const cell = await db.bingoCell.findUnique({
            where: { id: bingoCellId },
            select: {
                bingoId: true,
                bingo: {
                    select: {
                        status: true,
                    },
                },
            },
        });

        if (!cell) {
            return { success: false, message: t("bingo.cellNotFound") };
        }
        bingoId = cell.bingoId;

        const now = new Date();
        const isUnavailable = cell.bingo.status !== "published";

        if (isUnavailable) {
            return { success: false, message: t("bingo.unavailable") };
        }

        await db.bingoCellProgress.upsert({
            where: {
                userId_bingoCellId: {
                    userId: user.id,
                    bingoCellId,
                },
            },
            create: {
                bingoCellId,
                userId: user.id,
                isCompleted,
                completionSource: "manual",
                completedAt: isCompleted ? now : null,
            },
            update: {
                isCompleted,
                completionSource: "manual",
                completedAt: isCompleted ? now : null,
            },
        });
    } catch (error) {
        logServerError(error, {
            event: "bingo.progress.save.failed",
            routePath: "/bingo/[id]",
            routeType: "action",
        });
        return { success: false, message: t("bingo.saveError") };
    }

    revalidatePath("/bingo");
    revalidatePath(`/bingo/${bingoId}`);

    return { success: true, message: "", isCompleted };
}

export async function resetBingoProgress(
    bingoId: number,
    requestedLocale = "ko"
): Promise<ActionResult> {
    const t = translatorFor(requestedLocale);
    const { session, user } = await getSessionUser();
    if (!user) {
        if (session.id) session.destroy();
        return { success: false, message: t("bingo.loginToSave") };
    }
    if (!bingoResetSchema.safeParse({ bingoId }).success)
        return { success: false, message: t("bingo.invalidCell") };
    try {
        if (!(await claimUploadTokenQuota(user.id, "bingo-write")).allowed)
            return { success: false, message: t("common.tooManyRequests") };
        const bingo = await db.bingo.findFirst({
            where: { id: bingoId, status: "published" },
            select: { id: true },
        });
        if (!bingo) return { success: false, message: t("bingo.unavailable") };
        await db.bingoCellProgress.deleteMany({
            where: {
                userId: user.id,
                cell: { bingoId, bingo: { status: "published" } },
            },
        });
    } catch (error) {
        logServerError(error, {
            event: "bingo.progress.reset.failed",
            routePath: "/bingo/[id]",
            routeType: "action",
        });
        return { success: false, message: t("bingo.resetError") };
    }
    revalidatePath("/bingo");
    revalidatePath(`/bingo/${bingoId}`);
    return { success: true, message: t("bingo.resetSuccess") };
}
