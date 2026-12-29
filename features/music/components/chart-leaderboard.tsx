"use client";

import Image from "next/image";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import Avatar from "@/components/ui/avatar";
import CountryMarker from "@/components/ui/country-marker";
import IntentLink from "@/components/ui/intent-link";
import { SkeletonText } from "@/components/ui/skeleton";
import {
    rankAssetNames,
    rankDisplayName,
} from "@/features/music/music-detail-config";
import type { ChartRankingRow } from "@/features/music/schemas/chart-ranking-schema";
import { hasFullComboLamp, isPianist } from "@/lib/music/clear-mark";
import { scoreTone } from "@/lib/music/score-tone";

/** 등급 메달은 순위표에서 아이콘 20, 작은 자리에서 16입니다. */
export function ScoreGrade({
    rank,
    size = 20,
}: {
    rank: string;
    size?: 16 | 20;
}) {
    const t = useTranslations();
    const asset = rankAssetNames[rank.toUpperCase()];
    return (
        <span
            className="nl-score-grade"
            data-size={size === 16 ? "small" : undefined}
        >
            {asset ? (
                <Image
                    src={`/grade/grade_${asset}.png`}
                    alt={t("music.record.rankLabel", {
                        rank: rankDisplayName(rank),
                    })}
                    width={size}
                    height={size}
                />
            ) : (
                <span className="sr-only">{rank || "—"}</span>
            )}
        </span>
    );
}

function FullComboMark({ fcType }: { fcType: number }) {
    return (
        <span
            className="nl-full-combo-slot"
            aria-hidden={!hasFullComboLamp(fcType) || undefined}
        >
            <span
                className="nl-full-combo nl-tag-label"
                data-empty={!hasFullComboLamp(fcType) || undefined}
            >
                FC
            </span>
        </span>
    );
}

// 유저 랭킹 페이지와 같은 행(nl-player-row)이며 순위, 아바타, 국기, 이름, 오른쪽 끝은 등급 메달, 점수, FC입니다.
// 검정 명판은 넣지 않습니다. 곡 순위는 모드와 무관하고, 오른쪽 끝이 넓어 이름 칸이 모자라기 때문입니다.
function ChartLeaderboardRow({
    row,
    current,
    gradeMode,
}: {
    row: ChartRankingRow;
    current: boolean;
    gradeMode: "basic" | "recital";
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const locale = useLocale();
    const name = row.user.username ?? t("ranking.unknownPlayer");
    const language = /\p{Script=Hangul}/u.test(name)
        ? "ko"
        : /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(name)
          ? "ja"
          : "en";
    const pianist = isPianist(row.fc_type, row.score);
    return (
        <li
            id={`chart-rank-${row.user_id}`}
            className="nl-player-row"
            value={row.position}
            data-current={current || undefined}
        >
            <span
                className={`nl-player-row__rank ${row.position <= 3 ? "nl-emphasis-label" : "nl-metric-value"}`}
                data-podium={row.position <= 3 ? row.position : undefined}
            >
                {row.position.toLocaleString(locale)}
            </span>
            <Avatar
                src={row.user.avatar}
                fallbackName={row.user.username}
                size="compact"
            />
            <div className="nl-player-row__identity">
                <div className="nl-player-row__name nl-inline">
                    <CountryMarker country={row.user.country ?? ""} />
                    <IntentLink
                        href={href(`/profile/${row.user_id}`)}
                        className="nl-player-row__link nl-truncate nl-link nl-emphasis-label"
                        lang={language}
                        title={name}
                    >
                        {name}
                    </IntentLink>
                    {current ? (
                        <span className="sr-only">{t("rankings.myRank")}</span>
                    ) : null}
                </div>
            </div>
            {gradeMode === "recital" ? (
                <span className="nl-chart-leaderboard__result">
                    <span className="nl-player-row__value nl-metric-value">
                        {row.grade == null ? "—" : (row.grade / 100).toFixed(2)}
                    </span>
                </span>
            ) : (
                <span className="nl-chart-leaderboard__result">
                    <ScoreGrade rank={pianist ? "P" : row.rank} />
                    {/* 점수는 목표 색(950k S 노랑, 990k, Pianist)을 쓰고, 950k 아래는 기본 글자색입니다. 내 기록과 개요 점수와 같은 색입니다. */}
                    <span
                        className="nl-player-row__value nl-metric-value nl-toned"
                        data-tone={pianist ? "pianist" : scoreTone(row.score)}
                    >
                        {row.score.toLocaleString(locale)}
                    </span>
                    <FullComboMark
                        fcType={row.score >= 1_000_000 ? 3 : row.fc_type}
                    />
                </span>
            )}
        </li>
    );
}

/**
 * 곡 순위 줄 스켈레톤은 같은 줄 틀(48, 순위 32, 사진 32, 이름, 등급, 점수, FC 칸)을 씁니다.
 */
function ChartLeaderboardRowSkeleton() {
    return (
        <li className="nl-player-row" aria-hidden="true">
            <span className="nl-player-row__rank nl-metric-value">
                <SkeletonText className="nl-metric-value" sample="00" />
            </span>
            <span className="nl-avatar nl-skeleton" />
            <div className="nl-player-row__identity">
                <SkeletonText
                    className="nl-player-row__link nl-truncate nl-emphasis-label"
                    width="m"
                />
            </div>
            <span className="nl-chart-leaderboard__result">
                <span className="nl-score-grade nl-skeleton" />
                <span className="nl-player-row__value nl-metric-value">
                    <SkeletonText
                        className="nl-metric-value"
                        sample="1,000,000"
                    />
                </span>
                <FullComboMark fcType={0} />
            </span>
        </li>
    );
}

export default function ChartLeaderboard({
    rows,
    currentUserId,
    gradeMode = "basic",
    emptyMessage,
    skeletonRows,
}: {
    rows: ChartRankingRow[];
    currentUserId?: number;
    /** recital이면 값 칸이 Recital 그레이드입니다(등급 메달, 점수, FC 없이). */
    gradeMode?: "basic" | "recital";
    /** 기록이 0명일 때 표 머리 줄 없이 왼쪽 정렬 안내 한 줄만 보여 줍니다(내 기록 빈 상태와 같은 꼴). */
    emptyMessage?: string;
    /** 불러오는 동안 같은 줄 틀의 스켈레톤을 N줄 보여 줍니다. */
    skeletonRows?: number;
}) {
    const t = useTranslations();
    if (!skeletonRows && !rows.length && emptyMessage)
        return <p className="nl-body-secondary nl-muted">{emptyMessage}</p>;
    return (
        <div className="nl-chart-leaderboard">
            <div className="nl-ranking-head nl-muted" aria-hidden>
                <span className="nl-ranking-head__rank">
                    {t("rankings.column.rank")}
                </span>
                <span className="nl-ranking-head__player">
                    {t("rankings.column.player")}
                </span>
                <span className="nl-ranking-head__value">
                    <span>
                        {gradeMode === "recital"
                            ? t("detail.grade")
                            : t("music.trend.score")}
                    </span>
                </span>
                {gradeMode === "recital" ? null : <FullComboMark fcType={0} />}
            </div>
            {skeletonRows ? (
                <ol className="nl-global-ranking-list" aria-hidden="true">
                    {Array.from({ length: skeletonRows }, (_, index) => (
                        <ChartLeaderboardRowSkeleton key={index} />
                    ))}
                </ol>
            ) : !rows.length && emptyMessage ? (
                <p className="nl-chart-leaderboard__empty nl-body-secondary nl-muted">
                    {emptyMessage}
                </p>
            ) : (
                <ol
                    className="nl-global-ranking-list"
                    aria-label={t("detail.ranking")}
                >
                    {rows.map((row) => (
                        <ChartLeaderboardRow
                            key={row.user_id}
                            row={row}
                            current={row.user_id === currentUserId}
                            gradeMode={gradeMode}
                        />
                    ))}
                </ol>
            )}
        </div>
    );
}
