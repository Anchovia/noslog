"use client";

import { Check, Lock } from "lucide-react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { canEnterExam } from "@/features/exams/exam-dashboard-utils";
import type { ExamDashboardItem } from "@/features/exams/types/exam-dashboard";

export type ExamStatusKind =
    "passed" | "pending" | "rejected" | "available" | "insufficient" | "sync";

/** 급 상태입니다. 이벤트와 로그아웃은 상태가 없습니다. */
export function getExamStatus(
    exam: ExamDashboardItem,
    isAuthenticated: boolean
): ExamStatusKind | null {
    if (exam.mode === "event" || !isAuthenticated) return null;
    if (exam.isAchieved) return "passed";
    if (exam.submissionStatus === "pending") return "pending";
    if (exam.playerGrade === null || !exam.hasSyncedIdentity) return "sync";
    if (!canEnterExam(exam)) return "insufficient";
    if (exam.submissionStatus === "rejected") return "rejected";
    return "available";
}

const DOT_TONE = {
    available: "success",
    pending: "warning",
    rejected: "danger",
} as const;

// 머리 태그는 상태 태그 규격이라 아이콘 없이 글자색만 씁니다. Grd. 부족과 동기화 필요는 중립(기본 글자색)입니다.
const TAG_TONE: Partial<Record<ExamStatusKind, string>> = {
    passed: "success",
    ...DOT_TONE,
};

/**
 * 셀렉트 목록과 레일이 같이 쓰는 상태 글자입니다(detailed면 급 머리 상태 태그).
 * 합격은 체크(성공 표시색)이고 Grd. 부족은 자물쇠(흐린 글자)이며 응시 가능과 심사 중과 반려는 상태 점에 기본 글자를 씁니다.
 */
export default function ExamStatus({
    exam,
    kind,
    detailed = false,
}: {
    exam: ExamDashboardItem;
    kind: ExamStatusKind;
    /** 급 머리 상태 태그입니다. Grd. 부족에는 모자란 값까지 적습니다. */
    detailed?: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const label =
        kind === "passed"
            ? t("exams.status.completed")
            : kind === "pending"
              ? t("exams.status.pending")
              : kind === "rejected"
                ? t("exams.status.rejected")
                : kind === "available"
                  ? t("exams.status.available")
                  : kind === "sync"
                    ? t("sync.title")
                    : detailed && exam.playerGrade !== null
                      ? t("exams.status.insufficientBy", {
                            value: Math.ceil(
                                exam.requiredGrade - exam.playerGrade
                            ).toLocaleString(locale),
                        })
                      : t("exams.insufficient");
    if (detailed)
        return (
            <span className="nl-tag nl-tag--status" data-tone={TAG_TONE[kind]}>
                {label}
            </span>
        );
    return (
        <span className="nl-exam-status nl-metadata" data-kind={kind}>
            {kind === "passed" ? (
                <Check className="nl-icon-small" aria-hidden />
            ) : kind === "insufficient" ? (
                <Lock className="nl-icon-small" aria-hidden />
            ) : kind === "sync" ? null : (
                <span
                    className="nl-exam-status__dot"
                    data-tone={DOT_TONE[kind]}
                />
            )}
            {label}
        </span>
    );
}
