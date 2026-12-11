"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import PageContainer from "@/components/layout/page-container";
import Button from "@/components/ui/button";
import CompactSelect from "@/components/ui/compact-select";
import Pagination from "@/components/ui/pagination";
import ResultState from "@/components/ui/result-state";
import SearchField from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoadingStatus } from "@/components/ui/skeleton";
import SortMenu from "@/components/ui/sort-menu";
import useGlobalRankings from "@/features/rankings/hooks/use-global-rankings";
import type {
    GlobalRankingPayload,
    GlobalRankingQuery,
} from "@/features/rankings/schemas/global-ranking-schema";
import { GLOBAL_RANKING_PAGE_SIZE } from "@/features/rankings/schemas/global-ranking-schema";
import useDelayedFlag from "@/lib/hooks/use-delayed-flag";
import useUrlSearchField from "@/lib/hooks/use-url-search-field";

import PlayerRankingRow, {
    PlayerRankingRowSkeleton,
} from "./player-ranking-row";
import RankingPersonalPosition from "./ranking-personal-position";

// 재설계 뒤에도 상단(제목, 모드 세그먼트, 지표 탭과 지역)은 이전 그대로 둡니다.
// 그 아래에 내 순위 한 줄과 표를 두며 정보가 적어 폭을 채우지 않고 640 가운데에 둡니다.
export default function GlobalRankingPage({
    initialQuery,
    initialData,
    viewerId,
}: {
    initialQuery: GlobalRankingQuery;
    initialData: GlobalRankingPayload | null;
    viewerId: number | null;
}) {
    const t = useTranslations();
    const {
        query,
        controls,
        data,
        result,
        navigate,
        href,
        busy,
        retry: retryRequest,
    } = useGlobalRankings(initialQuery, initialData, viewerId);
    // 모드와 지표 전환은 순위와 값의 뜻이 바뀝니다. 스켈레톤 지연 동안만 이전 표를 흐리게 두고 넘으면 같은 틀 스켈레톤을 보입니다.
    // 쪽과 지역은 같은 뜻이라 이전 표를 흐리게 둡니다.
    const switching = useDelayedFlag(
        busy &&
            data !== null &&
            (data.query.mode !== query.mode ||
                data.query.metric !== query.metric),
        `${query.mode}-${query.metric}`
    );
    const totalPages = Math.max(
        1,
        Math.ceil((data?.totalCount ?? 0) / GLOBAL_RANKING_PAGE_SIZE)
    );
    const search = useUrlSearchField({
        query: controls.q ?? "",
        onCommit: (q) => navigate({ ...controls, q, page: 1 }),
    });
    const retry = (
        <Button variant="secondary" onClick={() => retryRequest()}>
            {t("common.retry")}
        </Button>
    );
    return (
        <PageContainer className="nl-global-rankings">
            <div className="nl-global-rankings__measure">
                <div className="nl-global-rankings__title-row">
                    <h1 id="global-ranking-title" className="nl-page-title">
                        {t("rankings.title")}
                    </h1>
                    <SegmentedControl
                        label={t("rankings.modeNav")}
                        value={controls.mode}
                        onValueChange={(mode) =>
                            navigate({ ...controls, mode, page: 1 })
                        }
                        options={[
                            { value: "basic", label: "Basic" },
                            { value: "recital", label: "Recital" },
                        ]}
                    />
                </div>
                <div className="nl-global-ranking-controls">
                    <SortMenu
                        label={t("rankings.metricNav")}
                        value={controls.metric}
                        onValueChange={(metric) =>
                            navigate({ ...controls, metric, page: 1 })
                        }
                        options={[
                            {
                                value: "grade",
                                label: t("rankings.metric.grade"),
                            },
                            {
                                value: "rating",
                                label: t("rankings.metric.rating"),
                            },
                        ]}
                    />
                    <CompactSelect
                        pill
                        label={t("rankings.regionNav")}
                        value={controls.region}
                        onValueChange={(region) =>
                            navigate({ ...controls, region, page: 1 })
                        }
                        options={[
                            { value: "all", label: t("rankings.region.all") },
                            { value: "kr", label: t("country.korea") },
                            { value: "jp", label: t("country.japan") },
                            {
                                value: "global",
                                label: t("rankings.region.other"),
                            },
                        ]}
                    />
                    <SearchField
                        {...search.inputProps}
                        inline
                        maxLength={50}
                        aria-label={t("rankings.search")}
                        placeholder={t("rankings.search")}
                        clearLabel={t("discovery.clearQuery")}
                        onClear={search.clear}
                    />
                </div>
                <section
                    id="global-ranking-results"
                    aria-labelledby="global-ranking-title"
                    aria-busy={busy}
                    tabIndex={-1}
                    className="nl-global-ranking-content"
                >
                    {result.isError ? (
                        <ResultState
                            message={t("rankings.loadError")}
                            error
                            action={retry}
                        />
                    ) : busy && data ? (
                        // 갱신 중에는 이전 순위표를 흐린 색으로 두고 안내는 화면 읽기에만 둡니다. 글자 한 줄이 끼어 순위표가 밀리지 않게 하려는 것입니다.
                        <LoadingStatus label={t("rankings.updating")} />
                    ) : null}
                    {!data && result.isError ? null : !data || switching ? (
                        // 첫 불러오기와 길어진 뜻 바뀜 전환에서는 순위표와 같은 틀을 씁니다(머리글은 실제 글자이고 줄만 스켈레톤입니다). 안내는 화면 읽기에만 둡니다.
                        <div aria-busy="true">
                            {data ? null : (
                                <LoadingStatus
                                    label={t("rankings.loadingInitial")}
                                />
                            )}
                            <div
                                className="nl-ranking-head nl-muted"
                                aria-hidden
                            >
                                <span className="nl-ranking-head__rank">
                                    {t("rankings.column.rank")}
                                </span>
                                <span className="nl-ranking-head__player">
                                    {t("rankings.column.player")}
                                </span>
                                <span className="nl-ranking-head__value">
                                    {t(
                                        controls.metric === "rating"
                                            ? "rankings.metric.rating"
                                            : "rankings.metric.grade"
                                    )}
                                </span>
                            </div>
                            <ol
                                className="nl-global-ranking-list"
                                aria-hidden="true"
                            >
                                {Array.from({ length: 10 }, (_, index) => (
                                    <PlayerRankingRowSkeleton key={index} />
                                ))}
                            </ol>
                        </div>
                    ) : data.status === "unavailable" ? (
                        <ResultState
                            message={t("rankings.ratingUnavailable")}
                            action={
                                <Button
                                    variant="secondary"
                                    onClick={() =>
                                        navigate({
                                            ...query,
                                            metric: "grade",
                                            page: 1,
                                        })
                                    }
                                >
                                    {t("rankings.showOfficialGrade")}
                                </Button>
                            }
                        />
                    ) : !data.totalCount ? (
                        <ResultState message={t("rankings.empty")} />
                    ) : (
                        <>
                            <div>
                                <div
                                    className="nl-ranking-head nl-muted"
                                    aria-hidden
                                >
                                    <span className="nl-ranking-head__rank">
                                        {t("rankings.column.rank")}
                                    </span>
                                    <span className="nl-ranking-head__player">
                                        {t("rankings.column.player")}
                                    </span>
                                    <span className="nl-ranking-head__value">
                                        {t(
                                            data.query.metric === "rating"
                                                ? "rankings.metric.rating"
                                                : "rankings.metric.grade"
                                        )}
                                    </span>
                                </div>
                                <ol
                                    className="nl-global-ranking-list"
                                    start={
                                        (data.page - 1) *
                                            GLOBAL_RANKING_PAGE_SIZE +
                                        1
                                    }
                                >
                                    {data.rows.map((row) => (
                                        <PlayerRankingRow
                                            key={row.id}
                                            row={row}
                                            query={data.query}
                                            current={row.id === data.viewerId}
                                        />
                                    ))}
                                </ol>
                                <RankingPersonalPosition
                                    data={data}
                                    pageHref={(page) =>
                                        href({ ...data.query, page })
                                    }
                                    busy={busy}
                                    onMyPosition={(page, id) =>
                                        navigate(
                                            { ...data.query, page },
                                            `ranking-player-${id}`
                                        )
                                    }
                                />
                            </div>
                        </>
                    )}
                </section>
                {/* 한 페이지뿐이어도 이전과 다음 화살표와 1은 그리지만 기록이 없으면 넘길 페이지도 없습니다. */}
                {data?.status === "available" && data.totalCount ? (
                    <Pagination
                        page={data.page}
                        totalPages={totalPages}
                        onPageChange={(page) =>
                            navigate(
                                { ...data.query, page },
                                "global-ranking-results"
                            )
                        }
                        pageHref={(page) => href({ ...data.query, page })}
                        label={t("rankings.pagination")}
                        pageLabel={(page) => t("rankings.pageLabel", { page })}
                        previousLabel={t("common.previousPage")}
                        nextLabel={t("common.nextPage")}
                        busy={busy}
                        showSingle
                    />
                ) : null}
                <p className="sr-only" aria-live="polite" aria-atomic="true">
                    {data?.status === "available" && !busy && !result.isError
                        ? t("rankings.resultAnnouncement", {
                              start: data.totalCount
                                  ? (data.page - 1) * GLOBAL_RANKING_PAGE_SIZE +
                                    1
                                  : 0,
                              end: Math.min(
                                  data.page * GLOBAL_RANKING_PAGE_SIZE,
                                  data.totalCount
                              ),
                              count: data.totalCount,
                          })
                        : ""}
                </p>
            </div>
        </PageContainer>
    );
}
