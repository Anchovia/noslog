"use client";

import type { MessageKey } from "@/components/i18n/locale-provider";
import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import Disclosure from "@/components/ui/disclosure";
import { judgementLabels as marks } from "@/components/ui/judgement-marker";
import StackedBar from "@/components/ui/stacked-bar";
import StatStrip from "@/components/ui/stat-strip";
import type { MusicDetailProps } from "@/features/music/types/music-detail";
import {
    peerJudgementKeys,
    peerNoteRateKeys,
} from "@/lib/music/peer-score-comparison";

import PerformanceChart from "./performance-chart";

// 악곡 상세 판정 표시는 NEAR를 뺍니다. 게임에서 거의 켜지 않는 옵션이기 때문입니다. 합계에는 그대로 넣습니다.
const shownKeys = peerJudgementKeys.filter((key) => key !== "judge_near");
export const judgementLabels: Record<(typeof shownKeys)[number], string> = {
    judge_sjust: marks.sjust,
    judge_just: marks.just,
    judge_good: marks.good,
    judge_miss: marks.miss,
};
const judgementColors = {
    judge_sjust: "var(--nl-judgement-s-just)",
    judge_just: "var(--nl-judgement-just)",
    judge_good: "var(--nl-judgement-good)",
    judge_miss: "var(--nl-judgement-miss)",
} as const;
// 값이 없는 줄은 비어 보이지 않게 트랙 면(muted) 한 조각을 그립니다.
const emptySegments = [
    { key: "empty", value: 1, color: "var(--nl-surface-control)" },
];
export const noteLabels: MessageKey[] = [
    "music.filter.standard",
    "music.filter.tenuto",
    "music.filter.glissando",
    "music.filter.trill",
];

export default function JudgementAnalysis({
    data,
}: {
    data: MusicDetailProps;
}) {
    const t = useTranslations();
    const locale = useLocale();
    // 기록이 없어도 같은 틀을 씁니다. 내 값 자리는 빈 값 표시이고 평균은 그대로 둡니다(기록이 없다 틀)
    const record = data.userPlayData;
    const value = <K extends keyof NonNullable<typeof record>>(key: K) =>
        record ? record[key] : null;
    // 유사 Grd 평균은 켜기 없이 늘 보여 주고, 비교할 기록이 없으면 평균 줄 자체를 그리지 않습니다.
    const peer = data.peerScoreComparison;
    const complete = shownKeys.every((key) => value(key) !== null);
    const total = complete
        ? peerJudgementKeys.reduce((sum, key) => sum + (value(key) ?? 0), 0)
        : null;
    const count = (value: number) => value.toLocaleString(locale);
    const percentage = (value: number | null) =>
        value === null
            ? "—"
            : `${value.toLocaleString(locale, { maximumFractionDigits: 1 })}%`;
    const noteRate = (value: number | null) =>
        value === null
            ? "—"
            : `${(value / 100).toLocaleString(locale, { maximumFractionDigits: 2 })}%`;
    return (
        <>
            <section className="nl-detail-box">
                <Disclosure
                    title={t("music.judgement.noteSuccess")}
                    heading="section"
                    open
                >
                    <StatStrip
                        label={t("music.judgement.noteSuccess")}
                        items={peerNoteRateKeys.map((key, index) => ({
                            key,
                            label: t(noteLabels[index]),
                            value: noteRate(value(key)),
                        }))}
                    />
                </Disclosure>
            </section>
            <section className="nl-detail-box">
                <Disclosure
                    title={t("record.analysis")}
                    heading="section"
                    className="nl-record-analysis"
                    // 기록 탭에서 가장 먼저 보는 구역이라 기본으로 펼칩니다.
                    open
                >
                    <div className="nl-analysis-content">
                        {/* 요약은 나와 평균의 누적 막대 두 줄입니다. 값이 없는 줄은 비활성 회색으로 채운 한 줄입니다. */}
                        <section className="nl-detail-panel">
                            <div className="nl-heading-row">
                                <h3 className="nl-component-title">
                                    {t("music.judgement.summary")}
                                </h3>
                                {peer?.judgement ? (
                                    <span className="nl-metadata nl-muted nl-heading-row__end">
                                        {t("music.judgement.peerBasis", {
                                            count: count(
                                                peer.judgement.sampleCount
                                            ),
                                        })}
                                    </span>
                                ) : null}
                            </div>
                            <StackedBar
                                rows={[
                                    {
                                        key: "me",
                                        label: t("music.judgement.meLabel"),
                                        segments: complete
                                            ? shownKeys.map((key) => ({
                                                  key,
                                                  value: value(key)!,
                                                  color: judgementColors[key],
                                              }))
                                            : emptySegments,
                                    },
                                    {
                                        key: "average",
                                        label: t("community.mean"),
                                        segments: peer?.judgement
                                            ? shownKeys.map((key) => ({
                                                  key,
                                                  value: peer.judgement!
                                                      .averages[key],
                                                  color: judgementColors[key],
                                              }))
                                            : emptySegments,
                                    },
                                ]}
                            />
                        </section>
                        <div className="nl-detail-columns">
                            <section className="nl-detail-panel">
                                <h3 className="nl-component-title">
                                    {t("music.recent.judgement")}
                                </h3>
                                <dl className="nl-facts nl-analysis-values nl-control">
                                    {shownKeys.map((key) => (
                                        <div key={key}>
                                            <dt>
                                                <span
                                                    className="nl-judgement-label nl-caption"
                                                    data-judgement={key.replace(
                                                        "judge_",
                                                        ""
                                                    )}
                                                >
                                                    {judgementLabels[key]}
                                                </span>
                                            </dt>
                                            <dd>
                                                <span className="nl-inline">
                                                    <span className="nl-metric-value">
                                                        {value(
                                                            key
                                                        )?.toLocaleString(
                                                            locale
                                                        ) ?? "—"}
                                                    </span>
                                                    {/* 기록이 없으면 빈 값 표시 하나를 두고 비율 자리까지 겹쳐 쓰지 않습니다. */}
                                                    {record ? (
                                                        <span className="nl-metric-value nl-muted">
                                                            {percentage(
                                                                total &&
                                                                    value(
                                                                        key
                                                                    ) !== null
                                                                    ? (value(
                                                                          key
                                                                      )! /
                                                                          total) *
                                                                          100
                                                                    : null
                                                            )}
                                                        </span>
                                                    ) : null}
                                                </span>
                                                {peer?.judgement ? (
                                                    <span className="nl-metadata nl-muted">
                                                        {t(
                                                            "music.judgement.average",
                                                            {
                                                                value: percentage(
                                                                    peer
                                                                        .judgement
                                                                        .averages[
                                                                        key
                                                                    ]
                                                                ),
                                                            }
                                                        )}
                                                    </span>
                                                ) : null}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                            <section className="nl-detail-panel">
                                <PerformanceChart
                                    title={t("music.judgement.recentTrend")}
                                    points={data.performanceTrend}
                                />
                            </section>
                        </div>
                    </div>
                </Disclosure>
            </section>
        </>
    );
}
