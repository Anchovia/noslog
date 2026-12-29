import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    musicFindMany: vi.fn(),
    musicCreateMany: vi.fn(),
    musicUpdate: vi.fn(),
    chartUpsert: vi.fn(),
    transaction: vi.fn(),
    getLocalJacketUrl: vi.fn(),
    addToTierLists: vi.fn(),
    refreshTierLists: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
    default: {
        music: {
            findMany: mocks.musicFindMany,
            createMany: mocks.musicCreateMany,
            update: mocks.musicUpdate,
        },
        musicChart: { upsert: mocks.chartUpsert },
        $transaction: mocks.transaction,
    },
}));
vi.mock("@/features/tiers/server/tier-auto-entry", () => ({
    addChartsToCurrentTierLists: mocks.addToTierLists,
    refreshTierListsAfterAutoEntry: mocks.refreshTierLists,
}));
vi.mock("@/lib/music/jackets", () => ({
    getLocalJacketUrl: mocks.getLocalJacketUrl,
    isManualJacketUrl: (url: string | null | undefined) =>
        Boolean(url?.includes("/jackets/manual/")),
}));

import { updateMusic } from "@/features/music/server/update-music";

const storedMusic = {
    index: "sasoribi",
    title: "ピアノ協奏曲第1番“蠍火”",
    titleKana: "ピアノキョウソウキョク",
    artist: "Virkato Wakhmaninov",
    category: "BEMANI楽曲",
    categoryShort: "BM",
    description: null,
    license: "",
    unlockType: 0,
    background: null,
};

const catalogMusic = {
    "@index": "sasoribi",
    title: "ピアノ協奏曲第1番“蠍火”",
    title_kana: "ピアノキョウソウキョク",
    artist: "Virkato Wakhmaninov",
    category: "BEMANI楽曲",
    category_short: "BM",
    description: null,
    license: "",
    unlock_type: 0,
    sheet: [{ difficulty: "Real" as const, level: 3 }],
};

describe("BEMANI 악곡 카탈로그 반영", () => {
    beforeEach(() => {
        mocks.musicFindMany.mockResolvedValue([storedMusic]);
        mocks.chartUpsert.mockResolvedValue({ id: 1, createdAt: new Date(0) });
        mocks.transaction.mockImplementation((run) =>
            run({ musicChart: { upsert: mocks.chartUpsert } })
        );
        mocks.addToTierLists.mockResolvedValue([]);
        mocks.getLocalJacketUrl.mockReturnValue(null);
    });

    it("관리자가 직접 올린 자켓은 로컬 파일이 있어도 덮어쓰지 않는다", async () => {
        const manual =
            "https://store.public.blob.vercel-storage.com/jackets/manual/sasoribi/jacket-abc.png";
        mocks.getLocalJacketUrl.mockReturnValue("/bg/sasoribi.png");
        mocks.musicFindMany.mockResolvedValue([
            { ...storedMusic, background: manual },
        ]);

        await updateMusic([catalogMusic]);

        expect(mocks.musicUpdate).not.toHaveBeenCalled();
    });

    it("새 Real 3 채보에 13.0 초기 정규화 상수를 적용한다", async () => {
        await updateMusic([catalogMusic]);

        expect(mocks.chartUpsert).toHaveBeenCalledWith({
            where: {
                musicIdx_difficulty: {
                    musicIdx: "sasoribi",
                    difficulty: "Real",
                },
            },
            create: {
                musicIdx: "sasoribi",
                difficulty: "Real",
                level: 3,
                levelConstant: null,
                createdAt: expect.any(Date),
            },
            update: { level: 3 },
        });
    });

    it("이번에 만든 채보만 서열표 배치로 넘긴다", async () => {
        const stored = { id: 1, createdAt: new Date(0), levelConstant: 3 };
        mocks.chartUpsert
            .mockResolvedValueOnce(stored)
            .mockImplementationOnce(async ({ create }) => ({
                id: 2,
                createdAt: create.createdAt,
                levelConstant: create.levelConstant,
            }));
        mocks.addToTierLists.mockResolvedValue([6]);

        await updateMusic([
            {
                ...catalogMusic,
                sheet: [
                    { difficulty: "Normal", level: 3 },
                    { difficulty: "Hard", level: 7 },
                ],
            },
        ]);

        expect(mocks.addToTierLists).toHaveBeenCalledWith(expect.anything(), [
            expect.objectContaining({ id: 2, levelConstant: 7 }),
        ]);
        expect(mocks.refreshTierLists).toHaveBeenCalledExactlyOnceWith([6]);
    });
});
