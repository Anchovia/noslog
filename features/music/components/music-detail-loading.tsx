"use client";

import { ChevronDown, ChevronRight, Info } from "lucide-react";

import type { MessageKey } from "@/components/i18n/locale-provider";
import { useTranslations } from "@/components/i18n/locale-provider";
import { BarListSkeleton } from "@/components/ui/bar-list";
import Disclosure from "@/components/ui/disclosure";
import { judgementLabels } from "@/components/ui/judgement-marker";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatStripSkeleton } from "@/components/ui/stat-strip";
import {
    PATTERN_AXES,
    PATTERN_STEPS,
} from "@/features/music/schemas/community-schema";

import ChartLeaderboard from "./chart-leaderboard";
import { CommunityOpinionRowSkeleton } from "./community-opinion-row";
import { MusicRecordGuest } from "./music-record-panel";

const noop = () => {};
const judgements = [
    ["judge_sjust", judgementLabels.sjust],
    ["judge_just", judgementLabels.just],
    ["judge_good", judgementLabels.good],
    ["judge_miss", judgementLabels.miss],
] as const;
const noteLabels: MessageKey[] = [
    "music.filter.standard",
    "music.filter.tenuto",
    "music.filter.glissando",
    "music.filter.trill",
];
const scopes = [
    { mode: "basic", goal: "s" },
    { mode: "basic", goal: "990k" },
    { mode: "basic", goal: "pianist" },
    { mode: "recital", goal: null },
] as const;

/**
 * 악곡 상세 탭 불러오기(2026-09-19 로딩 시안 S1) — 탭마다 실제 패널과 같은 구역 · 클래스 · 순서.
 * 고정 부분(구역 제목 · 항목 이름 · 척도 · 세그먼트 · 순위표 머리)은 실제 글자와 부품, 값 · 막대 · 그래프 · 줄만 스켈레톤.
 * 곡마다 있거나 없는 구역(서열 변경 이력 · 해금 조건 · 의견 작성 칸)은 그리지 않는다. 안내 문장은 탭의 상태 문장이 맡는다
 */
export default function MusicDetailLoading({
    tab,
    signedIn,
    musicIndex,
    difficulty,
}: {
    tab: "detail" | "record" | "ranking" | "tier";
    signedIn: boolean;
    musicIndex: string;
    difficulty: string;
}) {
    if (tab === "record" && !signedIn)
        return (
            <MusicRecordGuest musicIndex={musicIndex} difficulty={difficulty} />
        );
    if (tab === "record") return <RecordLoading />;
    if (tab === "ranking") return <RankingLoading signedIn={signedIn} />;
    if (tab === "tier") return <CommunityLoading signedIn={signedIn} />;
    return <OverviewLoading signedIn={signedIn} />;
}

function OverviewLoading({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations();
    const bands = [
        [
            t("music.info.noteCount"),
            t("music.info.tenutoCount"),
            t("music.info.glissandoCount"),
            t("music.info.trillCount"),
        ],
        ["BPM", t("music.info.tempoChanges"), t("detail.duration")],
    ];
    return (
        <div className="nl-overview" aria-hidden="true" inert>
            <section className="nl-overview__section nl-overview__card">
                <div className="nl-heading-row">
                    <h2 className="nl-section-title">{t("pattern.title")}</h2>
                    <span className="nl-info-trigger">
                        <Info className="nl-icon-small" aria-hidden />
                    </span>
                </div>
                <BarListSkeleton
                    labels={PATTERN_AXES.map((axis) =>
                        t(`pattern.axis.${axis}`)
                    )}
                />
            </section>
            <section className="nl-overview__section nl-overview__card">
                <div className="nl-heading-row">
                    <h2 className="nl-section-title">{t("detail.record")}</h2>
                    {signedIn ? null : (
                        <span className="nl-heading-link nl-control">
                            {t("detail.myBestLogin")}
                            <ChevronRight aria-hidden />
                        </span>
                    )}
                </div>
                {signedIn ? (
                    <StatStripSkeleton
                        labels={[
                            t("music.record.bestScore"),
                            t("rankings.myRank"),
                            t("record.playCount"),
                        ]}
                    />
                ) : null}
            </section>
            <section className="nl-overview__section nl-overview__card nl-overview__facts">
                <h2 className="nl-section-title">{t("detail.chartInfo")}</h2>
                <div className="nl-facts-bands">
                    {bands.map((labels) => (
                        <dl key={labels[0]} className="nl-facts-band">
                            {labels.map((label) => (
                                <div
                                    key={label}
                                    className="nl-facts-band__cell"
                                >
                                    <dt className="nl-caption">{label}</dt>
                                    <dd className="nl-metric-value">
                                        <SkeletonText
                                            className="nl-metric-value"
                                            sample="000"
                                        />
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    ))}
                </div>
                <dl className="nl-facts nl-facts--chart nl-control">
                    {[t("music.info.releaseDate")].map((label) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>
                                <SkeletonText
                                    className="nl-metric-value"
                                    sample="0000-00-00"
                                />
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>
            <section className="nl-overview__section nl-overview__card nl-overview__ranking">
                <div className="nl-heading-row">
                    <h2 className="nl-section-title">
                        {t("rankings.column.rank")}
                    </h2>
                </div>
                <ChartLeaderboard rows={[]} skeletonRows={10} />
            </section>
        </div>
    );
}

function RecordLoading() {
    const t = useTranslations();
    return (
        <div className="nl-record-panel" aria-hidden="true" inert>
            <div className="nl-record-disclosures nl-stack">
                <section className="nl-detail-box nl-record-best">
                    <Disclosure heading="section" title={t("record.best")} open>
                        <div className="nl-record-best__body">
                            <div className="nl-record-best__head">
                                <SkeletonText
                                    className="nl-record-best__rank nl-rank-display"
                                    sample="S"
                                />
                                <div className="nl-record-best__score">
                                    <SkeletonText
                                        className="nl-metric-display"
                                        sample="000,000"
                                    />
                                </div>
                            </div>
                            <dl className="nl-record-best__facts nl-control">
                                {[
                                    t("record.playCount"),
                                    t("music.record.maxCombo"),
                                    t("music.record.fullCombo"),
                                    "Pianist",
                                ].map((label) => (
                                    <div key={label}>
                                        <dt className="nl-muted">{label}</dt>
                                        <dd>
                                            <SkeletonText
                                                className="nl-metric-value"
                                                sample="000"
                                            />
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <dl className="nl-record-best__judgements">
                                {judgements.map(([key, label]) => (
                                    <div key={key}>
                                        <dt>
                                            <span
                                                className="nl-judgement-label"
                                                data-judgement={key}
                                            >
                                                {label}
                                            </span>
                                        </dt>
                                        <dd>
                                            <SkeletonText
                                                className="nl-metric-value"
                                                sample="0,000"
                                            />
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    </Disclosure>
                </section>
                <section className="nl-detail-box">
                    <Disclosure
                        title={t("music.judgement.noteSuccess")}
                        heading="section"
                        open
                    >
                        <StatStripSkeleton
                            labels={noteLabels.map((label) => t(label))}
                        />
                    </Disclosure>
                </section>
                <section className="nl-detail-box">
                    <Disclosure
                        title={t("record.analysis")}
                        heading="section"
                        className="nl-record-analysis"
                        open
                    >
                        <div className="nl-analysis-content">
                            <section className="nl-detail-panel">
                                <div className="nl-heading-row">
                                    <h3 className="nl-component-title">
                                        {t("music.judgement.summary")}
                                    </h3>
                                </div>
                                <div className="nl-stacked-bar">
                                    {[
                                        t("music.judgement.meLabel"),
                                        t("community.mean"),
                                    ].map((label) => (
                                        <div
                                            key={label}
                                            className="nl-stacked-bar__row"
                                        >
                                            <span className="nl-metadata nl-muted">
                                                {label}
                                            </span>
                                            <span className="nl-stacked-bar__track nl-skeleton" />
                                        </div>
                                    ))}
                                </div>
                            </section>
                            <div className="nl-detail-columns">
                                <section className="nl-detail-panel">
                                    <h3 className="nl-component-title">
                                        {t("music.recent.judgement")}
                                    </h3>
                                    <dl className="nl-facts nl-analysis-values nl-body-secondary">
                                        {judgements.map(([key, label]) => (
                                            <div key={key}>
                                                <dt>
                                                    <span
                                                        className="nl-judgement-label"
                                                        data-judgement={key}
                                                    >
                                                        {label}
                                                    </span>
                                                </dt>
                                                <dd>
                                                    <span className="nl-inline">
                                                        <SkeletonText
                                                            className="nl-metric-value"
                                                            sample="0,000"
                                                        />
                                                        <SkeletonText
                                                            className="nl-metric-value"
                                                            sample="00.0%"
                                                        />
                                                    </span>
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                </section>
                                <section className="nl-detail-panel">
                                    <div className="nl-stack nl-performance-chart">
                                        <div className="nl-heading-row">
                                            <h3 className="nl-component-title">
                                                {t(
                                                    "music.judgement.recentTrend"
                                                )}
                                            </h3>
                                            <SegmentedControl
                                                className="nl-segments--dense nl-performance-chart__metric"
                                                label={t(
                                                    "music.trend.selector"
                                                )}
                                                value="sjust"
                                                onValueChange={noop}
                                                options={[
                                                    {
                                                        value: "sjust",
                                                        label: judgementLabels.sjust,
                                                    },
                                                    {
                                                        value: "miss",
                                                        label: judgementLabels.miss,
                                                    },
                                                    {
                                                        value: "timing",
                                                        label: "FAST/SLOW",
                                                    },
                                                ]}
                                            />
                                        </div>
                                        {/* 선 그래프 틀 — 플롯 → 날짜 줄 */}
                                        <figure className="nl-line-chart">
                                            <div className="nl-line-chart__plot">
                                                <div className="nl-line-chart__area">
                                                    <div className="nl-line-chart__series nl-detail-loading__trend nl-skeleton" />
                                                    <div className="nl-line-chart__x nl-metadata">
                                                        <SkeletonText
                                                            className="nl-metadata"
                                                            sample="2026. 09. 10."
                                                        />
                                                        <SkeletonText
                                                            className="nl-metadata"
                                                            sample="2026. 09. 10."
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </figure>
                                    </div>
                                </section>
                            </div>
                        </div>
                    </Disclosure>
                </section>
                <section className="nl-detail-box">
                    <Disclosure
                        title={t("record.progress")}
                        heading="section"
                    />
                </section>
                <section className="nl-detail-box">
                    <Disclosure
                        title={t("music.record.recentPlays")}
                        heading="section"
                    />
                </section>
            </div>
        </div>
    );
}

function RankingLoading({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations();
    return (
        <section
            className="nl-ranking-section nl-detail-box nl-stack nl-stack--12"
            aria-hidden="true"
            inert
        >
            <div className="nl-heading-row">
                <h2 className="nl-section-title">
                    {t("rankings.column.rank")}
                </h2>
                {signedIn ? null : (
                    <span className="nl-heading-link nl-control">
                        {t("ranking.signIn")}
                        <ChevronRight aria-hidden />
                    </span>
                )}
            </div>
            {/* 점수 자(높이 72 = 핀 줄 48 + 8 + 라벨 16) 자리 — 참가자 · 범위가 곡마다 달라 통째로 */}
            <div className="nl-score-scatter">
                <div className="nl-score-scatter__plot">
                    <div className="nl-detail-loading__ruler nl-skeleton" />
                </div>
            </div>
            <div className="nl-ranking-list nl-stack">
                <ChartLeaderboard rows={[]} skeletonRows={10} />
            </div>
        </section>
    );
}

function CommunityLoading({ signedIn }: { signedIn: boolean }) {
    const t = useTranslations();
    return (
        <div className="nl-community-panel nl-stack" aria-hidden="true" inert>
            <div className="nl-community-columns">
                <div className="nl-stack">
                    <section className="nl-detail-box">
                        <Disclosure
                            className="nl-pattern-form"
                            heading="section"
                            open
                            title={t("community.patternVote")}
                        >
                            <div className="nl-pattern-lock">
                                <div className="nl-pattern-axes">
                                    {PATTERN_AXES.map((axis) => (
                                        <div
                                            key={axis}
                                            className="nl-pattern-axis"
                                        >
                                            <span className="nl-pattern-axis__name">
                                                {t(`pattern.axis.${axis}`)}
                                            </span>
                                            <span className="nl-pattern-axis__track" />
                                            <SegmentedControl
                                                className="nl-pattern-axis__vote"
                                                size="sm"
                                                label={t(
                                                    `pattern.axis.${axis}`
                                                )}
                                                value={null}
                                                onValueChange={noop}
                                                options={PATTERN_STEPS.map(
                                                    (step) => ({
                                                        value: step,
                                                        label: t(
                                                            `pattern.vote.${step}`
                                                        ),
                                                    })
                                                )}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </Disclosure>
                    </section>
                    <section className="nl-detail-box">
                        <Disclosure
                            className="nl-community-votes"
                            heading="section"
                            open
                            title={t("community.votes")}
                        >
                            {signedIn ? null : (
                                <div className="nl-heading-row">
                                    <span className="nl-heading-link nl-control">
                                        {t("community.voteLoginLink")}
                                        <ChevronRight aria-hidden />
                                    </span>
                                </div>
                            )}
                            <div className="nl-vote-list">
                                {scopes.map((scope) => (
                                    <button
                                        key={`${scope.mode}-${scope.goal}`}
                                        type="button"
                                        className="nl-vote-row"
                                    >
                                        <span
                                            className="nl-body-secondary nl-muted"
                                            lang="en"
                                        >
                                            {scope.goal
                                                ? `Basic · ${t(`community.goal.${scope.goal}`)}`
                                                : "Recital"}
                                        </span>
                                        <span>
                                            <SkeletonText
                                                className="nl-metric-value"
                                                sample="0.0"
                                            />
                                            <SkeletonText
                                                className="nl-metadata"
                                                sample={t(
                                                    "community.voteCount",
                                                    {
                                                        count: 0,
                                                    }
                                                )}
                                            />
                                            <ChevronDown
                                                className="nl-icon nl-disclosure__chevron"
                                                aria-hidden
                                            />
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </Disclosure>
                    </section>
                </div>
                <section className="nl-opinions nl-detail-box">
                    <div className="nl-heading-row nl-opinions__head">
                        <h2 className="nl-section-title">
                            {t("community.opinionLabel")}
                        </h2>
                        <SkeletonText
                            className="nl-filter-count nl-metadata"
                            sample="0"
                        />
                        {signedIn ? null : (
                            <span className="nl-heading-link nl-control">
                                {t("community.opinionLoginAction")}
                                <ChevronRight aria-hidden />
                            </span>
                        )}
                    </div>
                    <div className="nl-opinions__body nl-stack nl-stack--8">
                        <div className="nl-opinions__list">
                            {[0, 1].map((index) => (
                                <CommunityOpinionRowSkeleton key={index} />
                            ))}
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
