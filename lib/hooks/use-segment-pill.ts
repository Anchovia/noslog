"use client";

import type { RefObject } from "react";
import { useLayoutEffect } from "react";

/** 세그먼트는 aria-checked, 하나만 고르는 칩 줄은 aria-pressed(버튼)와 aria-current(링크)를 씁니다. */
const CHECKED =
    ':scope > :is([aria-checked="true"], [aria-pressed="true"], [aria-current="page"])';

/**
 * 고른 칸 면 알약 하나를 칸 사이로 미끄러뜨립니다. 그릇이 가로로 넘기면 알약은 넘긴 내용과 같이 움직이므로 scrollLeft를 더합니다.
 * enabled=false(여럿을 고르는 칩 줄)면 알약을 두지 않습니다.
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
            // 창이 커졌다 줄어드는 동안에는 화면 상자가 커져 있으므로 줄의 실제 폭과 비교해 되돌립니다.
            const zoom = row.offsetWidth ? rowBox.width / row.offsetWidth : 1;
            row.style.setProperty(
                "--nl-segments-pill-x",
                `${(box.left - rowBox.left) / zoom + row.scrollLeft}px`
            );
            row.style.setProperty(
                "--nl-segments-pill-y",
                `${(box.top - rowBox.top) / zoom}px`
            );
            row.style.setProperty(
                "--nl-segments-pill-width",
                `${box.width / zoom}px`
            );
            row.style.setProperty(
                "--nl-segments-pill-height",
                `${box.height / zoom}px`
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
