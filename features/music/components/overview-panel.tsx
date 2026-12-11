"use client";

import { useQuery } from "@tanstack/react-query";
import {
    Activity,
    ArrowLeftRight,
    AudioWaveform,
    Calendar,
    ChevronRight,
    LockKeyholeOpen,
    type LucideIcon,
    Metronome,
    Minus,
    Music2,
    Spline,
    Timer,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, type ReactNode, useId, useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import BarList from "@/components/ui/bar-list";
import IntentLink from "@/components/ui/intent-link";
import StatStrip from "@/components/ui/stat-strip";
import { StatusMessage } from "@/components/ui/status-message";
import { myPendingChartFieldsOptions } from "@/features/contributions/api/chart-field-proposals";
import ChartFieldFactAction from "@/features/contributions/components/chart-field-fact-action";
import {
    type ChartFieldProposalField,
    chartFieldValue,
} from "@/features/contributions/schemas/chart-field-proposal-schema";
import type { PatternStrengths } from "@/features/music/lib/pattern-tendency";
import type { MusicDetailProps } from "@/features/music/types/music-detail";
import { formatProfileDate } from "@/features/profile/profile-utils";
import { PATTERN_STRENGTH_AXES } from "@/lib/chart-pattern/patternMetrics";
import { rankTone, scoreTone } from "@/lib/music/score-tone";

import ChartLeaderboard from "./chart-leaderboard";
import PatternCriteriaDialog from "./pattern-criteria-dialog";
import TierHistory from "./tier-history";

/** 공개 채보가 없을 때 흐림 뒤에 둘 막대입니다. 읽히지 않는 자리표시라서 값에 뜻이 없습니다. */
const PLACEHOLDER_STRENGTHS: PatternStrengths = {
    stairs: 0.6,
    repetition: 0.35,
    polyrhythm: 0.8,
    offset: 0.45,
};
const PLACEHOLDER_METER = 1;

/**
 * 개요 탭은 패턴 경향(가로 막대 4줄과 변박 칸 막대, 제목 줄 오른쪽 기준 전환), 내 기록 요약 띠, 채보 정보,
 * 서열 변경 이력(접힘)으로 이루어집니다. 값이 없는 구역은 두지 않습니다.
 * 채보 정보의 BPM, 노트 수, 길이, 수록일은 비어 있어도 줄을 두고 추가로 기여를 받습니다.
 */
export default function OverviewPanel({
    data,
    gradeMode,
}: {
    data: MusicDetailProps;
    gradeMode: "basic" | "recital";
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const router = useRouter();
    const chart = data.chartDetail;
    const tendency = data.patternTendency;
    const [basisAll, setBasisAll] = useState(false);
    const strengths = tendency
        ? basisAll
            ? tendency.all
            : tendency.difficulty
        : null;
    const meter = tendency ? tendency.meter : PLACEHOLDER_METER;
    const id = useId();
    const record = data.userPlayData;
    const pendingOptions = myPendingChartFieldsOptions(
        chart.id,
        data.accountId
    );
    const pending = useQuery(pendingOptions).data;
    const loginHref = href(
        `/login?returnTo=${encodeURIComponent(
            href(`/music/${data.music.index}/${data.difficulty.toLowerCase()}`)
        )}`
    );
    const facts: ({
        label: string;
        value: ReactNode;
        numeric: boolean;
        field?: ChartFieldProposalField;
        band: "notes" | "values" | "list";
        icon: LucideIcon;
    } | null)[] = [
        {
            label: "BPM",
            band: "values",
            icon: Metronome,
            numeric: true,
            field: "bpm",
            value:
                chart.bpm_min === null
                    ? null
                    : chart.bpm_max !== null && chart.bpm_max !== chart.bpm_min
                      ? `${chart.bpm_min}–${chart.bpm_max}`
                      : String(chart.bpm_min),
        },
        // 공개 채보로 세는 값이라 채보가 없으면 빈 값 표시를 씁니다.
        {
            label: t("music.info.tempoChanges"),
            band: "values",
            icon: Activity,
            numeric: true,
            value: tendency
                ? t("music.info.tempoChangesCount", {
                      count: tendency.tempoChanges.toLocaleString(locale),
                  })
                : null,
        },
        {
            label: t("music.info.noteCount"),
            band: "notes",
            icon: Music2,
            numeric: true,
            field: "note_count",
            value: chart.note_count?.toLocaleString(locale) ?? null,
        },
        {
            label: t("music.info.tenutoCount"),
            band: "notes",
            icon: Minus,
            numeric: true,
            value: tendency?.tenutoCount.toLocaleString(locale) ?? null,
        },
        {
            label: t("music.info.glissandoCount"),
            band: "notes",
            icon: Spline,
            numeric: true,
            value: tendency?.glissandoCount.toLocaleString(locale) ?? null,
        },
        {
            label: t("music.info.trillCount"),
            band: "notes",
            icon: AudioWaveform,
            numeric: true,
            value: tendency?.trillCount.toLocaleString(locale) ?? null,
        },
        {
            label: t("detail.duration"),
            band: "values",
            icon: Timer,
            numeric: true,
            field: "duration",
            value:
                chart.duration_seconds === null
                    ? null
                    : `${Math.floor(chart.duration_seconds / 60)}:${String(chart.duration_seconds % 60).padStart(2, "0")}`,
        },
        {
            label: t("music.info.releaseDate"),
            band: "list",
            icon: Calendar,
            numeric: true,
            field: "released_at",
            value: chart.released_at
                ? locale === "ko"
                    ? formatProfileDate(chart.released_at, "ko", "", "UTC")
                    : chart.released_at.slice(0, 10)
                : null,
        },
        chart.unlockSteps.length
            ? {
                  label: t("music.info.unlock"),
                  band: "list" as const,
                  icon: LockKeyholeOpen,
                  numeric: false,
                  // 한 단계에 한 줄을 쓰며 쉼표 다음에 옮겨 간 이벤트 이름을 적습니다.
                  value: chart.unlockSteps.map((step, index) => (
                      <Fragment key={index}>
                          {index ? <br /> : null}
                          {step.requires ? (
                              t("music.info.unlockRequires", {
                                  title: step.requires.title,
                                  difficulty: step.requires.difficulty,
                              })
                          ) : step.link ? (
                              <>
                                  {step.moved ? "→ " : ""}
                                  <IntentLink
                                      className="nl-link"
                                      href={href(
                                          step.link.kind === "bingo"
                                              ? `/bingo/${step.link.id}`
                                              : `/exams/${step.link.slug}`
                                      )}
                                  >
                                      {step.name}
                                  </IntentLink>
                              </>
                          ) : (
                              `${step.moved ? "→ " : ""}${step.name}`
                          )}
                      </Fragment>
                  )),
              }
            : null,
    ];
    const shownFacts = facts.filter((fact) => fact !== null);
    const sourced = new Set(chart.sourced_fields ?? []);
    const factValue = (fact: NonNullable<(typeof facts)[number]>) => {
        const plusOnly =
            fact.band !== "list" &&
            fact.field !== undefined &&
            fact.value === null &&
            pending?.[fact.field] === undefined;
        return (
            <>
                {fact.field ? (
                    <span
                        className="nl-facts__value"
                        data-verified={
                            fact.value === null || sourced.has(fact.field)
                                ? undefined
                                : "false"
                        }
                    >
                        {fact.value ??
                            (plusOnly ? null : (
                                <span className="nl-facts__empty">—</span>
                            ))}
                        {fact.value !== null && !sourced.has(fact.field) ? (
                            <span className="nl-tag">
                                {t("contribution.unverified")}
                            </span>
                        ) : null}
                        <ChartFieldFactAction
                            chartId={chart.id}
                            field={fact.field}
                            fieldLabel={fact.label}
                            currentValue={chartFieldValue(chart, fact.field)}
                            pendingValue={pending?.[fact.field]}
                            signedIn={Boolean(data.accountId)}
                            loginHref={loginHref}
                            queryKey={pendingOptions.queryKey}
                            plus={plusOnly}
                        />
                    </span>
                ) : (
                    (fact.value ?? <span className="nl-facts__empty">—</span>)
                )}
            </>
        );
    };

    return (
        <div className="nl-overview">
            <section
                className="nl-overview__section nl-overview__card"
                aria-labelledby={`${id}-pattern`}
            >
                <div className="nl-heading-row">
                    <h2 id={`${id}-pattern`} className="nl-section-title">
                        {t("pattern.title")}
                    </h2>
                    <PatternCriteriaDialog />
                    {tendency ? (
                        // 지금 기준을 글자로 보이고 누르면 다른 기준을 고릅니다. max-scouter 패턴 경향 기준 단추와 같습니다.
                        <ActionButton
                            variant="ghost"
                            size="sm"
                            className="nl-heading-row__end"
                            aria-label={
                                basisAll
                                    ? t("pattern.switchToDifficulty", {
                                          difficulty: data.difficulty,
                                      })
                                    : t("pattern.switchToAll")
                            }
                            onClick={() => setBasisAll((value) => !value)}
                        >
                            {basisAll
                                ? t("pattern.basisAll")
                                : t("pattern.basisDifficulty", {
                                      difficulty: data.difficulty,
                                  })}
                            <ArrowLeftRight aria-hidden />
                        </ActionButton>
                    ) : null}
                </div>
                {tendency === undefined ? (
                    <StatusMessage
                        tone="quiet"
                        severity="danger"
                        role="alert"
                        title={t("detail.error")}
                        action={
                            <ActionButton
                                variant="ghost"
                                size="sm"
                                onClick={() => router.refresh()}
                            >
                                {t("common.retry")}
                            </ActionButton>
                        }
                    />
                ) : (
                    // 공개 채보가 없으면 자리표시 막대를 흐리게 하고 그 위에 투표 잠금과 같은 카드로 이유를 둡니다.
                    <div
                        className="nl-pattern-lock"
                        data-locked={!strengths || undefined}
                    >
                        <div
                            aria-hidden={!strengths || undefined}
                            inert={!strengths || undefined}
                        >
                            <BarList
                                max={1}
                                label={t("pattern.title")}
                                rows={[
                                    ...PATTERN_STRENGTH_AXES.map((axis) => {
                                        const value = (strengths ??
                                            PLACEHOLDER_STRENGTHS)[axis];
                                        return {
                                            key: axis,
                                            label: t(`pattern.axis.${axis}`),
                                            value,
                                            display:
                                                value === null
                                                    ? undefined
                                                    : `${Math.round(value * 100)}%`,
                                            // 0 부터 4 단계 색을 25%마다 바꿉니다(파랑, 하늘, 노랑, 주황, 빨강).
                                            color:
                                                value === null
                                                    ? undefined
                                                    : `var(--nl-pattern-level-${Math.round(value * 4)})`,
                                        };
                                    }),
                                    {
                                        key: "chords",
                                        label: t("pattern.axis.chords"),
                                        value: meter,
                                        steps: 3,
                                        display:
                                            meter === null
                                                ? undefined
                                                : t(`pattern.meter.${meter}`),
                                        // 막대와 같은 단계 색을 씁니다. 3단계를 0 부터 4 색에 비례로 맞춥니다.
                                        color:
                                            meter === null
                                                ? undefined
                                                : `var(--nl-pattern-level-${Math.round((meter / 3) * 4)})`,
                                    },
                                ]}
                            />
                        </div>
                        {!strengths ? (
                            <div className="nl-pattern-lock__overlay">
                                <div className="nl-floating-panel nl-pattern-lock__card">
                                    <p className="nl-emphasis-label">
                                        {t("pattern.computedNone")}
                                    </p>
                                </div>
                            </div>
                        ) : null}
                    </div>
                )}
            </section>

            <section
                className="nl-overview__section nl-overview__card"
                aria-labelledby={`${id}-record`}
            >
                {/* 로그아웃이면 구역 행동을 제목 줄 오른쪽 끝 제목 링크로 권합니다(가이드 2절). */}
                <div className="nl-heading-row">
                    <h2 id={`${id}-record`} className="nl-section-title">
                        {t("detail.record")}
                    </h2>
                    {!data.isLoggedIn ? (
                        <IntentLink
                            className="nl-heading-link nl-control"
                            href={href(
                                `/login?returnTo=${encodeURIComponent(href(`/music/${data.music.index}/${data.difficulty.toLowerCase()}`))}`
                            )}
                        >
                            {t("detail.myBestLogin")}
                            <ChevronRight aria-hidden />
                        </IntentLink>
                    ) : null}
                </div>
                {!data.isLoggedIn ? null : !record || record.score <= 0 ? (
                    <p className="nl-body-secondary nl-muted">
                        {t("record.empty")}
                    </p>
                ) : (
                    <StatStrip
                        label={t("detail.record")}
                        items={[
                            gradeMode === "recital"
                                ? {
                                      key: "best",
                                      label: t("music.record.bestGrade"),
                                      value: record.grade_recital
                                          ? (
                                                record.grade_recital / 100
                                            ).toFixed(2)
                                          : "—",
                                  }
                                : {
                                      key: "best",
                                      label: t("music.record.bestScore"),
                                      value: record.score.toLocaleString(
                                          locale
                                      ),
                                      tone: scoreTone(record.score),
                                  },
                            // 순위가 없으면 칸을 만들지 않습니다(수치 띠 규칙).
                            data.ranking.userRank
                                ? {
                                      key: "rank",
                                      label: t("rankings.myRank"),
                                      value: data.ranking.userRank.toLocaleString(
                                          locale
                                      ),
                                      tone: rankTone(data.ranking.userRank),
                                      unit: data.ranking.totalCount
                                          ? `/ ${data.ranking.totalCount.toLocaleString(locale)}`
                                          : undefined,
                                  }
                                : null,
                            {
                                key: "plays",
                                label: t("record.playCount"),
                                value: record.play_count.toLocaleString(locale),
                            },
                        ]}
                    />
                )}
            </section>

            {shownFacts.length ? (
                <section
                    className="nl-overview__section nl-overview__card nl-overview__facts"
                    aria-labelledby={`${id}-facts`}
                >
                    <h2 id={`${id}-facts`} className="nl-section-title">
                        {t("detail.chartInfo")}
                    </h2>
                    <div className="nl-facts-bands">
                        {(["notes", "values"] as const).map((band) => (
                            <dl key={band} className="nl-facts-band">
                                {shownFacts
                                    .filter((fact) => fact.band === band)
                                    .map((fact) => (
                                        <div
                                            key={fact.label}
                                            className="nl-facts-band__cell"
                                        >
                                            <dt className="nl-caption">
                                                <fact.icon aria-hidden />
                                                {fact.label}
                                            </dt>
                                            <dd
                                                className={
                                                    fact.numeric
                                                        ? "nl-metric-value"
                                                        : undefined
                                                }
                                            >
                                                {factValue(fact)}
                                            </dd>
                                        </div>
                                    ))}
                            </dl>
                        ))}
                    </div>
                    <dl className="nl-facts nl-facts--chart nl-control">
                        {shownFacts
                            .filter((fact) => fact.band === "list")
                            .map((fact) => (
                                <div key={fact.label}>
                                    <dt>
                                        <fact.icon aria-hidden />
                                        {fact.label}
                                    </dt>
                                    <dd
                                        className={
                                            fact.numeric
                                                ? "nl-metric-value"
                                                : undefined
                                        }
                                    >
                                        {factValue(fact)}
                                    </dd>
                                </div>
                            ))}
                    </dl>
                </section>
            ) : null}

            <section
                className="nl-overview__section nl-overview__card nl-overview__ranking"
                aria-labelledby={`${id}-ranking`}
            >
                <div className="nl-heading-row">
                    <h2 id={`${id}-ranking`} className="nl-section-title">
                        {t("rankings.column.rank")}
                    </h2>
                    {!data.isLoggedIn ? (
                        <IntentLink
                            className="nl-heading-link nl-control"
                            href={loginHref}
                        >
                            {t("ranking.signIn")}
                            <ChevronRight aria-hidden />
                        </IntentLink>
                    ) : null}
                </div>
                <ChartLeaderboard
                    rows={data.ranking.rows.slice(0, 10)}
                    currentUserId={record?.user_id}
                    gradeMode={gradeMode}
                    emptyMessage={t("music.ranking.empty")}
                />
            </section>

            <TierHistory history={chart.tierHistory} />
        </div>
    );
}
