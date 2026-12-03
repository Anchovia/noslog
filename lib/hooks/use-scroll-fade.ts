"use client";

import { type RefObject, useEffect } from "react";

/**
 * 가로로 넘기는 줄의 양 끝 흐림용 표시 — 그 방향에 더 넘길 내용이 있을 때만 `data-fade-start` · `data-fade-end` 를 단다.
 * 흐림 모양은 CSS 마스크가 맡는다(chip.css). 스크롤 연동 CSS 는 Firefox · Safari 26 미만에서 안 돼 스크롤 위치를 읽는다
 */
export default function useScrollFade(list: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const row = list.current;
        if (!row) return;
        function update() {
            if (!row) return;
            const max = row.scrollWidth - row.clientWidth;
            row.toggleAttribute("data-fade-start", row.scrollLeft > 1);
            row.toggleAttribute("data-fade-end", row.scrollLeft < max - 1);
        }
        update();
        row.addEventListener("scroll", update, { passive: true });
        const observer = new ResizeObserver(update);
        observer.observe(row);
        Array.from(row.children).forEach((item) => observer.observe(item));
        return () => {
            row.removeEventListener("scroll", update);
            observer.disconnect();
        };
    }, [list]);
}
