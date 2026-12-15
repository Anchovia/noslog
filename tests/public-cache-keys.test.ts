import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    cached: [] as { key: string; args: unknown[] }[],
    musicFindMany: vi.fn(),
    musicFindUnique: vi.fn(),
    chartFindUnique: vi.fn(),
    arcadeFindMany: vi.fn(),
    arcadeFindFirst: vi.fn(),
    playCount: vi.fn(),
    queryRaw: vi.fn(),
}));

// 캐시 함수가 어떤 키와 인자로 불렸는지 남깁니다.
vi.mock("next/cache", () => ({
    unstable_cache:
        (run: (...args: unknown[]) => unknown, keys: string[]) =>
        (...args: unknown[]) => {
            mocks.cached.push({ key: keys[0], args });
            return run(...args);
        },
}));
vi.mock("@/lib/db", () => {
    const client = {
        music: {
            findMany: mocks.musicFindMany,
            findUnique: mocks.musicFindUnique,
        },
        musicChart: { findUnique: mocks.chartFindUnique },
        arcade: {
            findMany: mocks.arcadeFindMany,
            findFirst: mocks.arcadeFindFirst,
        },
        playData: { count: mocks.playCount },
        $queryRaw: mocks.queryRaw,
    };
    return {
        default: {
            ...client,
            $transaction: (run: (tx: typeof client) => unknown) => run(client),
        },
    };
});

import { getPublicArcade } from "@/features/arcades/server/public-arcade-service";
import { parseDiscoverySearchParams } from "@/features/music/schemas/discovery-schema";
import { getChartRanking } from "@/features/music/server/chart-ranking";
import { getDiscoveryPage } from "@/features/music/server/discovery-service";
import { getCachedMusicDetail } from "@/features/music/server/music-detail-data";

const keys = () => mocks.cached.map((call) => call.key);

describe("요청 값이 공용 캐시 키로 그대로 들어가지 않는다", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.cached.length = 0;
        mocks.queryRaw.mockResolvedValue([]);
    });

    it("순위표의 없는 쪽 번호는 캐시 앞에서 첫 쪽으로 맞춘다", async () => {
        mocks.playCount.mockResolvedValue(26);
        for (const page of [999, 0, 1.5, Number.NaN])
            await getChartRanking(5, page);
        await getChartRanking(5, 2);
        expect(
            mocks.cached
                .filter((call) => call.key === "music-detail-ranking-v5")
                .map((call) => call.args)
        ).toEqual([
            [5, 1, 0, "basic"],
            [5, 1, 0, "basic"],
            [5, 1, 0, "basic"],
            [5, 1, 0, "basic"],
            [5, 2, 0, "basic"],
        ]);
    });

    it("없는 곡 index는 상세 캐시와 DB로 넘기지 않는다", async () => {
        mocks.musicFindMany.mockResolvedValue([{ index: "music-1" }]);
        await expect(
            getCachedMusicDetail("no-such-music", "Expert")
        ).resolves.toEqual({ music: null, chart: null });
        expect(keys()).toEqual(["music-indexes-v1"]);
        expect(mocks.musicFindUnique).not.toHaveBeenCalled();

        mocks.musicFindUnique.mockResolvedValue(null);
        mocks.chartFindUnique.mockResolvedValue(null);
        await getCachedMusicDetail("music-1", "Expert");
        expect(mocks.cached.at(-1)).toEqual({
            key: "music-detail-v2",
            args: ["music-1", "Expert"],
        });
    });

    it("오락실 주소는 캐시한 목록에서 찾고 주소마다 캐시 항목을 만들지 않는다", async () => {
        mocks.arcadeFindMany.mockResolvedValue([]);
        await expect(getPublicArcade("no-such-arcade")).resolves.toBeNull();
        await expect(getPublicArcade("12345")).resolves.toBeNull();
        expect(new Set(keys())).toEqual(new Set(["public-arcades-v1"]));
        expect(mocks.arcadeFindFirst).not.toHaveBeenCalled();
    });

    it("손님 탐색은 검색어가 있으면 캐시하지 않는다", async () => {
        mocks.queryRaw.mockResolvedValue([
            { total: 0, chartTotal: 0, items: [] },
        ]);
        await getDiscoveryPage(parseDiscoverySearchParams({ q: "abc" }), 0);
        expect(keys()).toEqual([]);
        await getDiscoveryPage(parseDiscoverySearchParams({}), 0);
        expect(keys()).toEqual(["public-discovery-page-v1"]);
    });
});
