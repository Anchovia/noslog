import "server-only";

import { unstable_cache } from "next/cache";

import { PUBLIC_DATA_REVALIDATE_SECONDS } from "@/lib/cache-policy";
import { CACHE_TAGS } from "@/lib/cache-tags";
import db from "@/lib/db";
import {
    isTierGoal,
    isTierMode,
    isTierModeGoal,
    TIER_GOALS,
    TIER_MODES,
} from "@/lib/tiers/tier-scope";

// 서열 값과 서열 이력은 모두에게 같고 곡 상세와 커뮤니티가 함께 씁니다. 서열표 저장 때 비워지는 tierLists 태그로 캐시합니다.
export const getCachedChartTierLists = unstable_cache(
    (chartId: number) =>
        db.tierList.findMany({
            where: {
                mode: { in: [...TIER_MODES] },
                goal: { in: [...TIER_GOALS] },
                status: "published",
            },
            orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            select: {
                mode: true,
                goal: true,
                entries: {
                    where: { chartId },
                    select: { tierBand: { select: { value: true } } },
                },
            },
        }),
    ["music-detail-tier-values-v1"],
    { tags: [CACHE_TAGS.tierLists], revalidate: PUBLIC_DATA_REVALIDATE_SECONDS }
);

// 공개 서열표의 배치 변경 이력입니다(이전 값, 새 값).
export const getCachedTierHistory = unstable_cache(
    (chartId: number) => loadTierHistory(chartId),
    ["music-detail-tier-history-v1"],
    { tags: [CACHE_TAGS.tierLists], revalidate: PUBLIC_DATA_REVALIDATE_SECONDS }
);

async function loadTierHistory(chartId: number) {
    const history = await db.tierPlacementHistory.findMany({
        where: { chartId, tierList: { status: "published" } },
        orderBy: [{ effectiveAt: "asc" }, { id: "asc" }],
        select: {
            id: true,
            bandValue: true,
            effectiveAt: true,
            tierList: { select: { mode: true, goal: true } },
        },
    });
    const previous = new Map<string, number | null>();
    return history
        .flatMap((event) => {
            const { mode, goal } = event.tierList;
            if (
                !isTierMode(mode) ||
                !goal ||
                !isTierGoal(goal) ||
                !isTierModeGoal(mode, goal)
            )
                return [];
            const key = `${mode}:${goal}`;
            const previousValue = previous.get(key) ?? null;
            previous.set(key, event.bandValue);
            return [
                {
                    id: event.id,
                    mode,
                    goal,
                    previousValue,
                    value: event.bandValue,
                    effectiveAt: event.effectiveAt.toISOString(),
                },
            ];
        })
        .reverse();
}
