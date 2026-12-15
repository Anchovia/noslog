"use client";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import IntentLink from "@/components/ui/intent-link";
import { SkeletonText } from "@/components/ui/skeleton";
import { ScoreGrade } from "@/features/music/components/chart-leaderboard";
import type {
    ProfileMetric,
    ProfilePlay,
} from "@/features/profile/schemas/public-profile-schema";
import { rankTone, scoreTone } from "@/lib/music/score-tone";
import {
    formatProfilePlayTime,
    formatProfileRecordDate,
} from "@/lib/profile/profile-play-time";

/**
 * 기록 줄은 좁은 칸(폰)에서 두 줄(자켓 44, 곡과 난이도, 점수, 등급, 오른쪽 값)이고, 넓은 칸에서는 열이 고정된 표 행입니다
 * (베스트는 자켓 36, 곡과 아랫줄 난이도, 점수, 등급, 곡 순위, 날짜, Grd 이고, 최근은 자켓, 곡과 난이도, 점수, 등급, 새 기록, 플레이 시각입니다).
 * 표에서도 난이도는 곡 이름 아랫줄에 둡니다(osu!, Spotify처럼 곡 정보는 곡 이름에 붙이고 결과는 오른쪽에 모읍니다).
 * 값(Grd, pt)은 늘 소수 둘째 자리까지 씁니다. 같은 정수로 보이던 곡을 비교할 수 있게 하려는 것입니다(피드백).
 * 같은 마크업에 칸 폭(container query)만 다릅니다. profile.css `nl-profile-play-row`
 */
export default function ProfilePlayRow({
    play,
    metric,
}: {
    play: ProfilePlay;
    metric: ProfileMetric;
}) {
    const locale = useLocale();
    const href = useLocalizedHref();
    const t = useTranslations();
    // 베스트와 기록 탭은 달성 날짜만, 최근 플레이는 플레이 시각을 보여 줍니다.
    const playedAt =
        play.chartRank !== null || play.position !== null
            ? formatProfileRecordDate(play.playedAt, locale)
            : formatProfilePlayTime(play.playedAt, locale);
    return (
        <li>
            <IntentLink
                className="nl-profile-play-row nl-bleed-row"
                href={href(
                    `/music/${play.musicIndex}/${play.difficulty.toLowerCase()}`
                )}
            >
                <MusicJacket
                    index={play.musicIndex}
                    title={play.title}
                    background={play.background}
                    appearance="foundation"
                    className="nl-profile-play-row__jacket"
                />
                <span
                    className="nl-profile-play-row__title nl-entity-title"
                    title={play.title}
                >
                    {play.title}
                </span>
                <span className="nl-profile-play-row__meta">
                    <span
                        className={`nl-profile-play-row__difficulty nl-metadata nl-level--${play.difficulty.toLowerCase()}`}
                    >
                        {play.difficulty.toUpperCase()} {play.level}
                    </span>
                    <span
                        className="nl-profile-play-row__score nl-metric-value nl-toned"
                        data-tone={scoreTone(play.score)}
                    >
                        {play.score.toLocaleString(locale)}
                    </span>
                    <span className="nl-profile-play-row__grade">
                        <ScoreGrade rank={play.rank} />
                        {play.fullCombo ? (
                            <span className="nl-full-combo nl-tag-label">
                                {t("profile.fullComboShort")}
                            </span>
                        ) : null}
                    </span>
                </span>
                {play.chartRank !== null ? (
                    // 악곡 순위 1, 2, 3 은 순위표 시상 색을 쓰고, 4위부터는 흐린 글자 그대로입니다.
                    <span
                        className="nl-profile-play-row__chart nl-metric-value nl-muted nl-toned"
                        data-tone={rankTone(play.chartRank)}
                    >
                        <span className="sr-only">
                            {t("profile.column.chartRank")}{" "}
                        </span>
                        #{play.chartRank.toLocaleString(locale)}
                    </span>
                ) : null}
                {play.newBest ? (
                    <span className="nl-profile-play-row__new nl-tag">
                        {t("profile.newBest")}
                    </span>
                ) : null}
                {playedAt ? (
                    <time
                        className="nl-profile-play-row__time nl-metadata nl-muted"
                        dateTime={playedAt.dateTime}
                    >
                        {playedAt.label}
                    </time>
                ) : null}
                {play.contribution !== null ? (
                    <span
                        className="nl-metric-value nl-profile-play-row__contribution nl-toned"
                        data-tone={scoreTone(play.score)}
                    >
                        {formatProfileContribution(play.contribution, locale)}{" "}
                        {metric === "grade" ? "Grd" : "pt"}
                    </span>
                ) : null}
            </IntentLink>
        </li>
    );
}

/** 곡별 Grd와 pt는 늘 소수 둘째 자리까지(118.30, 150.00) 쓰고, 세로로 자리가 맞게 합니다. */
export function formatProfileContribution(value: number, locale: string) {
    return value.toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

/** 표 머리는 넓은 칸에서만 보입니다. 줄마다 글자가 스스로 설명해 화면 읽기에는 숨깁니다. 난이도는 곡 칸 아랫줄이라 머리 글자가 없습니다. */
export function ProfilePlayListHead({
    kind,
    metric,
}: {
    /** all은 곡 순위, 날짜, 값(기록 탭, 개요 베스트)까지이고 recent는 플레이 시각까지입니다. */
    kind: "all" | "recent";
    metric: ProfileMetric;
}) {
    const t = useTranslations();
    const record = kind !== "recent";
    return (
        <div
            className="nl-profile-play-head nl-control nl-muted"
            aria-hidden="true"
        >
            <span className="nl-profile-play-head__song">
                {t("profile.column.song")}
            </span>
            <span className="nl-profile-play-row__score">
                {t("profile.column.score")}
            </span>
            {/* 등급 칸은 머리 글자를 비웁니다. 점수 랭크가 한 낱말처럼 붙어 보였기 때문입니다. */}
            {record ? (
                <span className="nl-profile-play-row__chart">
                    {t("profile.column.chartRank")}
                </span>
            ) : (
                <span className="nl-profile-play-row__new" />
            )}
            <span className="nl-profile-play-row__time">
                {t(record ? "profile.column.date" : "profile.column.playedAt")}
            </span>
            {record ? (
                <span className="nl-profile-play-row__contribution">
                    {metric === "grade" ? "Grd" : "pt"}
                </span>
            ) : null}
        </div>
    );
}

/**
 * 기록 줄 스켈레톤은 같은 줄 틀에 자켓, 이름, 점수 자리를 둡니다. 값(Grd, pt)과 날짜 칸은 모르면 두지 않습니다.
 */
function ProfilePlayRowSkeleton({ kind }: { kind?: "all" }) {
    return (
        <li aria-hidden="true">
            <span className="nl-profile-play-row nl-bleed-row">
                <span className="nl-jacket nl-profile-play-row__jacket nl-skeleton" />
                <SkeletonText
                    className="nl-profile-play-row__title nl-entity-title"
                    width="m"
                />
                <span className="nl-profile-play-row__meta">
                    {kind ? (
                        <>
                            <SkeletonText
                                className="nl-profile-play-row__difficulty nl-metadata"
                                sample="REAL 0"
                            />
                            <SkeletonText
                                className="nl-profile-play-row__score nl-metric-value"
                                sample="000,000"
                            />
                            <span className="nl-profile-play-row__grade">
                                <span className="nl-score-grade nl-skeleton" />
                            </span>
                        </>
                    ) : (
                        <SkeletonText className="nl-metric-value" width="m" />
                    )}
                </span>
                {kind ? (
                    <>
                        <SkeletonText
                            className="nl-profile-play-row__chart nl-metric-value"
                            sample="#0"
                        />
                        <SkeletonText
                            className="nl-profile-play-row__time nl-metadata"
                            sample="00.00"
                        />
                        <SkeletonText
                            className="nl-profile-play-row__contribution nl-metric-value"
                            sample="000.00 Grd"
                        />
                    </>
                ) : null}
            </span>
        </li>
    );
}

/** 기록 목록 스켈레톤은 실제 목록(`nl-profile-play-list`, 구분선 줄)과 같은 틀입니다. */
export function ProfilePlayListSkeleton({
    count = 5,
    kind,
}: {
    count?: number;
    kind?: "all";
}) {
    return (
        <ol className="nl-profile-play-list" aria-hidden="true">
            {Array.from({ length: count }, (_, index) => (
                <ProfilePlayRowSkeleton key={index} kind={kind} />
            ))}
        </ol>
    );
}
