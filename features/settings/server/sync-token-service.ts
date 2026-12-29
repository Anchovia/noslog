import "server-only";

import { revalidatePath } from "next/cache";

import { syncTokenRequestSchema } from "@/features/settings/schemas/sync-token-schema";
import type { ActionResult } from "@/lib/actions/result";
import db from "@/lib/db";
import { createTranslator, getMessages } from "@/lib/i18n/messages";
import { type Locale } from "@/lib/i18n/routing";
import { logServerError } from "@/lib/observability/server";
import getSession from "@/lib/session";
import { claimUploadTokenQuota } from "@/lib/upload-rate-limit";

export async function regenerateSyncToken(
    requestedLocale?: Locale
): Promise<ActionResult> {
    const { locale } = syncTokenRequestSchema.parse({
        locale: requestedLocale,
    });
    const t = createTranslator(getMessages(locale));
    const session = await getSession();
    if (!session.id) {
        return {
            success: false,
            message: t("sync.loginRequired"),
        };
    }

    try {
        if (!(await claimUploadTokenQuota(session.id, "settings-save")).allowed)
            return { success: false, message: t("common.tooManyRequests") };
        await db.user.update({
            where: { id: session.id },
            data: { syncTokenVersion: { increment: 1 } },
        });

        // proxy가 언어 경로를 언어 없는 경로로 바꿔 넘기므로 그 경로를 비웁니다.
        revalidatePath("/bookmarklet");
        return {
            success: true,
            message: t("sync.regenerateSuccess"),
        };
    } catch (error) {
        logServerError(error, {
            event: "profile.sync-token.regenerate.failed",
            routePath: "/bookmarklet",
            routeType: "action",
        });
        return {
            success: false,
            message: t("sync.regenerateError"),
        };
    }
}
