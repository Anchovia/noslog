"use client";

import type { RefObject } from "react";
import { useLayoutEffect } from "react";

const ACTIVE_TAB =
    ':scope > :is([data-state="active"], [aria-pressed="true"], [aria-current="page"])';

/**
 * 고른 탭의 왼쪽과 폭을 줄 기준으로 잽니다. 줄에 확대(scale)가 걸려 있으면(대화상자가 1.3 에서 줄며 나타나는 동안) 상자 값이
 * 그만큼 커 보이므로 줄 상자 폭과 배치 폭(offsetWidth)의 비로 나눠 배치 값으로 돌려 놓습니다.
 */
export function indicatorGeometry(
    rowRect: { left: number; width: number },
    tabRect: { left: number; width: number },
    rowOffsetWidth: number,
    scrollLeft: number
) {
    const scale = rowOffsetWidth > 0 ? rowRect.width / rowOffsetWidth : 1;
    return {
        x: (tabRect.left - rowRect.left) / scale + scrollLeft,
        width: tabRect.width / scale,
    };
}

const lastPlaced = new Map<string, { x: number; width: number }>();

/**
 * 밑줄 탭(`nl-tabs`)의 고른 표시선을 줄 하나로 그려, 고른 탭이 바뀌면 그 자리로 옮겨 가게 합니다(tabs.css).
 * 고른 탭의 왼쪽과 폭을 재서 줄에 넘깁니다. 탭 폭이 글자 폭이라 소수점이 생기므로 offset 값 대신 실제 상자로 잽니다.
 */
export default function useTabIndicator(
    list: RefObject<HTMLElement | null>,
    selected: unknown,
    remember?: string
) {
    useLayoutEffect(() => {
        const row = list.current;
        if (!row) return;
        // 주소가 바뀌어 탭 줄을 새로 그리는 탭은 이전 줄의 마지막 자리에서 출발합니다.
        const before = remember ? lastPlaced.get(remember) : undefined;
        if (before) {
            row.style.setProperty("--nl-tabs-indicator-x", `${before.x}px`);
            row.style.setProperty(
                "--nl-tabs-indicator-width",
                `${before.width}px`
            );
            row.setAttribute("data-indicator", "");
            void row.offsetWidth;
        }
        function place() {
            if (!row) return;
            const active = row.querySelector<HTMLElement>(ACTIVE_TAB);
            if (!active) {
                row.removeAttribute("data-indicator");
                return;
            }
            const rowBox = row.getBoundingClientRect();
            const box = active.getBoundingClientRect();
            const { x, width } = indicatorGeometry(
                rowBox,
                box,
                row.offsetWidth,
                row.scrollLeft
            );
            row.style.setProperty("--nl-tabs-indicator-x", `${x}px`);
            row.style.setProperty("--nl-tabs-indicator-width", `${width}px`);
            row.setAttribute("data-indicator", "");
            if (remember) lastPlaced.set(remember, { x, width });
        }
        place();
        // 줄 폭이나 글자 폭이 바뀌면(글꼴 받기, 창 크기) 다시 잽니다.
        const observer = new ResizeObserver(place);
        observer.observe(row);
        Array.from(row.children).forEach((item) => observer.observe(item));
        return () => observer.disconnect();
    }, [list, selected, remember]);
}
