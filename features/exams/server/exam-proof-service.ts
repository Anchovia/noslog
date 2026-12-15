import "server-only";

import { revalidatePath } from "next/cache";

import { getExamEligibility } from "@/features/exams/exam-eligibility";
import { examAchievementGradeSelect } from "@/features/exams/exam-grades";
import {
    createExamProofSubmissionSchema,
    createExamProofUploadRequestSchema,
    type ExamProofSubmissionFormValues,
    examProofSubmissionInputFromFormData,
} from "@/features/exams/schemas/exam-proof-schema";
import { notifyAdminTodo } from "@/features/social/server/admin-alert";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import {
    deleteBlobIfOwned,
    isValidPrivateImageBlob,
    stripPrivateImageBlobMetadata,
} from "@/lib/blob";
import db from "@/lib/db";
import {
    createTranslator,
    getMessages,
    translatorFor,
} from "@/lib/i18n/messages";
import { type Locale, resolveLocale } from "@/lib/i18n/routing";
import { logServerError } from "@/lib/observability/server";
import {
    STATS_GRADE_SELECT,
    withStatsGrades,
} from "@/lib/profile/player-stats";
import getSession from "@/lib/session";
import { getUploadLimitMessage } from "@/lib/upload-rate-limit";
import { requestImageUploadToken } from "@/lib/uploads/image-upload-token";

type ExamProofFieldName = Extract<keyof ExamProofSubmissionFormValues, string>;
type ExamProofActionResult = ActionResult<
    Record<never, never>,
    ExamProofFieldName
> & { requiresLogin?: boolean };
type ExamProofUploadActionResult = ActionResult<{
    pathname: string;
    token: string;
}> & { requiresLogin?: boolean };

// 업로드 할당 되돌리기가 실패해도 응답은 그대로 보내되 실패는 기록에 남깁니다(조용히 삼키지 않습니다).
function logQuotaReleaseError(error: unknown) {
    logServerError(error, {
        event: "exam.proof-upload.quota-release.failed",
        routePath: "/exams",
        routeType: "action",
    });
}

async function getAvailableExam(examId: number, userId: number) {
    const exam = await db.exam.findFirst({
        where: {
            id: examId,
            status: "published",
        },
        select: {
            id: true,
            mode: true,
            grade: true,
            requiredGrade: true,
            achievements: {
                where: { userId },
                select: { id: true },
                take: 1,
            },
            submissions: {
                where: { userId, status: "pending" },
                select: { id: true },
                take: 1,
            },
        },
    });

    if (!exam || (exam.mode !== "basic" && exam.mode !== "recital"))
        return null;

    const userRow = await db.user.findUnique({
        where: { id: userId },
        select: {
            nostalgiaName: true,
            stats: { select: STATS_GRADE_SELECT },
            examAchievements: examAchievementGradeSelect,
        },
    });
    const user = userRow && withStatsGrades(userRow);
    const eligibility = getExamEligibility(exam, user);
    if (eligibility === "achieved") {
        return { ...exam, alreadyAchieved: true };
    }
    return eligibility === "eligible"
        ? { ...exam, alreadyAchieved: false }
        : null;
}

export async function requestExamProofUpload(
    examId: number,
    contentType: string,
    requestedLocale?: Locale
): Promise<ExamProofUploadActionResult> {
    const locale = resolveLocale(requestedLocale);
    const t = createTranslator(getMessages(locale));
    const session = await getSession();

    if (!session.id) {
        return {
            success: false as const,
            message: t("onboarding.error.loginRequired"),
            requiresLogin: true,
        };
    }

    const inputResult = createExamProofUploadRequestSchema(t).safeParse({
        examId,
        contentType,
    });
    if (!inputResult.success)
        return actionValidationFailure(inputResult.error, {
            message: t("exams.proof.invalidImage"),
            resolveMessage: ({ fieldErrors }) =>
                fieldErrors.examId?.length
                    ? t("exams.error.invalid")
                    : t("exams.proof.invalidImage"),
            alwaysIncludeFieldErrors: true,
        });
    const userId = session.id;
    const input = inputResult.data;

    return requestImageUploadToken({
        userId,
        purpose: "exam-proof",
        access: "private",
        pathnameWithoutExtension: `exam-proofs/${userId}/${input.examId}/proof`,
        contentType: input.contentType,
        beforeClaim: async () => {
            const exam = await getAvailableExam(input.examId, userId);
            if (!exam) {
                return {
                    success: false,
                    message: t("exams.error.unavailable"),
                };
            }
            if (exam.alreadyAchieved || exam.achievements.length > 0) {
                return {
                    success: false,
                    message: t("exams.error.alreadyPassed"),
                };
            }
            if (exam.submissions.length > 0) {
                return { success: false, message: t("exams.error.pending") };
            }
            return null;
        },
        limitMessage:
            locale === "ko"
                ? getUploadLimitMessage()
                : t("exams.error.uploadLimit"),
        refusedTypeMessage: t("exams.proof.invalidImage"),
        errorMessage: t("exams.error.uploadRequest"),
        logError: (error) =>
            logServerError(error, {
                event: "exam.proof-upload.request.failed",
                routePath: "/exams",
                routeType: "action",
            }),
        onReleaseError: logQuotaReleaseError,
    });
}

export async function submitExamProof(
    formData: FormData
): Promise<ExamProofActionResult> {
    const requestedLocale = String(formData.get("locale") ?? "");
    const t = translatorFor(requestedLocale);
    const session = await getSession();

    if (!session.id) {
        return {
            success: false as const,
            message: t("onboarding.error.loginRequired"),
            requiresLogin: true,
        };
    }

    const inputResult = createExamProofSubmissionSchema(t).safeParse(
        examProofSubmissionInputFromFormData(formData)
    );
    if (!inputResult.success)
        return actionValidationFailure(inputResult.error, {
            message: t("exams.error.invalidUrl"),
            resolveMessage: ({ fieldErrors }) =>
                fieldErrors.examId?.length
                    ? t("exams.error.invalid")
                    : t("exams.error.invalidUrl"),
            alwaysIncludeFieldErrors: true,
        });
    const userId = session.id;
    const { examId, proofImageUrl } = inputResult.data;

    if (
        !(await isValidPrivateImageBlob(
            proofImageUrl,
            `exam-proofs/${userId}/${examId}/proof`
        ))
    ) {
        return {
            success: false,
            message: t("exams.error.invalidUrl"),
            fieldErrors: {
                proofImageUrl: [t("exams.error.invalidUrl")],
            },
        };
    }

    let exam: Awaited<ReturnType<typeof getAvailableExam>>;
    try {
        const existing = await db.examSubmission.findFirst({
            where: { userId, examId, proofImageUrl },
            select: { status: true },
        });
        if (existing && existing.status !== "rejected") {
            return { success: true, message: t("exams.proof.submitted") };
        }
        if (existing?.status === "rejected") {
            return { success: false, message: t("exams.proof.resubmit") };
        }
        exam = await getAvailableExam(examId, userId);
    } catch (error) {
        logServerError(error, {
            event: "exam.proof-submit.availability.failed",
            routePath: "/exams",
            routeType: "action",
        });
        return { success: false, message: t("exams.error.submit") };
    }

    if (!exam) {
        return {
            success: false,
            message: t("exams.error.unavailable"),
        };
    }
    if (exam.alreadyAchieved || exam.achievements.length > 0) {
        return {
            success: false,
            message: t("exams.error.alreadyPassed"),
        };
    }
    if (exam.submissions.length > 0) {
        return { success: false, message: t("exams.error.pending") };
    }

    let rejectedSubmissions: {
        id: number;
        proofImageUrl: string | null;
    }[];
    let created: boolean;
    try {
        await stripPrivateImageBlobMetadata(proofImageUrl);
        rejectedSubmissions = await db.examSubmission.findMany({
            where: {
                userId,
                examId: exam.id,
                status: "rejected",
            },
            select: { id: true, proofImageUrl: true },
        });

        created = await db.$transaction(async (tx) => {
            // 같은 사용자의 동시 제출을 직렬화하고 잠금 안에서 중복을 다시 확인합니다.
            await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
            const pending = await tx.examSubmission.findFirst({
                where: { userId, examId: exam.id, status: "pending" },
                select: { proofImageUrl: true },
            });
            if (pending) {
                if (pending.proofImageUrl === proofImageUrl) return false;
                throw new Error("Exam submission is already pending");
            }
            if (rejectedSubmissions.length > 0) {
                await tx.examSubmission.deleteMany({
                    where: {
                        id: { in: rejectedSubmissions.map(({ id }) => id) },
                        status: "rejected",
                    },
                });
            }

            await tx.examSubmission.create({
                data: {
                    userId,
                    examId: exam.id,
                    proofImageUrl,
                },
            });
            return true;
        });
    } catch (error) {
        logServerError(error, {
            event: "exam.proof-submit.persist.failed",
            routePath: "/exams",
            routeType: "action",
        });
        return {
            success: false,
            message: t("exams.error.submit"),
        };
    }

    if (created) notifyAdminTodo("examSubmission");
    await Promise.all(
        rejectedSubmissions.map(({ proofImageUrl: rejectedProofUrl }) =>
            deleteBlobIfOwned(rejectedProofUrl)
        )
    );
    revalidatePath("/exams");

    return { success: true, message: t("exams.proof.submitted") };
}

// 업로드 후 제출 요청이 중단된 경우 DB에서 사용하지 않는 Blob만 정리합니다.
export async function discardExamProofUpload(
    examId: number,
    proofImageUrl: string
) {
    const session = await getSession();
    if (!session.id) return;

    const t = createTranslator(getMessages("ko"));
    const inputResult = createExamProofSubmissionSchema(t).safeParse({
        examId,
        proofImageUrl,
    });
    if (!inputResult.success) return;
    const input = inputResult.data;

    if (
        !(await isValidPrivateImageBlob(
            input.proofImageUrl,
            `exam-proofs/${session.id}/${input.examId}/proof`
        ))
    ) {
        return;
    }

    try {
        const storedSubmission = await db.examSubmission.findFirst({
            where: {
                userId: session.id,
                examId: input.examId,
                proofImageUrl: input.proofImageUrl,
            },
            select: { id: true },
        });
        if (!storedSubmission) {
            await deleteBlobIfOwned(input.proofImageUrl);
        }
    } catch (error) {
        logServerError(error, {
            event: "exam.proof-upload.discard.failed",
            routePath: "/exams",
            routeType: "action",
        });
    }
}
