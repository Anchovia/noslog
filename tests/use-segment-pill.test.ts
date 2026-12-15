// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { createElement, useCallback, useMemo, useState } from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import useSegmentPill from "@/lib/hooks/use-segment-pill";

// 하나만 고르는 칩 줄도 세그먼트와 같은 알약 규칙(docs/design/foundations.md 움직임 표 6번)을 따릅니다. 고른 칸 자리와 폭을 변수로 재고, 가로로 넘긴 만큼 scrollLeft를 더하며, 고른 칸이 없거나 여럿 고르는 줄이면 알약이 없습니다.
class ResizeObserverStub {
    observe() {}
    disconnect() {}
}
beforeAll(() => {
    globalThis.ResizeObserver =
        ResizeObserverStub as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function box(left: number, width: number) {
    return () =>
        ({
            left,
            top: 4,
            width,
            height: 32,
            right: left + width,
            bottom: 36,
        }) as DOMRect;
}

function Row({
    attr,
    selected,
    enabled = true,
    scrollLeft = 0,
}: {
    attr: "aria-checked" | "aria-pressed" | "aria-current";
    selected: number | null;
    enabled?: boolean;
    scrollLeft?: number;
}) {
    const [node, setNode] = useState<HTMLDivElement | null>(null);
    // 알약 훅은 칸이 놓인 뒤(상태로 받은 줄)에 돌고, jsdom에는 배치가 없어 칸 자리를 흉내 냅니다.
    const place = useCallback(
        (element: HTMLDivElement | null) => {
            if (element) {
                element.getBoundingClientRect = box(10, 300);
                element.scrollLeft = scrollLeft;
                Array.from(element.children).forEach((child, index) => {
                    (child as HTMLElement).getBoundingClientRect = box(
                        10 + 100 * index,
                        90
                    );
                });
            }
            setNode(element);
        },
        [scrollLeft]
    );
    const listRef = useMemo(() => ({ current: node }), [node]);
    useSegmentPill(listRef, selected, enabled);
    return createElement(
        "div",
        { "data-testid": "row", ref: place },
        [0, 1, 2].map((index) =>
            createElement("button", {
                key: index,
                [attr]:
                    index === selected
                        ? attr === "aria-current"
                            ? "page"
                            : "true"
                        : "false",
            })
        )
    );
}

describe("고른 칸 알약 위치", () => {
    it.each(["aria-checked", "aria-pressed", "aria-current"] as const)(
        "%s 로 고른 칸의 자리와 폭을 잰다",
        (attr) => {
            const { getByTestId } = render(
                createElement(Row, { attr: attr, selected: 1 })
            );
            const row = getByTestId("row");
            expect(row.hasAttribute("data-pill")).toBe(true);
            expect(row.style.getPropertyValue("--nl-segments-pill-x")).toBe(
                "100px"
            );
            expect(row.style.getPropertyValue("--nl-segments-pill-width")).toBe(
                "90px"
            );
        }
    );
    it("가로로 넘긴 만큼 scrollLeft 를 더한다", () => {
        const { getByTestId } = render(
            createElement(Row, {
                attr: "aria-pressed",
                selected: 2,
                scrollLeft: 40,
            })
        );
        expect(
            getByTestId("row").style.getPropertyValue("--nl-segments-pill-x")
        ).toBe("240px");
    });
    it("고른 칸이 없으면 알약이 없다", () => {
        const { getByTestId } = render(
            createElement(Row, { attr: "aria-pressed", selected: null })
        );
        expect(getByTestId("row").hasAttribute("data-pill")).toBe(false);
    });
    it("enabled=false(여럿을 고르는 줄)면 알약이 없다", () => {
        const { getByTestId } = render(
            createElement(Row, {
                attr: "aria-pressed",
                selected: 1,
                enabled: false,
            })
        );
        expect(getByTestId("row").hasAttribute("data-pill")).toBe(false);
    });
});
