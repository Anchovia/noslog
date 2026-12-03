"use client";

import type { RefObject } from "react";
import { useLayoutEffect } from "react";

/** 세그먼트는 aria-checked, 하나만 고르는 칩 줄은 aria-pressed(버튼) · aria-current(링크) */
const CHECKED =
    ':scope > :is([aria-checked="true"], [aria-pressed="true"], [aria-current="page"])';

/**
 * 고른 칸 면 알약 하나를 칸 사이로 미끄러뜨린다. 그릇이 가로로 넘기면 알약은 넘긴 내용과 같이 움직이므로 scrollLeft 를 더한다.
 * enabled=false(여럿을 고르는 칩 줄)면 알약을 두지 않는다
 */
export default function useSegmentPill(
    list: RefObject<HTMLElement | null>,
    selected: unknown,
    enabled = true
) {
    useLayoutEffect(() => {
        const row = list.current;
        if (!row) return;
        if (!enabled) {
            row.removeAttribute("data-pill");
            return;
        }
        function place() {
            if (!row) return;
            const checked = row.querySelector<HTMLElement>(CHECKED);
            if (!checked) {
                row.removeAttribute("data-pill");
                return;
            }
            const rowBox = row.getBoundingClientRect();
            const box = checked.getBoundingClientRect();
            row.style.setProperty(
                "--nl-segments-pill-x",
                `${box.left - rowBox.left + row.scrollLeft}px`
            );
            row.style.setProperty(
                "--nl-segments-pill-y",
                `${box.top - rowBox.top}px`
            );
            row.style.setProperty("--nl-segments-pill-width", `${box.width}px`);
            row.style.setProperty(
                "--nl-segments-pill-height",
                `${box.height}px`
            );
            row.setAttribute("data-pill", "");
        }
        place();
        const observer = new ResizeObserver(place);
        observer.observe(row);
        Array.from(row.children).forEach((item) => observer.observe(item));
        return () => observer.disconnect();
    }, [list, selected, enabled]);
}
