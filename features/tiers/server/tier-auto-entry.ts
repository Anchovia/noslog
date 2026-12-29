import "server-only";

import type { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";

import { revalidateTierListPaths } from "@/features/tiers/server/tier-admin-shared";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { logServerError } from "@/lib/observability/server";
import { isCurrentTierScope } from "@/lib/tiers/tier-scope";

interface ConstantChart {
    id: number;
    levelConstant: number | null;
}

// 상수는 소수 첫째 자리 구간에 놓습니다.
const bandKey = (value: number) => Math.round(value * 10);

/**
 * 상수가 정해진 채보를 지금 쓰는 서열표의 같은 구간 맨 뒤에 넣고, 넣은 서열표 id를 돌려줍니다.
 * 이미 표에 있는 채보와 상수가 없는 채보는 그대로 둡니다. 채보를 저장하는 트랜잭션 안에서 부릅니다.
 */
export async function addChartsToCurrentTierLists(
    transaction: Prisma.TransactionClient,
    charts: ConstantChart[]
) {
    const targets = charts.flatMap(({ id, levelConstant }) =>
        levelConstant === null ? [] : [{ id, levelConstant }]
    );
    if (targets.length === 0) return [];

    const lists = (
        await transaction.tierList.findMany({
            select: {
                id: true,
                mode: true,
                goal: true,
                bands: { select: { id: true, value: true } },
            },
        })
    ).filter((list) => isCurrentTierScope(list.mode, list.goal));
    const keys = new Set(targets.map((chart) => bandKey(chart.levelConstant)));
    const bandIds = lists.flatMap((list) =>
        list.bands
            .filter((band) => keys.has(bandKey(band.value)))
            .map((band) => band.id)
    );

    // 구간 행을 잠그면 같은 구간에 넣는 다른 요청이 끝날 때까지 기다리므로 순번과 중복이 겹치지 않습니다.
    if (bandIds.length > 0)
        await transaction.$queryRaw`SELECT "id" FROM tier_bands WHERE "id" = ANY(${bandIds}) ORDER BY "id" FOR UPDATE`;

    const [existing, lastPositions] = await Promise.all([
        transaction.tierEntry.findMany({
            where: { chartId: { in: targets.map((chart) => chart.id) } },
            select: { tierListId: true, chartId: true },
        }),
        transaction.tierEntry.groupBy({
            by: ["tierBandId"],
            where: { tierBandId: { in: bandIds } },
            _max: { position: true },
        }),
    ]);
    const placed = new Set(
        existing.map((entry) => `${entry.tierListId}:${entry.chartId}`)
    );
    const positions = new Map(
        lastPositions.map((row) => [row.tierBandId, row._max.position ?? 0])
    );
    const entries: Prisma.TierEntryCreateManyInput[] = [];
    const history: Prisma.TierPlacementHistoryCreateManyInput[] = [];

    for (const list of lists) {
        for (const chart of targets) {
            if (placed.has(`${list.id}:${chart.id}`)) continue;
            const band = list.bands.find(
                (item) => bandKey(item.value) === bandKey(chart.levelConstant)
            );
            if (!band) {
                logServerError(
                    new Error(
                        `No tier band: list ${list.id}, chart ${chart.id}, constant ${chart.levelConstant}`
                    ),
                    {
                        event: "tiers.auto-entry.band-missing",
                        routePath: "/admin/tiers",
                        routeType: "action",
                    }
                );
                continue;
            }
            const position = (positions.get(band.id) ?? 0) + 1;
            positions.set(band.id, position);
            entries.push({
                tierListId: list.id,
                tierBandId: band.id,
                chartId: chart.id,
                position,
            });
            history.push({
                tierListId: list.id,
                chartId: chart.id,
                bandValue: band.value,
            });
        }
    }
    if (entries.length === 0) return [];

    const changed = [...new Set(entries.map((entry) => entry.tierListId))];
    await transaction.tierEntry.createMany({ data: entries });
    await transaction.tierPlacementHistory.createMany({ data: history });
    await transaction.tierList.updateMany({
        where: { id: { in: changed } },
        data: { updatedAt: new Date() },
    });
    return changed;
}

// 동기화 수신은 라우트라 updateTag를 쓸 수 없어 revalidateTag를 씁니다. 서버 액션에서는 바로 만료됩니다.
// 동기화에서는 뒤의 revalidateSyncCaches가 같은 태그를 `max`로 다시 비워, 첫 방문은 옛 값을 보고 다음 방문부터 새 값을 봅니다.
export function refreshTierListsAfterAutoEntry(tierListIds: number[]) {
    if (tierListIds.length === 0) return;
    revalidateTag(CACHE_TAGS.tierLists, { expire: 0 });
    revalidateTierListPaths(tierListIds);
}
