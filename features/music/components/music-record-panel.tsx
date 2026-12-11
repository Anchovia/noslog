"use client";

import { ChevronRight } from "lucide-react";
import { useId } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import Disclosure from "@/components/ui/disclosure";
import IntentLink from "@/components/ui/intent-link";
import JudgementMarker from "@/components/ui/judgement-marker";
import { rankDisplayName } from "@/features/music/music-detail-config";
import type { MusicDetailProps } from "@/features/music/types/music-detail";
import { formatProfileDate } from "@/features/profile/profile-utils";
import { isPianist } from "@/lib/music/clear-mark";
import { gradeTone, scoreTone } from "@/lib/music/score-tone";

import JudgementAnalysis from "./judgement-analysis";
import RecentRecordPlays from "./recent-record-play";
import ScoreImprovementChart from "./score-improvement-chart";

export default function MusicRecordPanel({
    data,
    gradeMode,
}: {
    data: MusicDetailProps;
    gradeMode: "basic" | "recital";
}) {
    const t = useTranslations();
    const locale = useLocale();
    const record = data.userPlayData;
    if (!data.isLoggedIn)
        return (
            <MusicRecordGuest
                musicIndex={data.music.index}
                difficulty={data.difficulty}
            />
        );
    // 기록이 없어도 다섯 구역 틀은 그대로 두고 내 값 자리만 흐린 줄표로 채웁니다.
    // 누적 수치도 0이 아니라 줄표를 씁니다. 기록을 아직 못 가져온 경우와 구분할 수 없기 때문입니다.
    const empty = <span className="nl-muted">—</span>;
    const count = (value: number | undefined) =>
        record ? value!.toLocaleString(locale) : empty;
    const pianist = record ? isPianist(record.fc_type, record.score) : false;
    // 등급 코드(A2, B2)는 화면 표기(A+, B+)로 바꿉니다.
    const grade = record
        ? pianist
            ? "P"
            : rankDisplayName(record.rank)
        : null;
    // 큰 숫자(32px) 대신 수치 띠 16/600을 씁니다. 새 글자 단계를 만들지 않습니다.
    return (
        <div className="nl-record-panel">
            {/* 다섯 구역을 펼칩니다. 사이는 구분선 없이 구역 간격을 두고, 요약 줄과 내용 16은 공용 펼침 규칙을 따릅니다. */}
            <div className="nl-record-disclosures nl-stack">
                <section className="nl-detail-box nl-record-best">
                    <Disclosure heading="section" title={t("record.best")} open>
                        <div className="nl-record-best__body">
                            <div className="nl-record-best__head">
                                {gradeMode === "basic" ? (
                                    <span
                                        className="nl-record-best__rank nl-rank-display nl-toned"
                                        data-tone={
                                            grade ? gradeTone(grade) : undefined
                                        }
                                        aria-label={t(
                                            "music.record.rankLabel",
                                            {
                                                rank: grade ?? "—",
                                            }
                                        )}
                                    >
                                        {grade ?? "—"}
                                    </span>
                                ) : null}
                                <div className="nl-record-best__score">
                                    <span
                                        className="nl-metric-display nl-toned"
                                        data-tone={
                                            record && gradeMode === "basic"
                                                ? scoreTone(record.score)
                                                : undefined
                                        }
                                    >
                                        {gradeMode === "recital"
                                            ? record?.grade_recital
                                                ? (
                                                      record.grade_recital / 100
                                                  ).toFixed(2)
                                                : empty
                                            : count(record?.score)}
                                    </span>
                                    {record && gradeMode === "basic" ? (
                                        <span className="nl-metadata nl-muted">
                                            {formatProfileDate(
                                                record.besttime,
                                                locale
                                            )}{" "}
                                            {t("music.record.achieved")}
                                        </span>
                                    ) : null}
                                </div>
                                {data.ranking.userRank !== null &&
                                data.ranking.totalCount > 0 ? (
                                    <div className="nl-record-best__standing">
                                        <span className="nl-metadata nl-muted">
                                            {t("rankings.myRank")}
                                        </span>
                                        <strong className="nl-metric-display">
                                            #
                                            {data.ranking.userRank.toLocaleString(
                                                locale
                                            )}
                                        </strong>
                                        <span className="nl-metadata nl-muted">
                                            /{" "}
                                            {t("music.info.players", {
                                                count: data.ranking.totalCount,
                                            })}
                                        </span>
                                    </div>
                                ) : null}
                            </div>
                            <dl className="nl-record-best__facts nl-control">
                                {[
                                    [
                                        t("record.playCount"),
                                        count(record?.play_count),
                                    ],
                                    [
                                        t("music.record.maxCombo"),
                                        count(record?.max_combo),
                                    ],
                                    [
                                        t("music.record.fullCombo"),
                                        count(record?.fullcombo_count),
                                    ],
                                    ["Pianist", count(record?.pianistic_count)],
                                ].map(([label, value]) => (
                                    <div key={label as string}>
                                        <dt className="nl-muted">{label}</dt>
                                        <dd className="nl-metric-value">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <dl className="nl-record-best__judgements">
                                {(
                                    [
                                        ["sjust", record?.judge_sjust],
                                        ["just", record?.judge_just],
                                        ["good", record?.judge_good],
                                        ["miss", record?.judge_miss],
                                    ] as const
                                ).map(([key, value]) => (
                                    <div key={key}>
                                        <dt>
                                            <JudgementMarker judgement={key} />
                                        </dt>
                                        <dd className="nl-metric-value">
                                            {value === null ||
                                            value === undefined
                                                ? empty
                                                : value.toLocaleString(locale)}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    </Disclosure>
                </section>
                {gradeMode === "basic" ? (
                    <JudgementAnalysis data={data} />
                ) : null}
                <section className="nl-detail-box">
                    <Disclosure
                        title={t("record.progress")}
                        heading="section"
                        open
                    >
                        <ScoreImprovementChart
                            points={data.scoreTrend}
                            gradeMode={gradeMode}
                        />
                    </Disclosure>
                </section>
                <section className="nl-detail-box">
                    <Disclosure
                        title={t("music.record.recentPlays")}
                        heading="section"
                    >
                        {data.recentChartPlays.length ? (
                            <RecentRecordPlays
                                plays={[...data.recentChartPlays].reverse()}
                            />
                        ) : (
                            <p className="nl-body-secondary nl-muted">
                                {t("music.record.noRecentPlays")}
                            </p>
                        )}
                    </Disclosure>
                </section>
            </div>
        </div>
    );
}

/** 로그아웃 상태의 내 기록입니다. 데이터가 필요 없어 불러오는 동안에도 그대로 보입니다. */
export function MusicRecordGuest({
    musicIndex,
    difficulty,
}: {
    musicIndex: string;
    difficulty: string;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const id = useId();
    return (
        <section
            className="nl-overview__section nl-overview__card"
            aria-labelledby={id}
        >
            <div className="nl-heading-row">
                <h2 id={id} className="nl-section-title">
                    {t("detail.record")}
                </h2>
                <IntentLink
                    className="nl-heading-link nl-control"
                    href={href(
                        `/login?returnTo=${encodeURIComponent(href(`/music/${musicIndex}/${difficulty.toLowerCase()}?tab=record`))}`
                    )}
                >
                    {t("detail.myBestLogin")}
                    <ChevronRight aria-hidden />
                </IntentLink>
            </div>
        </section>
    );
}
