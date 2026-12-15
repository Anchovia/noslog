import "server-only";

import { revalidatePath } from "next/cache";

import {
    createFeedbackReportSchema,
    type FeedbackReportFormValues,
    feedbackReportInputFromFormData,
} from "@/features/feedback/schemas/feedback-report-schema";
import { notifyAdminTodo } from "@/features/social/server/admin-alert";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import {
    deleteBlobIfOwned,
    isImageContentType,
    isValidPrivateImageBlob,
    stripPrivateImageBlobMetadata,
} from "@/lib/blob";
import { isWithinDailyLimit } from "@/lib/daily-limit";
import db from "@/lib/db";
import {
    createTranslator,
    getMessages,
    translatorFor,
} from "@/lib/i18n/messages";
import { type Locale, resolveLocale } from "@/lib/i18n/routing";
import { logServerError } from "@/lib/observability/server";
import getSession from "@/lib/session";
import { getUploadLimitMessage } from "@/lib/upload-rate-limit";
import { requestImageUploadToken } from "@/lib/uploads/image-upload-token";

/** 오락실이 아닌 일반 피드백은 사람마다 24시간에 이만큼만 받습니다. 오락실 제보와 따로 셉니다. */
const FEEDBACK_DAILY_LIMIT = 10;

type FeedbackFieldName = Extract<keyof FeedbackReportFormValues, string>;
type FeedbackActionResult = ActionResult<
    Record<never, never>,
    FeedbackFieldName
>;
type FeedbackUploadActionResult = ActionResult<{
    pathname: string;
    token: string;
}>;

async function cleanupFeedbackImage(imageUrl: string, userId: number) {
    if (!(await isValidPrivateImageBlob(imageUrl, `feedback/${userId}/report`)))
        return;
    // 이미 보낸 의견에 붙은 첨부는 지우지 않습니다. 주소만 다시 보내도 운영자가 볼 첨부가 사라지기 때문입니다.
    const submitted = await db.feedbackReport.findFirst({
        where: { userId, imageUrl },
        select: { id: true },
    });
    if (submitted) return;
    await deleteBlobIfOwned(imageUrl);
}

export async function requestFeedbackImageUpload(
    contentType: string,
    requestedLocale?: Locale
): Promise<FeedbackUploadActionResult> {
    const locale = resolveLocale(requestedLocale);
    const t = createTranslator(getMessages(locale));
    const session = await getSession();
    if (!session.id) {
        return { success: false, message: t("feedback.loginError") };
    }
    if (!isImageContentType(contentType)) {
        return {
            success: false,
            message: t("feedback.invalidImage"),
        };
    }

    return requestImageUploadToken({
        userId: session.id,
        purpose: "feedback-image",
        access: "private",
        pathnameWithoutExtension: `feedback/${session.id}/report`,
        contentType,
        limitMessage: getUploadLimitMessage(locale),
        refusedTypeMessage: null,
        errorMessage: t("feedback.uploadError"),
        logError: (error) =>
            logServerError(error, {
                event: "feedback.image-upload.request.failed",
                routePath: "/",
                routeType: "action",
            }),
    });
}

export async function submitFeedbackReport(
    formData: FormData
): Promise<FeedbackActionResult> {
    const requestedLocale = String(formData.get("locale") ?? "");
    const t = translatorFor(requestedLocale);
    const session = await getSession();
    if (!session.id) {
        return { success: false, message: t("feedback.loginError") };
    }

    const input = feedbackReportInputFromFormData(formData);
    const result = createFeedbackReportSchema(t).safeParse(input);
    if (!result.success) {
        if (input.imageUrl.trim()) {
            await cleanupFeedbackImage(input.imageUrl.trim(), session.id);
        }
        return actionValidationFailure(result.error, {
            message: t("feedback.attachmentError"),
            messageFields: ["content", "category"],
            alwaysIncludeFieldErrors: true,
        });
    }

    const { category, content, imageUrl } = result.data;
    if (
        imageUrl &&
        !(await isValidPrivateImageBlob(
            imageUrl,
            `feedback/${session.id}/report`
        ))
    ) {
        return {
            success: false,
            message: t("feedback.attachmentError"),
        };
    }

    try {
        const userId = session.id;
        if (imageUrl) await stripPrivateImageBlobMetadata(imageUrl);
        // 세기와 넣기 사이를 사람마다 잠가 동시에 보낸 요청이 하루 한도를 넘지 않게 합니다.
        const saved = await db.$transaction(async (tx) => {
            const within = await isWithinDailyLimit(tx, {
                lockKey: `feedback-report:${userId}`,
                limit: FEEDBACK_DAILY_LIMIT,
                countRecent: (since) =>
                    tx.feedbackReport.count({
                        where: {
                            userId,
                            arcadeReportType: null,
                            createdAt: { gte: since },
                        },
                    }),
            });
            if (!within) return false;
            await tx.feedbackReport.create({
                data: { category, content, imageUrl, userId },
            });
            return true;
        });
        if (!saved) {
            if (imageUrl) await cleanupFeedbackImage(imageUrl, userId);
            return { success: false, message: t("feedback.dailyLimit") };
        }
        notifyAdminTodo("feedback");
        revalidatePath("/admin");
        revalidatePath("/admin/feedback");
        return { success: true, message: t("feedback.success") };
    } catch (error) {
        logServerError(error, {
            event: "feedback.report.submit.failed",
            routePath: "/",
            routeType: "action",
        });
        if (imageUrl) await cleanupFeedbackImage(imageUrl, session.id);
        return {
            success: false,
            message: t("feedback.submitError"),
        };
    }
}

export async function discardFeedbackImage(imageUrl: string) {
    const session = await getSession();
    if (!session.id) return;
    await cleanupFeedbackImage(imageUrl, session.id);
}
