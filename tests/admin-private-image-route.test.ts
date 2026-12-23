import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getPrivateImageUrl: vi.fn() }));

vi.mock("@/features/admin/server/private-image-data", () => ({
    getPrivateImageUrl: mocks.getPrivateImageUrl,
}));
vi.mock("@/lib/blob", () => ({ getPrivateImageBlob: vi.fn() }));
vi.mock("@/lib/user", () => ({
    getSessionUser: async () => ({
        session: { id: 1 },
        user: { role: "admin" },
    }),
}));

import { GET } from "@/app/api/admin/private-images/[kind]/[id]/route";

describe("관리자 비공개 이미지 번호", () => {
    it("32비트 정수를 넘는 번호는 조회하지 않고 404다", async () => {
        const response = await GET(new Request("http://localhost"), {
            params: Promise.resolve({ kind: "exam", id: "2147483648" }),
        });

        expect(response.status).toBe(404);
        expect(mocks.getPrivateImageUrl).not.toHaveBeenCalled();
    });
});
