// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type FC } from "react";
import { afterEach, describe, expect, it } from "vitest";

import FilterGroup from "@/components/ui/filter-group";

afterEach(cleanup);

// 테스트에서는 children을 createElement 인수로 넘깁니다(react/no-children-prop)
const Group = FilterGroup as FC<{
    label: string;
    collapsible?: boolean;
    defaultOpen?: boolean;
}>;
const group = (label: string, props: { defaultOpen?: boolean } = {}) =>
    createElement(
        Group,
        { label, collapsible: true, ...props },
        createElement("p", null, "내용")
    );

// 제목 줄 전체가 접기 단추입니다. 단추가 제목 줄을 덮고(::after) 화살표는 눌림을 받지 않아 아래 단추가 받습니다.
describe("FilterGroup 접기", () => {
    it("처음엔 닫혀 있고 제목 단추를 누르면 열리고 닫힌다", () => {
        render(group("난이도"));
        const toggle = screen.getByRole("button", { name: "난이도" });
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
        fireEvent.click(toggle);
        expect(toggle.getAttribute("aria-expanded")).toBe("true");
        fireEvent.click(toggle);
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
    });

    it("defaultOpen 이면 열린 채 시작한다", () => {
        render(group("구간", { defaultOpen: true }));
        expect(
            screen
                .getByRole("button", { name: "구간" })
                .getAttribute("aria-expanded")
        ).toBe("true");
    });

    it("화살표는 눌림을 받지 않는다", () => {
        const style = document.createElement("style");
        style.textContent = readFileSync(
            resolve("app/styles/components/filter-group.css"),
            "utf8"
        );
        document.head.append(style);
        const { container } = render(
            createElement("div", { className: "noslog-ui" }, group("난이도"))
        );
        const chevron = container.querySelector(".nl-filter-group__chevron");
        expect(chevron).not.toBeNull();
        expect(getComputedStyle(chevron as Element).pointerEvents).toBe("none");
        style.remove();
    });

    it("펼친 그룹 머리 아래에만 구분선 토큰 선이 있다", () => {
        const css = readFileSync(
            resolve("app/styles/components/filter-group.css"),
            "utf8"
        );
        const rule = css.match(
            /\.nl-filter-group__head:has\(\s*\.nl-filter-group__toggle\[aria-expanded="true"\]\s*\)\s*\{([^}]*)\}/
        )?.[1];
        expect(rule).toContain(
            "border-bottom: var(--nl-stroke-default) solid var(--nl-border-divider);"
        );
    });
});
