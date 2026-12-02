"use client";

import type { RefObject } from "react";
import { useLayoutEffect } from "react";

const CHECKED = ':scope > [aria-checked="true"]';

export default function useSegmentPill(
    list: RefObject<HTMLElement | null>,
    selected: unknown
) {
    useLayoutEffect(() => {
        const row = list.current;
        if (!row) return;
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
                `${box.left - rowBox.left}px`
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
    }, [list, selected]);
}
