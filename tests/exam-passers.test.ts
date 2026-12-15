import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock("@/lib/db", () => ({
    default: { examAchievement: { findMany: mocks.findMany } },
}));

import { getExamPassers } from "@/features/exams/server/exam-passers-service";

describe("getExamPassers", () => {
    beforeEach(() => {
        mocks.findMany.mockResolvedValue([]);
    });

    it("reads only one published exam", async () => {
        await getExamPassers(7);
        expect(mocks.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { examId: 7, exam: { status: "published" } },
            })
        );
    });

    it("does not pass a non-integer argument to the query", async () => {
        for (const value of [{ gt: 0 }, undefined, null, "7", 1.5, 0, -1]) {
            expect(await getExamPassers(value as never)).toEqual({
                total: 0,
                first: null,
                steps: [],
                list: [],
            });
        }
        expect(mocks.findMany).not.toHaveBeenCalled();
    });
});
