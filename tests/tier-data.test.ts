import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    tierBandFindFirst: vi.fn(),
}));

vi.mock("next/cache", () => ({
    unstable_cache: (callback: unknown) => callback,
}));

vi.mock("@/lib/db", () => ({
    default: {
        tierBand: { findFirst: mocks.tierBandFindFirst },
    },
}));

import { getCachedTierBand } from "@/features/tiers/server/public-tier-data";

describe("공개 서열표 데이터 최적화", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("구간 조회는 거르기 조건 없이 구간 전체를 읽는다", async () => {
        mocks.tierBandFindFirst.mockResolvedValue({
            id: 11,
            value: 12.5,
            position: 1,
            entries: [],
        });

        await getCachedTierBand("basic-s", 11);

        expect(
            mocks.tierBandFindFirst.mock.calls[0][0].select.entries.where
        ).toBeUndefined();
    });
});
