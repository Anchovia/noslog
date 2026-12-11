"use client";

import "@/lib/input-modality";

import * as Select from "@radix-ui/react-select";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import { SelectFrame } from "@/components/ui/select-frame";
import type { ExamDashboardItem } from "@/features/exams/types/exam-dashboard";
import { cn } from "@/lib/cn";

export default function ExamNavigation({
    exams,
    selected,
    onSelect,
    getLabel,
    getState,
}: {
    exams: ExamDashboardItem[];
    selected: ExamDashboardItem | null;
    onSelect: (exam: ExamDashboardItem) => void;
    getLabel: (exam: ExamDashboardItem) => string;
    /** 급 상태는 셀렉트 목록과 레일이 같은 모양입니다. */
    getState: (exam: ExamDashboardItem) => ReactNode;
}) {
    const t = useTranslations();
    return (
        <div className="nl-exam-navigation">
            {selected ? (
                <div className="nl-exam-select">
                    <label
                        className="nl-control nl-muted"
                        htmlFor="exam-select"
                    >
                        {t("exams.select")}
                    </label>
                    <SelectFrame
                        value={selected.slug}
                        onValueChange={(slug) => {
                            const exam = exams.find(
                                (item) => item.slug === slug
                            );
                            if (exam) onSelect(exam);
                        }}
                        menuClassName="noslog-ui nl-exam-select__popup"
                        unwrapped
                        trigger={
                            <Select.Trigger
                                className="nl-input nl-select nl-exam-select__trigger"
                                id="exam-select"
                            >
                                {/* 고른 급의 상태는 급 머리 태그에 있어 트리거에는 두지 않습니다. */}
                                <Select.Value />
                                <Select.Icon>
                                    <ChevronDown
                                        className="nl-icon-small"
                                        aria-hidden
                                    />
                                </Select.Icon>
                            </Select.Trigger>
                        }
                    >
                        {exams.map((exam) => (
                            <Select.Item
                                className="nl-exam-select__option nl-control nl-focus-inset nl-forced-press"
                                value={exam.slug}
                                key={exam.id}
                                textValue={getLabel(exam)}
                            >
                                <Select.ItemText>
                                    {getLabel(exam)}
                                </Select.ItemText>
                                {getState(exam)}
                            </Select.Item>
                        ))}
                    </SelectFrame>
                </div>
            ) : null}
            <nav className="nl-exam-rail" aria-label={t("exams.select")}>
                {exams.map((exam) => {
                    const isGrade =
                        exam.grade !== null &&
                        (exam.mode === "basic" || exam.mode === "recital");
                    const label = isGrade ? String(exam.grade) : getLabel(exam);
                    return (
                        <button
                            type="button"
                            key={exam.id}
                            className={cn(
                                "nl-chip nl-control",
                                exam.id === selected?.id &&
                                    "nl-selected--inverse"
                            )}
                            data-wide={isGrade ? undefined : ""}
                            aria-current={
                                exam.id === selected?.id ? "true" : undefined
                            }
                            onClick={() => onSelect(exam)}
                        >
                            <span data-label={label}>{label}</span>
                            {getState(exam)}
                        </button>
                    );
                })}
            </nav>
        </div>
    );
}
