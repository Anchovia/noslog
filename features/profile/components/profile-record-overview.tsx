"use client";

import { ChevronDown, Lock } from "lucide-react";
import { useState } from "react";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import JudgementMarker, {
    judgementLabels,
} from "@/components/ui/judgement-marker";
import StackedBar from "@/components/ui/stacked-bar";
import { ScoreGrade } from "@/features/music/components/chart-leaderboard";
import type { ProfileStats } from "@/features/profile/schemas/profile-stats-schema";
import type { ProfileUser } from "@/features/profile/types/profile";

const judgementColors: Record<keyof typeof judgementLabels, string> = {
    sjust: "var(--nl-judgement-s-just)",
    just: "var(--nl-judgement-just)",
    good: "var(--nl-judgement-good)",
    near: "var(--nl-judgement-near)",
    miss: "var(--nl-judgement-miss)",
};
/**
 * 통계 탭의 기록 구역은 랭크 분포(공식 사이트 랭크 수 + FC 막대, 플레이 횟수, 막대는 등급 색)와 판정 요약으로 이뤄집니다.
 * 개요 옆 열에 있던 기록 개요를 나눠 옮겼습니다(개요 옆 열은 레벨별 달성 요약).
 */
export function ProfileRankDistribution({
    user,
    privatePlayCount = null,
}: {
    user: ProfileUser;
    /** 본인에게만 보입니다. 공개 설정으로 숨긴 플레이 횟수를 자물쇠와 함께 보여 줍니다. */
    privatePlayCount?: number | null;
}) {
    const locale = useLocale();
    const t = useTranslations();
    const [expanded, setExpanded] = useState(false);
    const publicPlayCount =
        user.play_count !== null && !user.hide_play_count
            ? user.play_count
            : null;
    const playCountPrivate =
        publicPlayCount === null && privatePlayCount !== null;
    const playCount = publicPlayCount ?? privatePlayCount;
    const rows = [
        { rank: "P", value: user.score_p },
        { rank: "S", value: user.score_s },
        { rank: "A+", value: user.score_a2 },
        { rank: "A", value: user.score_a },
        { rank: "B+", value: user.score_b2 },
        { rank: "B", value: user.score_b },
        { rank: "C", value: user.score_c },
        { rank: "D", value: user.score_d },
    ];
    // FC 막대는 맨 위로 옮겼으며 FC 램프와 Pianist(P 랭크, 프로필 카드와 같은 계산)를 함께 보여 줍니다.
    const fullCombo =
        user.score_f === null && user.score_p === null
            ? null
            : (user.score_f ?? 0) + (user.score_p ?? 0);
    const shown = [
        { rank: "FC", value: fullCombo },
        ...(expanded ? rows : rows.slice(0, 4)),
    ];
    const maximum = Math.max(
        1,
        fullCombo ?? 0,
        ...rows.map((row) => row.value ?? 0)
    );
    const countWidth = `${Math.max(...shown.map((row) => (row.value?.toLocaleString(locale) ?? "—").length))}ch`;
    // 5번째부터는 늘 그려 두고 접습니다. 펼칠 때 높이와 불투명도가 펼침과 같이 바뀝니다.
    const listed = [
        { rank: "FC", value: fullCombo, folded: false },
        ...rows.map((row, index) => ({ ...row, folded: index >= 4 })),
    ];
    return (
        <section
            className="nl-profile-section nl-profile-ranks"
            aria-labelledby="profile-ranks-title"
        >
            <h2 id="profile-ranks-title" className="nl-section-title">
                {t("profile.rankDistribution")}
            </h2>
            <dl
                id="profile-rank-distribution"
                className="nl-profile-distribution nl-stack nl-stack--8"
            >
                {listed.map((row) => (
                    <div
                        key={row.rank}
                        className={
                            row.folded ? "nl-disclosure-panel" : undefined
                        }
                        hidden={row.folded && !expanded}
                    >
                        <dt className="nl-full-combo-slot">
                            {row.rank === "FC" ? (
                                <span className="nl-full-combo nl-tag-label">
                                    {t("profile.fullComboShort")}
                                </span>
                            ) : (
                                <ScoreGrade rank={row.rank} />
                            )}
                        </dt>
                        <dd
                            className="nl-bar-list__track nl-profile-distribution__track"
                            aria-hidden
                        >
                            <span
                                className="nl-bar-list__fill nl-chart-reveal nl-chart-bar"
                                data-rank={row.rank}
                                style={{
                                    width: `${((row.value ?? 0) / maximum) * 100}%`,
                                }}
                            />
                        </dd>
                        <dd
                            className="nl-metric-value"
                            style={{ width: countWidth }}
                        >
                            {row.value?.toLocaleString(locale) ?? "—"}
                        </dd>
                    </div>
                ))}
            </dl>
            <button
                type="button"
                className="nl-profile-disclosure nl-text-button nl-control"
                aria-expanded={expanded}
                aria-controls="profile-rank-distribution"
                onClick={() => setExpanded((value) => !value)}
            >
                {t(expanded ? "profile.collapse" : "profile.showAllRanks")}
                <ChevronDown aria-hidden />
            </button>
            {playCount !== null ? (
                <dl className="nl-profile-play-count">
                    <dt className="nl-control nl-muted">
                        {t("profile.playCountLabel")}
                    </dt>
                    <dd
                        className="nl-metric-value nl-profile-play-count__value"
                        data-private={playCountPrivate || undefined}
                        title={
                            playCountPrivate ? t("profile.onlyMe") : undefined
                        }
                    >
                        {playCountPrivate ? <Lock aria-hidden /> : null}
                        {playCount.toLocaleString(locale)}
                        {playCountPrivate ? (
                            <span className="sr-only">
                                {" "}
                                ({t("profile.onlyMe")})
                            </span>
                        ) : null}
                    </dd>
                </dl>
            ) : null}
        </section>
    );
}

export function ProfileJudgementSummary({
    judgement,
}: {
    judgement: ProfileStats["judgement"];
}) {
    const locale = useLocale();
    const t = useTranslations();
    const keys = Object.keys(
        judgementLabels
    ) as (keyof typeof judgementLabels)[];
    const total = Object.values(judgement.counts).reduce(
        (sum, value) => sum + value,
        0
    );
    return (
        <section
            className="nl-profile-section nl-profile-judgement"
            aria-labelledby="profile-judgement-title"
        >
            <div className="nl-profile-judgement-header">
                <h2 id="profile-judgement-title" className="nl-section-title">
                    {t("profile.judgementSummary")}
                </h2>
                {/* 기준은 도움말로 숨기지 않고 늘 보이는 한 줄로 둡니다. */}
                <p className="nl-caption">
                    {t("profile.judgementBasis", {
                        count: judgement.chartCount.toLocaleString(locale),
                    })}
                </p>
            </div>
            {total > 0 ? (
                <>
                    {/* 공용 누적 막대 한 줄이며 라벨이 없습니다. */}
                    <StackedBar
                        rows={[
                            {
                                key: "judgement",
                                segments: keys.map((key) => ({
                                    key,
                                    value: judgement.counts[key],
                                    color: judgementColors[key],
                                })),
                            },
                        ]}
                    />
                    <dl className="nl-profile-judgements">
                        {keys.map((key) => (
                            <div key={key}>
                                <dt>
                                    <JudgementMarker judgement={key} />
                                </dt>
                                <dd className="nl-metric-value">
                                    {judgement.counts[key].toLocaleString(
                                        locale
                                    )}
                                </dd>
                                <dd className="nl-profile-judgements__share">
                                    {(
                                        (judgement.counts[key] / total) *
                                        100
                                    ).toLocaleString(locale, {
                                        minimumFractionDigits: 1,
                                        maximumFractionDigits: 1,
                                    })}
                                    %
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <dl className="nl-profile-play-count">
                        <dt className="nl-control nl-muted">
                            {t("profile.totalNotes")}
                        </dt>
                        <dd className="nl-metric-value">
                            {total.toLocaleString(locale)}
                        </dd>
                    </dl>
                </>
            ) : (
                <p className="nl-body-secondary nl-muted">
                    {t("profile.judgementEmpty")}
                </p>
            )}
        </section>
    );
}
