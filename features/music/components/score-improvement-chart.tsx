"use client";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import LineChart, { type LineChartGuide } from "@/components/ui/line-chart";
import type { ScoreTrendPoint } from "@/features/music/types/music-detail";
import { formatProfileDate } from "@/features/profile/profile-utils";
import { formatDaysAgo } from "@/lib/music/score-trend";

const GOALS = [880_000, 920_000, 950_000, 990_000, 1_000_000];
const S_SCORE = 950_000;
const DOMAIN_STEP = 10_000;
const PLOT_HEIGHT = 212;

export default function ScoreImprovementChart({
    points,
}: {
    points: ScoreTrendPoint[];
}) {
    const t = useTranslations();
    const locale = useLocale();
    const values = points.map((point) => point.score);
    const lowest = values.length
        ? Math.floor(Math.min(...values) / DOMAIN_STEP) * DOMAIN_STEP
        : GOALS[0];
    const knots = lowest < GOALS[0] ? [lowest, ...GOALS] : GOALS;
    const guides: LineChartGuide[] = knots.map((value) => ({
        value,
        label: `${value / 1000}k`,
        tone:
            value === S_SCORE
                ? "goal-s"
                : value === 990_000
                  ? "goal-990k"
                  : value === 1_000_000
                    ? "goal-pianist"
                    : undefined,
    }));
    const last = points.length - 1;
    const ticks = [
        ...new Set(
            points.length < 4
                ? points.map((_, index) => index)
                : [0, Math.round(last / 3), Math.round((last * 2) / 3), last]
        ),
    ];
    return (
        <LineChart
            points={points.map((point) => {
                const dimension = point.play_time
                    .split(/[T ]/)[0]
                    .replaceAll("/", "-")
                    .replaceAll(".", "-");
                const date = formatProfileDate(dimension, locale, "", "UTC");
                return {
                    id: point.id,
                    dimension: date,
                    shortDimension: date,
                    value: point.score,
                    detail: formatDaysAgo(dimension, locale),
                };
            })}
            label={t("music.record.bestScore")}
            dimensionLabel={t("record.date")}
            valueLabel={t("music.record.bestScore")}
            formatValue={(value) =>
                t("music.record.points", {
                    count: value.toLocaleString(locale),
                })
            }
            formatAxis={(value) => `${value / 1000}k`}
            domain={[knots[0], GOALS.at(-1)!]}
            emptyMessage={t("music.record.noRecord")}
            keepPlotGeometry
            plotHeight={PLOT_HEIGHT}
            guides={guides}
            lineSplit={S_SCORE}
            showPoints={false}
            dimensionTickIndices={ticks}
            tooltipValueLabel={false}
            tableVisibility="screen-reader"
        />
    );
}
