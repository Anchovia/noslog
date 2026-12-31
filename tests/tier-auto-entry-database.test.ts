import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// 새 채보의 상수가 정해지면 지금 쓰는 서열표의 같은 구간 맨 뒤에 한 번만 들어가는지 실제 Postgres에서 봅니다.
const mocks = vi.hoisted(() => ({ logServerError: vi.fn() }));
vi.mock("@/lib/db", async () => {
    const value = process.env.TEST_DATABASE_URL;
    if (!value) return { default: {} };
    const { createLocalTestClient } = await import("./helpers/local-database");
    return {
        default: createLocalTestClient(
            value,
            "Tier auto entry tests require a local database."
        ),
    };
});
vi.mock("@/lib/admin", () => ({ requireAdmin: async () => ({ id: 1 }) }));
vi.mock("@/lib/observability/server", () => ({
    logServerError: mocks.logServerError,
}));
vi.mock("next/cache", () => ({
    updateTag: vi.fn(),
    revalidateTag: vi.fn(),
    revalidatePath: vi.fn(),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/features/rankings/server/player-rating-service", () => ({
    rebuildStalePlayerRatings: vi.fn(),
}));

import { saveChartMetadata } from "@/features/music/server/music-admin-service";
import { updateMusic } from "@/features/music/server/update-music";
import { addChartsToCurrentTierLists } from "@/features/tiers/server/tier-auto-entry";
import db from "@/lib/db";
import { isCurrentTierScope } from "@/lib/tiers/tier-scope";

import { toFormData } from "./helpers/form-data";

type Difficulty = "Normal" | "Hard" | "Expert" | "Real";

describe.skipIf(!process.env.TEST_DATABASE_URL)("새 채보의 서열표 배치", () => {
    const prefix = `tier-auto-${Date.now()}`;
    let currentListIds: number[] = [];

    const catalog = (name: string, sheet: [Difficulty, number][]) => ({
        "@index": `${prefix}-${name}`,
        title: name,
        title_kana: name,
        artist: null,
        category: "C",
        category_short: "C",
        description: null,
        license: "",
        unlock_type: 0,
        sheet: sheet.map(([difficulty, level]) => ({ difficulty, level })),
    });
    const chartId = async (name: string, difficulty: Difficulty) =>
        (
            await db.musicChart.findUniqueOrThrow({
                where: {
                    musicIdx_difficulty: {
                        musicIdx: `${prefix}-${name}`,
                        difficulty,
                    },
                },
            })
        ).id;
    const placements = async (id: number) =>
        (
            await db.tierEntry.findMany({
                where: { chartId: id },
                orderBy: { tierListId: "asc" },
                select: {
                    tierListId: true,
                    position: true,
                    tierBand: { select: { value: true } },
                },
            })
        ).map((entry) => [
            entry.tierListId,
            entry.tierBand.value,
            entry.position,
        ]);
    const inEveryList = (value: number, position: number) =>
        currentListIds.map((id) => [id, value, position]);
    const saveConstant = async (name: string, value: string) =>
        saveChartMetadata(
            toFormData({
                chartId: String(await chartId(name, "Real")),
                musicIndex: `${prefix}-${name}`,
                levelConstant: value,
            })
        );

    beforeAll(async () => {
        currentListIds = (
            await db.tierList.findMany({ orderBy: { id: "asc" } })
        )
            .filter((list) => isCurrentTierScope(list.mode, list.goal))
            .map((list) => list.id);
    });

    afterAll(async () => {
        const chart = { music: { index: { startsWith: prefix } } };
        await db.tierPlacementHistory.deleteMany({ where: { chart } });
        await db.tierEntry.deleteMany({ where: { chart } });
        await db.music.deleteMany({ where: { index: { startsWith: prefix } } });
        await db.$disconnect();
    });

    it("새 채보를 지금 쓰는 서열표 네 개에만 넣고 Real은 비워 둔다", async () => {
        const before = new Date();

        await updateMusic([
            catalog("first", [
                ["Normal", 3],
                ["Real", 2],
            ]),
        ]);

        const normal = await chartId("first", "Normal");
        expect(currentListIds).toHaveLength(4);
        expect(await placements(normal)).toEqual(inEveryList(3, 1));
        expect(await placements(await chartId("first", "Real"))).toEqual([]);
        expect(
            await db.tierPlacementHistory.count({
                where: { chartId: normal, bandValue: 3 },
            })
        ).toBe(4);
        expect(
            await db.tierList.count({
                where: {
                    id: { in: currentListIds },
                    updatedAt: { gte: before },
                },
            })
        ).toBe(4);
    });

    it("같은 구간의 맨 뒤에 놓고, 이미 있던 채보는 옮기지 않는다", async () => {
        await updateMusic([catalog("second", [["Normal", 3]])]);
        await updateMusic([catalog("first", [["Normal", 4]])]);

        expect(await placements(await chartId("second", "Normal"))).toEqual(
            inEveryList(3, 2)
        );
        expect(await placements(await chartId("first", "Normal"))).toEqual(
            inEveryList(3, 1)
        );
    });

    it("먼저 넣던 요청이 끝나기 전에 들어와도 순번과 중복이 겹치지 않는다", async () => {
        await updateMusic([
            catalog("left", [["Real", 1]]),
            catalog("right", [["Real", 1]]),
        ]);
        const left = await chartId("left", "Real");
        const right = await chartId("right", "Real");
        const inserted = Promise.withResolvers<void>();
        const release = Promise.withResolvers<void>();
        const add = (id: number) =>
            db.$transaction((transaction) =>
                addChartsToCurrentTierLists(transaction, [
                    { id, levelConstant: 7 },
                ])
            );

        const first = db.$transaction(async (transaction) => {
            await addChartsToCurrentTierLists(transaction, [
                { id: left, levelConstant: 7 },
            ]);
            inserted.resolve();
            await release.promise;
        });
        await inserted.promise;
        const later = Promise.all([add(right), add(left)]);
        // 뒤의 두 요청이 커밋 전의 배치 앞까지 가도록 잠시 둡니다.
        await new Promise((resolve) => setTimeout(resolve, 200));
        release.resolve();

        await first;
        expect((await later)[1]).toEqual([]);
        expect(await placements(left)).toEqual(inEveryList(7, 1));
        expect(await placements(right)).toEqual(inEveryList(7, 2));
    });

    it("Real 상수를 처음 채울 때 넣고, 같은 저장이 겹치거나 다시 바꿔도 그대로 둔다", async () => {
        const real = await chartId("first", "Real");
        await saveConstant("first", "");
        expect(await placements(real)).toEqual([]);

        const saved = await Promise.all([
            saveConstant("first", "12.7"),
            saveConstant("first", "12.7"),
        ]);
        expect(saved.map((result) => result.success)).toEqual([true, true]);
        expect(await placements(real)).toEqual(inEveryList(12.7, 1));

        await saveConstant("first", "13.1");
        expect(await placements(real)).toEqual(inEveryList(12.7, 1));
    });

    it("맞는 구간이 없는 표는 기록을 남기고 나머지 저장은 끝낸다", async () => {
        const [missingListId, ...others] = currentListIds;
        const band = await db.tierBand.findFirstOrThrow({
            where: {
                tierListId: missingListId,
                value: { gt: 13.65, lt: 13.75 },
            },
        });
        await db.tierBand.delete({ where: { id: band.id } });
        await updateMusic([catalog("third", [["Real", 3]])]);
        try {
            expect((await saveConstant("third", "13.7")).success).toBe(true);
        } finally {
            await db.tierBand.create({ data: band });
        }

        const real = await db.musicChart.findUniqueOrThrow({
            where: { id: await chartId("third", "Real") },
        });
        expect(real.levelConstant).toBe(13.7);
        expect((await placements(real.id)).map(([list]) => list)).toEqual(
            others
        );
        expect(mocks.logServerError).toHaveBeenCalledWith(
            expect.any(Error),
            expect.objectContaining({
                event: "tiers.auto-entry.band-missing",
            })
        );
    });
});
