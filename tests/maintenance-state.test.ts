import { describe, expect, it, vi } from "vitest";

import {
    createMaintenanceStateCache,
    type MaintenanceRow,
    resolveMaintenanceState,
} from "@/lib/maintenance-state";

const NOW = new Date("2026-12-18T00:00:00Z");

function row(overrides: Partial<MaintenanceRow> = {}): MaintenanceRow {
    return {
        enabled: true,
        expectedEndAt: null,
        updatedAt: null,
        retryAfterSeconds: null,
        ...overrides,
    };
}

function setup(env: Record<string, string | undefined> = {}) {
    let time = 1_000_000;
    const onError = vi.fn();
    const cache = createMaintenanceStateCache({
        ttlMs: 5_000,
        timeoutMs: 2_000,
        now: () => time,
        env,
        onError,
    });
    return {
        cache,
        onError,
        advance(ms: number) {
            time += ms;
        },
    };
}

describe("점검 상태 캐시", () => {
    it("읽기 함수가 없으면 환경변수만 본다", async () => {
        const on = setup({ MAINTENANCE_MODE: "true" });
        await expect(on.cache.get(NOW)).resolves.toMatchObject({
            active: true,
        });
        const off = setup({});
        await expect(off.cache.get(NOW)).resolves.toMatchObject({
            active: false,
        });
    });

    it("TTL 안에서는 DB 를 다시 읽지 않고 지나면 한 번 더 읽는다", async () => {
        const { cache, advance } = setup();
        const load = vi.fn().mockResolvedValue(row());
        cache.setLoader(load);

        await cache.get(NOW);
        await cache.get(NOW);
        advance(4_999);
        await cache.get(NOW);
        expect(load).toHaveBeenCalledTimes(1);

        advance(1);
        await cache.get(NOW);
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("동시 요청은 한 번의 읽기를 나눠 쓴다", async () => {
        const { cache } = setup();
        const load = vi.fn().mockResolvedValue(row());
        cache.setLoader(load);

        const results = await Promise.all([
            cache.get(NOW),
            cache.get(NOW),
            cache.get(NOW),
        ]);
        expect(load).toHaveBeenCalledTimes(1);
        expect(results.every((state) => state.active)).toBe(true);
    });

    it("DB 만 켜져 있어도, 환경변수만 켜져 있어도 점검이다", async () => {
        const dbOnly = setup({});
        dbOnly.cache.setLoader(async () => row({ enabled: true }));
        await expect(dbOnly.cache.get(NOW)).resolves.toMatchObject({
            active: true,
        });

        const envOnly = setup({ MAINTENANCE_MODE: "TRUE" });
        envOnly.cache.setLoader(async () => row({ enabled: false }));
        await expect(envOnly.cache.get(NOW)).resolves.toMatchObject({
            active: true,
        });

        const neither = setup({ MAINTENANCE_MODE: "false" });
        neither.cache.setLoader(async () => row({ enabled: false }));
        await expect(neither.cache.get(NOW)).resolves.toMatchObject({
            active: false,
        });
    });

    it("행이 없으면 점검이 아니다", async () => {
        const { cache } = setup({});
        cache.setLoader(async () => null);
        await expect(cache.get(NOW)).resolves.toMatchObject({ active: false });
    });

    it("DB 에서 끈 값이 다음 읽기부터 반영된다", async () => {
        const { cache, advance } = setup({});
        const load = vi
            .fn()
            .mockResolvedValueOnce(row({ enabled: true }))
            .mockResolvedValueOnce(row({ enabled: false }));
        cache.setLoader(load);

        expect((await cache.get(NOW)).active).toBe(true);
        advance(5_000);
        expect((await cache.get(NOW)).active).toBe(false);
    });

    it("읽기에 실패하면 마지막으로 읽은 값을 유지하고 TTL 안에서는 다시 읽지 않는다", async () => {
        const { cache, advance, onError } = setup({});
        const load = vi
            .fn()
            .mockResolvedValueOnce(row({ enabled: true }))
            .mockRejectedValue(new Error("down"));
        cache.setLoader(load);

        expect((await cache.get(NOW)).active).toBe(true);
        advance(5_000);
        expect((await cache.get(NOW)).active).toBe(true);
        expect(onError).toHaveBeenCalledTimes(1);
        expect(load).toHaveBeenCalledTimes(2);

        await cache.get(NOW);
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("읽은 값이 아직 없을 때 실패하면 환경변수만 본다", async () => {
        const off = setup({});
        off.cache.setLoader(async () => {
            throw new Error("down");
        });
        await expect(off.cache.get(NOW)).resolves.toMatchObject({
            active: false,
        });
        expect(off.onError).toHaveBeenCalledTimes(1);

        const on = setup({ MAINTENANCE_MODE: "true" });
        on.cache.setLoader(async () => {
            throw new Error("down");
        });
        await expect(on.cache.get(NOW)).resolves.toMatchObject({
            active: true,
        });
    });

    it("응답이 없는 읽기는 시간 제한 뒤 실패로 친다", async () => {
        vi.useFakeTimers();
        try {
            const { cache, onError } = setup({ MAINTENANCE_MODE: "true" });
            cache.setLoader(() => new Promise<MaintenanceRow | null>(() => {}));
            const pending = cache.get(NOW);
            await vi.advanceTimersByTimeAsync(2_000);
            await expect(pending).resolves.toMatchObject({ active: true });
            expect(onError).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });

    it("peekActive 는 기다리지 않고 읽기를 시작하며 읽은 뒤에는 새 값을 쓴다", async () => {
        const { cache, advance } = setup({});
        let resolve!: (value: MaintenanceRow | null) => void;
        const load = vi.fn(
            () => new Promise<MaintenanceRow | null>((r) => (resolve = r))
        );
        cache.setLoader(load);

        expect(cache.peekActive()).toBe(false);
        expect(cache.peekActive()).toBe(false);
        expect(load).toHaveBeenCalledTimes(1);

        resolve(row());
        await cache.get(NOW);
        expect(cache.peekActive()).toBe(true);
        advance(5_000);
        cache.peekActive();
        expect(load).toHaveBeenCalledTimes(2);
    });
});

describe("점검 상태 시각", () => {
    it("DB 가 켜져 있으면 DB 시각을 쓰고 지난 끝 시각 · 미래 갱신 시각은 버린다", () => {
        expect(
            resolveMaintenanceState(
                row({
                    expectedEndAt: new Date("2026-12-18T01:00:00Z"),
                    updatedAt: new Date("2026-12-17T23:00:00Z"),
                    retryAfterSeconds: 120,
                }),
                {
                    MAINTENANCE_EXPECTED_END_AT: "2026-12-18T05:00:00Z",
                },
                NOW
            )
        ).toEqual({
            active: true,
            expectedEnd: "2026-12-18T01:00:00.000Z",
            updatedAt: "2026-12-17T23:00:00.000Z",
            retryAfter: "Fri, 18 Dec 2026 01:00:00 GMT",
        });

        expect(
            resolveMaintenanceState(
                row({
                    expectedEndAt: new Date("2026-12-17T23:00:00Z"),
                    updatedAt: new Date("2026-12-18T09:00:00Z"),
                }),
                {},
                NOW
            )
        ).toEqual({
            active: true,
            expectedEnd: null,
            updatedAt: null,
            retryAfter: null,
        });
    });

    it("끝 시각이 없으면 재시도 초를 Retry-After 로 쓴다", () => {
        expect(
            resolveMaintenanceState(row({ retryAfterSeconds: 120 }), {}, NOW)
                .retryAfter
        ).toBe("120");
    });

    it("DB 가 꺼져 있고 환경변수가 켜져 있으면 환경변수 시각을 쓴다", () => {
        expect(
            resolveMaintenanceState(
                row({
                    enabled: false,
                    expectedEndAt: new Date("2026-12-18T01:00:00Z"),
                }),
                {
                    MAINTENANCE_MODE: "true",
                    MAINTENANCE_RETRY_AFTER_SECONDS: "60",
                },
                NOW
            )
        ).toEqual({
            active: true,
            expectedEnd: null,
            updatedAt: null,
            retryAfter: "60",
        });
    });
});
