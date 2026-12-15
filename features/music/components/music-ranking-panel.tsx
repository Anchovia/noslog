"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useId, useRef } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import IntentLink from "@/components/ui/intent-link";
import Pagination from "@/components/ui/pagination";
import type { ChartScorePlayer } from "@/features/music/schemas/chart-ranking-schema";
import type { MusicDetailProps } from "@/features/music/types/music-detail";

import ChartLeaderboard from "./chart-leaderboard";
import ScoreScatter from "./score-scatter";

export default function MusicRankingPanel({
    data,
    gradeMode,
    onPageChange,
    busy = false,
    focusRequested,
    onFocused,
}: {
    data: MusicDetailProps;
    gradeMode: "basic" | "recital";
    onPageChange: (page: number) => void;
    busy?: boolean;
    focusRequested?: () => boolean;
    onFocused?: () => void;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const list = useRef<HTMLDivElement>(null);
    const sectionId = useId();
    const previousPage = useRef(data.ranking.page);
    const { rows, page, pageSize, totalCount } = data.ranking;
    const user = data.userPlayData;
    useEffect(() => {
        if (!focusRequested?.() && previousPage.current === page) return;
        previousPage.current = page;
        list.current?.focus({ preventScroll: true });
        list.current?.scrollIntoView({ block: "start" });
        onFocused?.();
    }, [page, focusRequested, onFocused]);
    // 곡선 위 사진에서 고른 사람이 이 페이지에 있으면 그 줄로 가고, 없으면 그 페이지로 넘긴 뒤 그 줄로 갑니다.
    const pendingPlayer = useRef<number | null>(null);
    const revealRow = (userId: number) => {
        const row = document.getElementById(`chart-rank-${userId}`);
        if (!row) return false;
        row.scrollIntoView({ block: "center" });
        row.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
        return true;
    };
    useEffect(() => {
        if (pendingPlayer.current === null) return;
        if (revealRow(pendingPlayer.current)) pendingPlayer.current = null;
    }, [rows]);
    const showPlayer = (player: ChartScorePlayer) => {
        const target = Math.ceil(player.row_number / pageSize);
        if (target === page && revealRow(player.user_id)) return;
        pendingPlayer.current = player.user_id;
        onPageChange(target);
    };
    // 0명이면 점수 자, 페이지 넘김, 표 머리 줄 없이 안내 한 줄만 보입니다. 점수 자는 1명 이상일 때부터 보입니다.
    const empty = !totalCount;
    const returnPath = href(
        `/music/${data.music.index}/${data.difficulty.toLowerCase()}?tab=ranking${page > 1 ? `&page=${page}` : ""}`
    );
    return (
        <section
            className="nl-ranking-section nl-detail-box nl-stack nl-stack--12"
            aria-labelledby={`${sectionId}-title`}
        >
            <div className="nl-heading-row">
                <h2 id={`${sectionId}-title`} className="nl-section-title">
                    {t("rankings.column.rank")}
                </h2>
                {!data.isLoggedIn ? (
                    <IntentLink
                        className="nl-heading-link nl-control"
                        href={href(
                            `/login?returnTo=${encodeURIComponent(returnPath)}`
                        )}
                    >
                        {t("ranking.signIn")}
                        <ChevronRight aria-hidden />
                    </IntentLink>
                ) : null}
            </div>
            {empty || gradeMode === "recital" ? null : (
                <ScoreScatter
                    scores={data.chartDetail.scoreSeries}
                    distribution={data.chartDetail.scoreDistribution}
                    players={data.ranking.players ?? []}
                    meId={user?.user_id ?? null}
                    onShowPlayer={showPlayer}
                />
            )}
            <div
                className="nl-ranking-list nl-stack"
                ref={list}
                tabIndex={-1}
                aria-label={t("detail.ranking")}
            >
                {empty ? null : (
                    <span className="sr-only" role="status">
                        {t("ranking.range", {
                            first: ((page - 1) * pageSize + 1).toLocaleString(
                                locale
                            ),
                            last: Math.min(
                                page * pageSize,
                                totalCount
                            ).toLocaleString(locale),
                            total: totalCount.toLocaleString(locale),
                        })}
                    </span>
                )}
                <ChartLeaderboard
                    rows={rows}
                    currentUserId={user?.user_id}
                    gradeMode={gradeMode}
                    emptyMessage={t("music.ranking.empty")}
                />
                {empty ? null : (
                    <Pagination
                        page={page}
                        totalPages={Math.ceil(totalCount / pageSize)}
                        onPageChange={onPageChange}
                        label={t("music.ranking.pagination")}
                        pageLabel={(value) =>
                            t("ranking.page", {
                                page: value.toLocaleString(locale),
                            })
                        }
                        previousLabel={t("common.previousPage")}
                        nextLabel={t("common.nextPage")}
                        busy={busy}
                    />
                )}
            </div>
        </section>
    );
}
