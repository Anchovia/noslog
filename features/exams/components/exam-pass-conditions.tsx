import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { getStageLabel } from "@/features/exams/exam-dashboard-utils";
import type { ExamDashboardItem } from "@/features/exams/types/exam-dashboard";

export default function ExamPassConditions({
    exam,
}: {
    exam: ExamDashboardItem;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const count = exam.stages.length;
    const labels = exam.stages.map((stage, index) =>
        getStageLabel(stage, index, count)
    );
    const last = exam.stages[count - 1];
    const hasTotal = last?.requirementType === "cumulative";
    const total = hasTotal ? last.requiredValue : null;
    const details = exam.stages
        .slice(0, hasTotal ? count - 1 : count)
        .map((stage, index) => {
            const value = stage.requiredValue.toLocaleString(locale);
            return stage.requirementType === "cumulative"
                ? t("exams.passCondition.cumulative", {
                      label: labels.slice(0, index + 1).join(" + "),
                      value,
                  })
                : t("exams.passCondition.stage", {
                      label: labels[index],
                      value,
                  });
        });
    if (total === null && !details.length) return null;
    return (
        <section className="nl-exam-conditions">
            <h2 className="nl-component-title">
                {t("exams.passCondition.title")}
            </h2>
            {total !== null ? (
                <p className="nl-exam-conditions__total">
                    {t("exams.passCondition.total", {
                        value: total.toLocaleString(locale),
                    })}
                </p>
            ) : null}
            {details.length ? (
                <p className="nl-control nl-exam-conditions__detail">
                    {details.join(" · ")}
                </p>
            ) : null}
        </section>
    );
}
