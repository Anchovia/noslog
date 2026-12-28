"use client";

import { Play } from "lucide-react";
import {
    memo,
    startTransition,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionButton from "@/components/ui/action-button";
import type {
    TierBrowserBand,
    TierBrowserBandSummary,
    TierBrowserEntry,
    TierBrowserOverview,
    TierBrowserQuery,
    TierBrowserSort,
} from "@/features/tiers/schemas/tier-browser-schema";
import {
    tierValueColor,
    tierValueTextColor,
} from "@/lib/music/tier-value-color";
import { formatTierValue } from "@/lib/tiers/tier-scope";

import TierBrowserCard, {
    TierBrowserCardSkeleton,
    TierBrowserRow,
    TierBrowserRowSkeleton,
} from "./tier-browser-card";

export const TIER_BROWSER_BATCH_SIZE = 20;
const TIER_BROWSER_AUTO_BATCHES = 3;
const TIER_BROWSER_IDLE_SKELETONS = 6;

export function tierBrowserSkeletonCount(total: number, visible: boolean) {
    return Math.min(
        total,
        visible ? TIER_BROWSER_BATCH_SIZE : TIER_BROWSER_IDLE_SKELETONS
    );
}

/**
 * 구간 안 곡 순서를 정합니다. 구간은 곡 전체를 한 번에 받으므로 20개씩 자르기 전에 정렬합니다.
 * 레벨 순은 높은 레벨이 먼저이고 Real은 레벨 숫자 단위가 달라(1 부터 3) 맨 끝에 한 묶음으로 둡니다. 읽기 순은 일본어 읽기 가나다 순입니다.
 * 점수 낮은 순은 기록 없는 곡이 먼저이고 그다음 낮은 점수 순입니다. 같은 값끼리는 서열표 순입니다.
 */
export function sortTierBrowserEntries(
    entries: readonly TierBrowserEntry[],
    sort: TierBrowserSort
) {
    const byPosition = (a: TierBrowserEntry, b: TierBrowserEntry) =>
        a.position - b.position;
    const compare: Record<
        TierBrowserSort,
        (a: TierBrowserEntry, b: TierBrowserEntry) => number
    > = {
        position: () => 0,
        level: (a, b) =>
            Number(a.chart.difficulty === "Real") -
                Number(b.chart.difficulty === "Real") ||
            b.chart.level - a.chart.level,
        name: (a, b) =>
            (a.chart.music.reading ?? a.chart.music.title).localeCompare(
                b.chart.music.reading ?? b.chart.music.title,
                "ja"
            ),
        score: (a, b) => (a.record?.score ?? -1) - (b.record?.score ?? -1),
    };
    return [...entries].sort((a, b) => compare[sort](a, b) || byPosition(a, b));
}

export function nextTierBrowserVisibleCount(current: number, total: number) {
    return Math.min(total, current + TIER_BROWSER_BATCH_SIZE);
}

// 한 번 화면에 들어온 구간은 상세에 갔다 돌아오면 바로 그려 스크롤 자리가 그대로 맞습니다.
const seenBands = new Set<string>();

function TierBrowserBandSection({
    seenKey,
    summary,
    query,
    overview,
    band,
    eager,
    pending,
    showNames,
}: {
    seenKey: string;
    summary: TierBrowserBandSummary;
    query: TierBrowserQuery;
    overview: TierBrowserOverview;
    band: TierBrowserBand | undefined;
    eager: boolean;
    pending: boolean;
    showNames: boolean;
}) {
    const t = useTranslations();
    const ref = useRef<HTMLElement>(null);
    const progress = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(() => seenBands.has(seenKey));
    const [visibleCount, setVisibleCount] = useState(TIER_BROWSER_BATCH_SIZE);
    const [announcement, setAnnouncement] = useState("");
    // 받아 둔 구간도 화면 가까이 왔을 때 그립니다. 첫 화면(SSR)이 준 첫 구간만 바로 그립니다.
    const data = visible || eager ? band : undefined;
    useEffect(() => {
        if (!ref.current || visible) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    seenBands.add(seenKey);
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin: "240px 0px" }
        );
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [visible, seenKey]);
    const list = query.view === "list";
    const signedIn = overview.viewerId !== null;
    // 점수 순은 로그인했을 때만 씁니다. 주소에 남아 있어도 로그아웃이면 서열표 순으로 보여 줍니다.
    const sort = query.sort === "score" && !signedIn ? "position" : query.sort;
    const entries = useMemo(
        () => sortTierBrowserEntries(data?.entries ?? [], sort),
        [data, sort]
    );
    const total = entries.length;
    const shown = entries.slice(0, visibleCount);
    const nextAmount = Math.min(TIER_BROWSER_BATCH_SIZE, total - shown.length);
    const autoLimit = TIER_BROWSER_BATCH_SIZE * (TIER_BROWSER_AUTO_BATCHES + 1);
    const autoLoad = shown.length < Math.min(total, autoLimit);
    const appendNext = useCallback(() => {
        const next = nextTierBrowserVisibleCount(visibleCount, total);
        if (next === visibleCount) return;
        startTransition(() => {
            setVisibleCount(next);
            setAnnouncement(
                t("discovery.added", { count: next - visibleCount })
            );
        });
    }, [t, total, visibleCount]);
    useEffect(() => {
        const target = progress.current;
        if (!autoLoad || !target) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                observer.disconnect();
                appendNext();
            },
            { rootMargin: "240px 0px" }
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [appendNext, autoLoad]);
    return (
        <section
            ref={ref}
            className="nl-tier-band"
            aria-label={formatTierValue(summary.value)}
            aria-busy={pending || (visible && !data)}
        >
            <details open className="nl-tier-band__details">
                <summary
                    className="nl-tier-band__header"
                    style={{
                        backgroundColor: tierValueColor(summary.value),
                        borderLeftColor: tierValueColor(summary.value),
                        color: tierValueTextColor(summary.value),
                    }}
                >
                    <Play
                        className="nl-icon-small nl-disclosure__chevron"
                        aria-hidden
                    />
                    <h2 className="nl-section-title">
                        {formatTierValue(summary.value)}
                    </h2>
                    {signedIn ? (
                        <span className="nl-control">
                            {t("tiers.achieved", {
                                count: summary.achievedCount ?? "—",
                                total: summary.totalCount,
                            })}
                        </span>
                    ) : null}
                </summary>
                <div className="nl-tier-band__body">
                    <div className={list ? "nl-tier-list" : "nl-tier-grid"}>
                        {data
                            ? shown.map((entry) =>
                                  list ? (
                                      <TierBrowserRow
                                          key={entry.id}
                                          entry={entry}
                                          query={query}
                                          signedIn={signedIn}
                                          pending={pending}
                                      />
                                  ) : (
                                      <TierBrowserCard
                                          key={entry.id}
                                          entry={entry}
                                          query={query}
                                          signedIn={signedIn}
                                          pending={pending}
                                          showName={showNames}
                                      />
                                  )
                              )
                            : Array.from(
                                  {
                                      length: tierBrowserSkeletonCount(
                                          summary.totalCount,
                                          visible
                                      ),
                                  },
                                  (_, index) =>
                                      list ? (
                                          <TierBrowserRowSkeleton
                                              key={index}
                                              signedIn={signedIn}
                                          />
                                      ) : (
                                          <TierBrowserCardSkeleton
                                              key={index}
                                              signedIn={signedIn}
                                          />
                                      )
                              )}
                    </div>
                    {data && shown.length < total ? (
                        <div className="nl-discovery__progress" ref={progress}>
                            <ActionButton
                                variant="secondary"
                                className="nl-button--more"
                                onClick={appendNext}
                            >
                                {t("discovery.loadMore", { count: nextAmount })}
                            </ActionButton>
                            <p className="nl-metadata nl-muted">
                                {t("discovery.progress", {
                                    count: shown.length,
                                    total,
                                })}
                            </p>
                        </div>
                    ) : null}
                </div>
            </details>
            {announcement ? (
                <p className="sr-only" role="status">
                    {announcement}
                </p>
            ) : null}
            {visible && !data ? (
                <span className="sr-only" role="status">
                    {t("tiers.loading")}
                </span>
            ) : null}
        </section>
    );
}

function TierBrowserBands({
    query,
    overview,
    content,
    eagerBandId,
    pending,
    showNames,
}: {
    query: TierBrowserQuery;
    overview: TierBrowserOverview;
    content: ReadonlyMap<number, TierBrowserBand> | null;
    eagerBandId: number | null;
    pending: boolean;
    showNames: boolean;
}) {
    const t = useTranslations();
    const bands =
        overview.list?.bands.filter(
            (band) =>
                band.totalCount > 0 &&
                (!query.bands.length || query.bands.includes(band.value))
        ) ?? [];
    return (
        <div className="nl-tier-bands" aria-label={t("tiers.bands")}>
            {bands.map((summary) => {
                const key = `${overview.list!.id}:${query.mode}:${query.goal}:${query.difficulties.join(",")}:${query.levels.join(",")}:${summary.id}`;
                return (
                    <TierBrowserBandSection
                        key={key}
                        seenKey={key}
                        summary={summary}
                        query={query}
                        overview={overview}
                        band={content?.get(summary.id)}
                        eager={eagerBandId === summary.id}
                        pending={pending}
                        showNames={showNames}
                    />
                );
            })}
        </div>
    );
}

export default memo(TierBrowserBands);
