"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";

import {
    requestExamProofUpload,
    submitExamProof,
} from "@/app/(site)/exams/actions";
import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import ExamBadge from "@/features/exams/components/exam-badge";
import ExamNavigation from "@/features/exams/components/exam-navigation";
import ExamPassConditions from "@/features/exams/components/exam-pass-conditions";
import ExamPassersRail from "@/features/exams/components/exam-passers-rail";
import ExamPractice from "@/features/exams/components/exam-practice";
import ExamProofUpload from "@/features/exams/components/exam-proof-upload";
import ExamStages from "@/features/exams/components/exam-stages";
import ExamStatus, {
    getExamStatus,
} from "@/features/exams/components/exam-status";
import {
    canEnterExam,
    getDefaultExam,
} from "@/features/exams/exam-dashboard-utils";
import { isExamGrade } from "@/features/exams/exam-grades";
import { getExamIdentity } from "@/features/exams/exam-identity";
import { createExamProofSubmissionFormData } from "@/features/exams/schemas/exam-proof-schema";
import type {
    ExamDashboardItem,
    ExamMode,
} from "@/features/exams/types/exam-dashboard";
import { localizePath } from "@/lib/i18n/routing";
import { uploadGrantedImage } from "@/lib/uploads/client-image-upload";

export type { ExamDashboardItem } from "@/features/exams/types/exam-dashboard";

export default function ExamDashboard({
    exams,
    isAuthenticated,
    initialSlug,
}: {
    exams: ExamDashboardItem[];
    isAuthenticated: boolean;
    initialSlug?: string;
}) {
    const locale = useLocale();
    const t = useTranslations();
    const router = useRouter();
    const pathname = usePathname();
    const slug = pathname.includes("/exams/")
        ? pathname.split("/exams/")[1]
        : initialSlug;
    const explicit = exams.find((exam) => exam.slug === slug);
    const mode: ExamMode = explicit?.mode ?? "basic";
    const modeExams = exams
        .filter((exam) => exam.mode === mode)
        .sort((a, b) => (b.grade ?? 0) - (a.grade ?? 0) || a.id - b.id);
    const selected = explicit ?? getDefaultExam(modeExams);
    const [uploadFeedback, setUploadFeedback] = useState<{
        examId: number;
        message: string;
        requiresLogin?: boolean;
    } | null>(null);
    const uploaded = useRef<{ examId: number; file: File; url: string } | null>(
        null
    );
    const examLabel = (exam: ExamDashboardItem) =>
        getExamIdentity(exam, t).label;
    const examTitle = (exam: ExamDashboardItem) =>
        getExamIdentity(exam, t).title;
    const examState = (exam: ExamDashboardItem, detailed = false) => {
        const kind = getExamStatus(exam, isAuthenticated);
        return kind ? (
            <ExamStatus exam={exam} kind={kind} detailed={detailed} />
        ) : null;
    };

    function selectExam(exam: ExamDashboardItem) {
        window.history.pushState(
            {},
            "",
            localizePath(`/exams/${exam.slug}`, locale)
        );
    }
    async function handleProofUpload(file: File) {
        if (!selected) return false;
        const examId = selected.id;
        setUploadFeedback(null);
        try {
            let url =
                uploaded.current?.examId === examId &&
                uploaded.current.file === file
                    ? uploaded.current.url
                    : null;
            if (!url) {
                const upload = await requestExamProofUpload(
                    examId,
                    file.type,
                    locale
                );
                if (!upload.success) {
                    setUploadFeedback({
                        examId,
                        message: upload.message,
                        requiresLogin: upload.requiresLogin,
                    });
                    return false;
                }
                url = await uploadGrantedImage(file, upload, "private");
                uploaded.current = { examId, file, url };
            }
            const result = await submitExamProof(
                createExamProofSubmissionFormData(
                    { examId, proofImageUrl: url },
                    locale
                )
            );
            setUploadFeedback({
                examId,
                message: result.message,
                requiresLogin: result.requiresLogin,
            });
            if (result.success) {
                uploaded.current = null;
                router.refresh();
            }
            return result.success;
        } catch {
            setUploadFeedback({
                examId,
                message: t("exams.proof.uploadError"),
            });
            return false;
        }
    }

    const gradeMet = Boolean(
        selected &&
        isAuthenticated &&
        selected.mode !== "event" &&
        selected.requiredGrade &&
        selected.playerGrade !== null &&
        selected.playerGrade >= selected.requiredGrade
    );
    const rewardIsTitle = Boolean(
        selected &&
        selected.grade !== null &&
        selected.rewards.length > 0 &&
        // 보상 종류는 grade · music_unlock 둘뿐(2026-10-16 ExamRewardType)
        selected.rewards.every((reward) => reward.type === "grade")
    );

    return (
        <div className="nl-exams">
            <header className="nl-exam-band">
                <div className="nl-exam-band__body">
                    <div className="nl-exam-head__title">
                        <h1 className="nl-page-title" id="exam-title">
                            {selected ? examTitle(selected) : t("exams.title")}
                        </h1>
                        {selected ? examState(selected, true) : null}
                    </div>
                    <ExamNavigation
                        exams={modeExams}
                        selected={selected}
                        onSelect={selectExam}
                        getLabel={examLabel}
                        getState={examState}
                    />
                    {selected &&
                    (selected.mode === "basic" ||
                        selected.mode === "recital") &&
                    isExamGrade(selected.grade) ? (
                        <span
                            className="nl-exam-band__badge"
                            role="img"
                            aria-label={t("rankings.examBadge", {
                                mode:
                                    selected.mode === "basic"
                                        ? "Basic"
                                        : "Recital",
                                exam: selected.grade,
                            })}
                        >
                            <span className="nl-control" aria-hidden>
                                {(selected.mode === "basic"
                                    ? "Basic"
                                    : "Recital"
                                ).toUpperCase()}
                            </span>
                            <span className="nl-exam-band__grade" aria-hidden>
                                {t("rankings.examGrade", {
                                    exam: selected.grade,
                                })}
                            </span>
                        </span>
                    ) : null}
                </div>
            </header>
            <div className="nl-exams__content">
                {selected ? (
                    <>
                        {selected.scoringType === "recital_point" ? (
                            <p className="nl-body-secondary nl-muted">
                                {t("exams.recital.explanation")}
                            </p>
                        ) : null}
                        <div className="nl-exams__layout">
                            <div className="nl-exams__main">
                                {selected.scoringType === "score" ? (
                                    <ExamPassConditions exam={selected} />
                                ) : null}
                                <ExamStages
                                    exam={selected}
                                    personal={
                                        isAuthenticated &&
                                        selected.scoringType === "score" &&
                                        selected.mode !== "recital"
                                    }
                                />
                                <div className="nl-exams__personal">
                                    {isAuthenticated &&
                                    selected.scoringType === "score" &&
                                    selected.mode !== "recital" ? (
                                        <ExamPractice
                                            key={`practice-${selected.id}`}
                                            exam={selected}
                                        />
                                    ) : null}
                                </div>
                            </div>
                            <ExamPassersRail
                                key={`side-${selected.id}`}
                                examId={selected.id}
                                conditions={
                                    <dl className="nl-exam-side__conditions nl-control">
                                        {selected.requiredGrade ? (
                                            <div>
                                                <dt>
                                                    {t("exams.requiredGrade")}
                                                </dt>
                                                <dd
                                                    style={
                                                        gradeMet
                                                            ? {
                                                                  color: "var(--nl-feedback-success-marker)",
                                                              }
                                                            : undefined
                                                    }
                                                >
                                                    {(
                                                        selected.requiredGrade /
                                                        100
                                                    ).toLocaleString(locale, {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </dd>
                                            </div>
                                        ) : null}
                                        <div>
                                            <dt>{t("exams.fee")}</dt>
                                            <dd>{`${selected.feeNos.toLocaleString(locale)} nos`}</dd>
                                        </div>
                                        <div>
                                            <dt>{t("exams.reward")}</dt>
                                            <dd>
                                                {rewardIsTitle &&
                                                (selected.mode === "basic" ||
                                                    selected.mode ===
                                                        "recital") &&
                                                isExamGrade(selected.grade) ? (
                                                    <span data-exam-label="full">
                                                        <ExamBadge
                                                            mode={
                                                                selected.mode ===
                                                                "recital"
                                                                    ? "recital"
                                                                    : "basic"
                                                            }
                                                            exam={
                                                                selected.grade
                                                            }
                                                        />
                                                    </span>
                                                ) : selected.rewards.length ? (
                                                    selected.rewards
                                                        .map(
                                                            (reward) =>
                                                                reward.label
                                                        )
                                                        .join(" · ")
                                                ) : (
                                                    t("exams.none")
                                                )}
                                            </dd>
                                        </div>
                                    </dl>
                                }
                            >
                                {/* 합격했거나 자격이 없는 급은 인증 구역을 두지 않는다 */}
                                {selected.mode !== "event" &&
                                !selected.isAchieved &&
                                (!isAuthenticated ||
                                    selected.submissionStatus === "pending" ||
                                    (canEnterExam(selected) &&
                                        selected.playerGrade !== null &&
                                        selected.hasSyncedIdentity)) ? (
                                    <ExamProofUpload
                                        key={`proof-${selected.id}`}
                                        exam={selected}
                                        isAuthenticated={isAuthenticated}
                                        message={
                                            uploadFeedback?.examId ===
                                            selected.id
                                                ? uploadFeedback.message
                                                : null
                                        }
                                        onUpload={handleProofUpload}
                                        requiresLogin={
                                            uploadFeedback?.examId ===
                                                selected.id &&
                                            uploadFeedback.requiresLogin
                                        }
                                        onClearMessage={() =>
                                            setUploadFeedback(null)
                                        }
                                    />
                                ) : null}
                            </ExamPassersRail>
                        </div>
                    </>
                ) : (
                    <p className="nl-body-secondary nl-muted" role="status">
                        {t("exams.empty")}
                    </p>
                )}
            </div>
        </div>
    );
}

export function ExamDashboardSkeleton() {
    const t = useTranslations();
    return (
        <div className="nl-exams" aria-busy="true">
            <LoadingStatus label={t("common.loading")} />
            <header className="nl-exam-band" aria-hidden="true">
                <div className="nl-exam-band__body">
                    <div className="nl-exam-head__title">
                        <div className="nl-page-title" style={{ width: "50%" }}>
                            <SkeletonText className="nl-page-title" />
                        </div>
                    </div>
                </div>
            </header>
            <div className="nl-exams__content" aria-hidden="true">
                <div className="nl-exams__layout">
                    <div className="nl-exams__main">
                        <section className="nl-exam-stages">
                            <h3 className="nl-section-title">
                                {t("exams.stage.title")}
                            </h3>
                            <ol>
                                {[0, 1, 2].map((row) => (
                                    <li key={row} className="nl-exam-stage">
                                        <div className="nl-exam-stage__row">
                                            <span className="nl-exam-stage__jacket nl-skeleton" />
                                            <span className="nl-exam-stage__identity">
                                                <SkeletonText
                                                    className="nl-exam-stage__title"
                                                    width="l"
                                                />
                                                <SkeletonText
                                                    className="nl-exam-stage__artist"
                                                    width="m"
                                                />
                                            </span>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    </div>
                    <aside className="nl-exam-side">
                        <div className="nl-exam-side__box">
                            <dl className="nl-exam-side__conditions nl-control">
                                {(["exams.fee", "exams.reward"] as const).map(
                                    (key) => (
                                        <div key={key}>
                                            <dt>{t(key)}</dt>
                                            <dd>
                                                <SkeletonText
                                                    className="nl-control"
                                                    sample="000 nos"
                                                />
                                            </dd>
                                        </div>
                                    )
                                )}
                            </dl>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}
