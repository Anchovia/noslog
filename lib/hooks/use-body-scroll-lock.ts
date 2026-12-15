"use client";

import { useEffect } from "react";

/** `active` 인 동안 본문 스크롤을 잠그고, 끝나면 잠그기 전 값으로 되돌립니다. */
export default function useBodyScrollLock(active: boolean) {
    useEffect(() => {
        if (!active) return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previous;
        };
    }, [active]);
}
