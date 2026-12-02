"use server";

import { getExamPassers } from "@/features/exams/server/exam-passers-service";
import {
    discardExamProofUpload as discardExamProofUploadService,
    requestExamProofUpload as requestExamProofUploadService,
    submitExamProof as submitExamProofService,
} from "@/features/exams/server/exam-proof-service";
import type { Locale } from "@/lib/i18n/routing";

export async function requestExamProofUpload(
    examId: number,
    contentType: string,
    requestedLocale?: Locale
) {
    return requestExamProofUploadService(examId, contentType, requestedLocale);
}

export async function submitExamProof(formData: FormData) {
    return submitExamProofService(formData);
}

export async function discardExamProofUpload(
    examId: number,
    proofImageUrl: string
) {
    return discardExamProofUploadService(examId, proofImageUrl);
}

export async function loadExamPassers(examId: number) {
    return getExamPassers(examId);
}
