import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ unstableCache: vi.fn(() => vi.fn()) }));

vi.mock("next/cache", () => ({ unstable_cache: mocks.unstableCache }));
vi.mock("@/lib/db", () => ({ default: {} }));

describe("패턴 실력 비교 집단 캐시", () => {
    it("채보 태그에 더해 비교 집단 태그를 단다", async () => {
        await import("@/features/profile/server/profile-pattern-service");

        expect(mocks.unstableCache).toHaveBeenCalledWith(
            expect.any(Function),
            ["profile-pattern-population-v2"],
            expect.objectContaining({
                tags: ["pattern-metrics", "pattern-population"],
            })
        );
    });
});
