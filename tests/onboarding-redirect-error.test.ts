import { isRedirectError } from "next/dist/client/components/redirect-error";
import { redirect } from "next/navigation";
import { describe, expect, it } from "vitest";

describe("온보딩 저장 성공 redirect", () => {
    it("서버 redirect 가 던지는 오류는 redirect 오류로 알아본다", () => {
        let thrown: unknown;
        try {
            redirect("/ko");
        } catch (error) {
            thrown = error;
        }
        expect(isRedirectError(thrown)).toBe(true);
    });

    it("일반 오류는 redirect 오류로 보지 않는다", () => {
        expect(isRedirectError(new Error("저장 실패"))).toBe(false);
    });
});
