// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { createElement, type FC } from "react";
import { afterEach, describe, expect, it } from "vitest";

import Disclosure from "@/components/ui/disclosure";

afterEach(cleanup);

const Group = Disclosure as unknown as FC<Record<string, unknown>>;

// 제목 줄 안 화살표 왼쪽 자리는 요약(summary) 밖 형제라서 누르면 접히지 않습니다.
describe("Disclosure action", () => {
    it("action 은 summary 밖 형제로 그려진다", () => {
        render(
            createElement(
                Group,
                {
                    title: "체감 패턴",
                    open: true,
                    action: createElement(
                        "button",
                        { type: "button" },
                        "선택 해제"
                    ),
                },
                createElement("p", null, "내용")
            )
        );
        const button = screen.getByRole("button", { name: "선택 해제" });
        expect(button.closest("summary")).toBeNull();
        expect(button.closest(".nl-disclosure__action")?.parentElement).toBe(
            button.closest("details")
        );
    });

    it("action 이 없으면 자리를 만들지 않는다", () => {
        const { container } = render(
            createElement(
                Group,
                { title: "제목" },
                createElement("p", null, "내용")
            )
        );
        expect(container.querySelector(".nl-disclosure__action")).toBeNull();
    });
});
