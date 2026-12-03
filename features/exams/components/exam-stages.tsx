"use client";

import { useRef, useState } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import IntentLink from "@/components/ui/intent-link";
import ModalDialog from "@/components/ui/modal-dialog";
import { getStageLabel } from "@/features/exams/exam-dashboard-utils";
import { getExamPractice } from "@/features/exams/exam-practice";
import type {
    ExamDashboardItem,
    ExamStageItem,
} from "@/features/exams/types/exam-dashboard";
import { cn } from "@/lib/cn";
import { localizePath } from "@/lib/i18n/routing";

function StageRow({
    stage,
    index,
    exam,
    personal,
    comparison,
}: {
    stage: ExamStageItem;
    index: number;
    exam: ExamDashboardItem;
    personal: boolean;
    comparison: number | null;
}) {
    const locale = useLocale();
    const t = useTranslations();
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const chartHref = (difficulty: string) =>
        localizePath(
            `/music/${stage.musicIndex}/${difficulty.toLowerCase()}`,
            locale
        );
    const label = getStageLabel(stage, index, exam.stages.length);
    const value = stage.requiredValue.toLocaleString(locale);
    const isLast = index === exam.stages.length - 1;
    const condition =
        stage.requirementType !== "cumulative"
            ? t("exams.stage.conditionScore", { label, value })
            : isLast
              ? t("exams.stage.conditionTotalAll", { value })
              : t("exams.stage.conditionTotal", {
                    label: exam.stages
                        .slice(0, index + 1)
                        .map((item, i) =>
                            getStageLabel(item, i, exam.stages.length)
                        )
                        .join(" + "),
                    value,
                });
    const state =
        comparison === null
            ? "none"
            : comparison >= stage.requiredValue
              ? "passed"
              : "below";
    const content = (
        <>
            <MusicJacket
                index={stage.musicIndex}
                background={null}
                title={stage.title}
                appearance="foundation"
                className="nl-exam-stage__jacket"
                fallback={<span />}
            >
                <span className="nl-jacket__category nl-tag-label nl-exam-stage__jacket-label">
                    {label}
                </span>
            </MusicJacket>
            <span className="nl-exam-stage__identity">
                <span className="nl-tag nl-exam-stage__label">{label}</span>
                <span className="nl-exam-stage__title nl-fade-end">
                    {stage.title}
                </span>
                {stage.artist ? (
                    <span className="nl-exam-stage__artist nl-fade-end">
                        {stage.artist}
                    </span>
                ) : null}
                <span className="nl-exam-stage__condition">
                    {condition}
                    {personal ? (
                        <>
                            <span aria-hidden> · </span>
                            <span data-state={state}>
                                {t(
                                    state === "passed"
                                        ? "exams.stage.statePassed"
                                        : state === "below"
                                          ? "exams.stage.stateBelow"
                                          : "music.record.noRecord"
                                )}
                            </span>
                        </>
                    ) : null}
                </span>
            </span>
            {personal ? (
                <span className="nl-exam-stage__best-box">
                    <span className="nl-exam-stage__best-label">
                        {t("exams.stage.myBest")}
                    </span>
                    {/* 기록이 없으면 값 자리만 흐린 「: 」 */}
                    <span
                        className={cn(
                            "nl-exam-stage__best",
                            stage.bestValue === null && "nl-muted"
                        )}
                    >
                        {stage.bestValue === null
                            ? "—"
                            : stage.bestValue.toLocaleString(locale)}
                    </span>
                </span>
            ) : null}
            {stage.charts.length === 1 ? (
                <span className="nl-exam-stage__charts">
                    <span
                        className={`nl-exam-stage__chart nl-level--${stage.charts[0].difficulty.toLowerCase()}`}
                    >
                        {stage.charts[0].difficulty} {stage.charts[0].level}
                    </span>
                </span>
            ) : null}
        </>
    );
    return (
        <li className="nl-exam-stage">
            {stage.charts.length === 1 ? (
                <IntentLink
                    className="nl-exam-stage__row nl-focus-inset nl-forced-press"
                    href={chartHref(stage.charts[0].difficulty)}
                >
                    {content}
                </IntentLink>
            ) : stage.charts.length > 1 ? (
                <button
                    className="nl-exam-stage__row nl-focus-inset nl-forced-press"
                    ref={trigger}
                    type="button"
                    onClick={() => setOpen(true)}
                    aria-haspopup="dialog"
                >
                    {content}
                </button>
            ) : (
                <div className="nl-exam-stage__row nl-focus-inset nl-forced-press">
                    {content}
                </div>
            )}
            <ModalDialog
                open={open}
                onOpenChange={setOpen}
                title={t("exams.chooseChart")}
                description={stage.title}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    trigger.current?.focus();
                }}
            >
                {/* 채보 고르기: 고르기 목록 줄: 난이도(글자색), 레벨 */}
                <div className="nl-pick-list">
                    {stage.charts.map((chart) => (
                        <IntentLink
                            key={chart.chartId}
                            className="nl-pick-row"
                            href={chartHref(chart.difficulty)}
                        >
                            <span className="nl-pick-row__main">
                                <span
                                    className={`nl-emphasis-label nl-level--${chart.difficulty.toLowerCase()}`}
                                >
                                    {chart.difficulty} {chart.level}
                                </span>
                            </span>
                        </IntentLink>
                    ))}
                </div>
            </ModalDialog>
        </li>
    );
}

export default function ExamStages({
    exam,
    personal = false,
}: {
    exam: ExamDashboardItem;
    /** 내 베스트, 여유를 보일지: 로그인한 점수형(Basic, 이벤트) 검정만 */
    personal?: boolean;
}) {
    const t = useTranslations();
    const practice = personal ? getExamPractice(exam.stages) : null;
    return (
        <section className="nl-exam-stages" aria-labelledby="exam-stages-title">
            <h3 id="exam-stages-title" className="nl-section-title">
                {t("exams.stage.title")}
            </h3>
            <ol>
                {exam.stages.map((stage, index) => (
                    <StageRow
                        key={stage.id}
                        stage={stage}
                        index={index}
                        exam={exam}
                        personal={personal}
                        comparison={practice?.rows[index]?.comparison ?? null}
                    />
                ))}
            </ol>
        </section>
    );
}
