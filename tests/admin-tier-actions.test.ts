import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    after: vi.fn(),
    rebuildStalePlayerRatings: vi.fn(),
    requireAdmin: vi.fn(),
    listFindFirst: vi.fn(),
    listFindUnique: vi.fn(),
    listCreate: vi.fn(),
    listUpdate: vi.fn(),
    listDelete: vi.fn(),
    chartFindMany: vi.fn(),
    chartFindUnique: vi.fn(),
    bandFindFirst: vi.fn(),
    bandFindUnique: vi.fn(),
    bandFindMany: vi.fn(),
    bandCount: vi.fn(),
    bandCreate: vi.fn(),
    bandUpdate: vi.fn(),
    entryCount: vi.fn(),
    entryFindFirst: vi.fn(),
    entryFindUnique: vi.fn(),
    entryFindMany: vi.fn(),
    entryCreate: vi.fn(),
    historyCreate: vi.fn(),
    historyCreateMany: vi.fn(),
    transaction: vi.fn(),
    executeRaw: vi.fn(),
    txEntryUpdate: vi.fn(),
    txHistoryCreate: vi.fn(),
    updateTag: vi.fn(),
    revalidateTag: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn(),
}));

const transactionClient = {
    tierEntry: {
        update: mocks.txEntryUpdate,
    },
    tierPlacementHistory: {
        create: mocks.txHistoryCreate,
    },
};

vi.mock("@/lib/admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@/features/rankings/server/player-rating-service", () => ({
    rebuildStalePlayerRatings: mocks.rebuildStalePlayerRatings,
}));
vi.mock("@/lib/db", () => ({
    default: {
        $transaction: mocks.transaction,
        $executeRaw: mocks.executeRaw,
        tierList: {
            findFirst: mocks.listFindFirst,
            findUnique: mocks.listFindUnique,
            create: mocks.listCreate,
            update: mocks.listUpdate,
            delete: mocks.listDelete,
        },
        musicChart: {
            findMany: mocks.chartFindMany,
            findUnique: mocks.chartFindUnique,
        },
        tierBand: {
            findFirst: mocks.bandFindFirst,
            findUnique: mocks.bandFindUnique,
            findMany: mocks.bandFindMany,
            count: mocks.bandCount,
            create: mocks.bandCreate,
            update: mocks.bandUpdate,
        },
        tierEntry: {
            count: mocks.entryCount,
            findFirst: mocks.entryFindFirst,
            findUnique: mocks.entryFindUnique,
            findMany: mocks.entryFindMany,
            create: mocks.entryCreate,
            update: mocks.txEntryUpdate,
        },
        tierPlacementHistory: {
            create: mocks.historyCreate,
            createMany: mocks.historyCreateMany,
        },
    },
}));
vi.mock("next/cache", () => ({
    updateTag: mocks.updateTag,
    revalidateTag: mocks.revalidateTag,
    revalidatePath: mocks.revalidatePath,
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import {
    addTierBand,
    addTierEntry,
    applyTierBoardLayout,
    createTierList,
    moveTierEntryToBand,
    searchTierCharts,
    updateTierList,
} from "@/app/admin/tiers/actions";
import { refreshTierListsAfterAutoEntry } from "@/features/tiers/server/tier-auto-entry";
import { toFormData } from "./helpers/form-data";

// 순번 다시 매기기는 문장 두 개(음수로 비키기, 한 번에 제자리로)이므로 보낸 SQL과 값을 꺼내 봅니다.
const rawStatements = () =>
    mocks.executeRaw.mock.calls.map(([strings, ...values]) =>
        Prisma.sql(strings as TemplateStringsArray, ...values)
    );
const parked = () =>
    rawStatements()
        .filter((statement) => statement.sql.includes('= -"id"'))
        .flatMap((statement) => statement.values);
const placed = () =>
    rawStatements()
        .filter((statement) => statement.sql.includes("FROM (VALUES"))
        .flatMap((statement) => {
            const rows: { id: number; position: number; band: unknown }[] = [];
            for (let i = 0; i < statement.values.length; i += 3)
                rows.push({
                    id: statement.values[i] as number,
                    position: statement.values[i + 1] as number,
                    band: statement.values[i + 2],
                });
            return rows;
        });

describe("관리자 서열표 액션", () => {
    beforeEach(() => {
        mocks.requireAdmin.mockResolvedValue({ id: 1, role: "admin" });
        mocks.listFindFirst.mockResolvedValue(null);
        // 기본은 지금 쓰는 서열표(Basic S)입니다.
        mocks.listFindUnique.mockResolvedValue({ mode: "basic", goal: "s" });
        mocks.listCreate.mockResolvedValue({ id: 5 });
        mocks.listUpdate.mockResolvedValue({ id: 5 });
        mocks.listDelete.mockResolvedValue({ id: 5 });
        mocks.chartFindMany.mockResolvedValue([]);
        mocks.chartFindUnique.mockResolvedValue({ id: 20 });
        mocks.bandFindFirst.mockResolvedValue({ value: 12 });
        mocks.bandFindUnique.mockResolvedValue({
            id: 11,
            tierListId: 5,
            value: 12.4,
        });
        mocks.bandFindMany.mockResolvedValue([]);
        mocks.bandCount.mockResolvedValue(0);
        mocks.bandCreate.mockResolvedValue({ id: 10 });
        mocks.bandUpdate.mockResolvedValue({ id: 10 });
        mocks.entryCount.mockResolvedValue(0);
        mocks.entryFindFirst.mockResolvedValue({ position: 2 });
        mocks.entryFindUnique.mockResolvedValue({
            id: 1,
            tierListId: 5,
            tierBandId: 10,
            chartId: 20,
        });
        mocks.entryCreate.mockResolvedValue({ id: 1 });
        mocks.historyCreate.mockResolvedValue({ id: 1 });
        mocks.txEntryUpdate.mockResolvedValue({ id: 1 });
        mocks.txHistoryCreate.mockResolvedValue({ id: 1 });
        mocks.transaction.mockImplementation((input) => {
            if (typeof input === "function") {
                return input(transactionClient);
            }
            return Promise.all(input);
        });
    });

    it("관리자가 아니면 채보 검색도 실행하지 않는다", async () => {
        mocks.requireAdmin.mockRejectedValue(new Error("forbidden"));

        await expect(searchTierCharts("Altale", 1)).rejects.toThrow(
            "forbidden"
        );
        expect(mocks.chartFindMany).not.toHaveBeenCalled();
    });

    it("제목·아티스트·식별자를 대소문자 없이 검색한다", async () => {
        mocks.chartFindMany.mockResolvedValue([
            {
                id: 20,
                difficulty: "Expert",
                level: 11,
                music: {
                    index: "altale-index",
                    title: "Altale",
                    artist: "削除",
                    background: null,
                },
            },
        ]);

        await expect(searchTierCharts("  ALT  ", 5)).resolves.toEqual([
            expect.objectContaining({
                id: 20,
                title: "Altale",
                jacket: null,
            }),
        ]);
        expect(mocks.chartFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    tierEntries: { none: { tierListId: 5 } },
                    music: {
                        OR: [
                            {
                                title: {
                                    contains: "ALT",
                                    mode: "insensitive",
                                },
                            },
                            {
                                artist: {
                                    contains: "ALT",
                                    mode: "insensitive",
                                },
                            },
                            {
                                index: {
                                    contains: "ALT",
                                    mode: "insensitive",
                                },
                            },
                        ],
                    },
                }),
            })
        );
    });

    it("서열표 입력 오류를 필드 오류로 반환한다", async () => {
        const formData = new FormData();
        formData.set("slug", "---");
        formData.set("title", " ");
        formData.set("mode", "basic");
        formData.set("goal", "s");
        formData.set("description", "");
        formData.set("status", "draft");

        await expect(createTierList(formData)).resolves.toMatchObject({
            success: false,
            fieldErrors: {
                slug: ["식별자에는 영문 소문자나 숫자가 필요합니다."],
                title: ["서열표 이름을 입력해주세요."],
            },
        });
        expect(mocks.listCreate).not.toHaveBeenCalled();
    });

    it("중복 식별자를 저장하지 않고 명시적인 오류를 반환한다", async () => {
        mocks.listFindFirst.mockResolvedValue({ slug: "basic-s" });
        const formData = new FormData();
        formData.set("slug", "basic-s");
        formData.set("title", "Basic S");
        formData.set("mode", "basic");
        formData.set("goal", "s");
        formData.set("description", "");
        formData.set("status", "draft");

        await expect(createTierList(formData)).resolves.toEqual({
            success: false,
            message: "이미 사용 중인 식별자입니다.",
            fieldErrors: {
                slug: ["이미 사용 중인 식별자입니다."],
            },
        });
        expect(mocks.listCreate).not.toHaveBeenCalled();
    });

    it("검증한 서열표를 생성하고 새 식별자를 반환한다", async () => {
        const formData = new FormData();
        formData.set("slug", " Basic-S ");
        formData.set("title", " Basic S ");
        formData.set("mode", "basic");
        formData.set("goal", "s");
        formData.set("description", " ");
        formData.set("status", "draft");

        await expect(createTierList(formData)).resolves.toEqual({
            success: true,
            message: "서열표를 생성했습니다.",
            id: 5,
        });
        expect(mocks.listCreate).toHaveBeenCalledWith({
            data: {
                slug: "basic-s",
                title: "Basic S",
                mode: "basic",
                goal: "s",
                description: null,
                status: "draft",
                updatedAt: expect.any(Date),
            },
        });
    });

    // 공개 `N월 N일 업데이트`는 배치이며 구간이 바뀐 날이라 정보만 저장할 때는 날짜를 넣지 않습니다.
    it("서열표 정보만 저장하면 업데이트 날짜를 바꾸지 않는다", async () => {
        mocks.listFindUnique.mockResolvedValue({ mode: "basic", goal: "s" });
        const formData = new FormData();
        formData.set("id", "5");
        formData.set("slug", "basic-s");
        formData.set("title", "Basic S");
        formData.set("mode", "basic");
        formData.set("goal", "s");
        formData.set("description", "");
        formData.set("status", "published");

        await expect(updateTierList(formData)).resolves.toMatchObject({
            success: true,
        });
        expect(mocks.listUpdate).toHaveBeenCalledWith({
            where: { id: 5 },
            data: expect.not.objectContaining({ updatedAt: expect.anything() }),
        });
    });

    it("보관 서열표(옛 Recital FC)는 구간 · 채보를 고치지 않는다", async () => {
        mocks.listFindUnique.mockResolvedValue({ mode: "recital", goal: "fc" });
        const formData = toFormData({ tierListId: "5", value: "12.3" });

        await expect(addTierBand(formData)).resolves.toEqual({
            success: false,
            message: "보관된 서열표는 고칠 수 없습니다.",
        });
        expect(mocks.bandFindMany).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("같은 서열 상수 구간을 중복 추가하지 않는다", async () => {
        mocks.bandFindMany.mockResolvedValue([{ id: 10, value: 12.3 }]);
        const formData = toFormData({ tierListId: "5", value: "12.3" });

        await expect(addTierBand(formData)).resolves.toEqual({
            success: false,
            message: "같은 서열 상수 구간이 이미 있습니다.",
        });

        expect(mocks.bandCreate).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("서열 상수 구간을 콜백형 트랜잭션 없이 일괄 추가한다", async () => {
        mocks.bandFindMany.mockResolvedValue([
            { id: 10, value: 12.0 },
            { id: 11, value: 11.3 },
        ]);
        const formData = toFormData({ tierListId: "5", value: "11.4" });

        await expect(addTierBand(formData)).resolves.toEqual({
            success: true,
            message: "서열 상수 구간을 추가했습니다.",
        });

        expect(mocks.bandCreate).toHaveBeenCalledWith({
            data: { tierListId: 5, value: 11.4, position: 2 },
        });
        expect(parked()).toEqual([10, 11]);
        expect(placed()).toEqual([
            { id: 10, position: 1, band: null },
            { id: 11, position: 3, band: null },
        ]);
        expect(rawStatements()).toHaveLength(2);
        expect(Array.isArray(mocks.transaction.mock.calls[0]?.[0])).toBe(true);
    });

    it("이미 서열표에 포함된 채보는 다른 구간에도 추가하지 않는다", async () => {
        mocks.entryCount.mockResolvedValue(1);
        await addTierEntry(
            toFormData({ tierListId: "5", tierBandId: "10", chartId: "20" })
        );

        expect(mocks.entryCreate).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("채보 추가와 배치 이력을 원자적으로 저장한다", async () => {
        await addTierEntry(
            toFormData({ tierListId: "5", tierBandId: "10", chartId: "20" })
        );

        expect(mocks.entryCreate).toHaveBeenCalledWith({
            data: {
                tierListId: 5,
                tierBandId: 10,
                chartId: 20,
                position: 3,
            },
        });
        expect(mocks.historyCreate).toHaveBeenCalledWith({
            data: { tierListId: 5, chartId: 20, bandValue: 12 },
        });
        // 채보를 추가하면 이력에 목록 갱신일(배치가 바뀐 날)을 같은 트랜잭션으로 묶습니다.
        expect(mocks.transaction).toHaveBeenCalledWith([
            expect.any(Promise),
            expect.any(Promise),
            expect.any(Promise),
        ]);
        expect(mocks.listUpdate).toHaveBeenCalledWith({
            where: { id: 5 },
            data: { updatedAt: expect.any(Date) },
        });
        expect(mocks.updateTag).toHaveBeenCalledWith("tier-lists");
        // 랭킹 레이팅 캐시는 tier-lists 태그로 함께 비워집니다.
        expect(mocks.updateTag).not.toHaveBeenCalledWith("user-rankings");
        // 저장해 둔 레이팅은 응답 뒤에 기준이 바뀐 모드만 다시 셉니다.
        expect(mocks.after).toHaveBeenCalledOnce();
        mocks.rebuildStalePlayerRatings.mockResolvedValue(undefined);
        await mocks.after.mock.calls[0][0]();
        expect(mocks.rebuildStalePlayerRatings).toHaveBeenCalledOnce();
    });

    it("변경한 전체 배치를 한 번에 저장하고 구간 이동 이력을 남긴다", async () => {
        mocks.bandFindMany.mockResolvedValue([
            { id: 10, value: 12.3 },
            { id: 11, value: 12.4 },
        ]);
        mocks.entryFindMany.mockResolvedValue([
            { id: 1, chartId: 20, tierBandId: 10, position: 1 },
            { id: 2, chartId: 21, tierBandId: 10, position: 2 },
            { id: 3, chartId: 22, tierBandId: 11, position: 1 },
        ]);

        await applyTierBoardLayout(5, [
            { id: 2, tierBandId: 10, position: 1 },
            { id: 3, tierBandId: 11, position: 1 },
            { id: 1, tierBandId: 11, position: 2 },
        ]);

        expect(parked()).toEqual([2, 1]);
        expect(placed()).toEqual([
            { id: 2, position: 1, band: 10 },
            { id: 1, position: 2, band: 11 },
        ]);
        // 옮긴 채보의 이력은 한 문장으로 넣습니다.
        expect(mocks.historyCreateMany).toHaveBeenCalledTimes(1);
        expect(mocks.historyCreateMany).toHaveBeenCalledWith({
            data: [{ tierListId: 5, chartId: 20, bandValue: 12.4 }],
        });
    });

    it("통합 서열표 채보를 새 상수 구간으로 옮기고 이력을 남긴다", async () => {
        mocks.entryFindMany.mockResolvedValue([{ id: 2 }, { id: 3 }]);
        mocks.entryFindFirst.mockResolvedValue({ position: 4 });
        const formData = toFormData({ entryId: "1", tierBandId: "11" });

        await moveTierEntryToBand(formData);

        expect(parked()).toEqual([2, 3, 1]);
        expect(placed()).toEqual([
            { id: 2, position: 1, band: null },
            { id: 3, position: 2, band: null },
            { id: 1, position: 5, band: 11 },
        ]);
        expect(mocks.historyCreate).toHaveBeenCalledWith({
            data: { tierListId: 5, chartId: 20, bandValue: 12.4 },
        });
        expect(mocks.updateTag).toHaveBeenCalledWith("tier-lists");
    });
});

describe("새 채보 자동 배치 뒤의 캐시", () => {
    it("넣은 서열표가 있을 때만 태그와 경로를 비운다", () => {
        refreshTierListsAfterAutoEntry([]);
        expect(mocks.revalidateTag).not.toHaveBeenCalled();
        expect(mocks.revalidatePath).not.toHaveBeenCalled();

        refreshTierListsAfterAutoEntry([1, 6]);

        expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith(
            "tier-lists",
            { expire: 0 }
        );
        expect(mocks.revalidatePath.mock.calls.map(([path]) => path)).toEqual([
            "/admin",
            "/admin/tiers",
            "/tiers",
            "/admin/tiers/1",
            "/admin/tiers/6",
        ]);
        expect(mocks.after).toHaveBeenCalledTimes(1);
    });
});
