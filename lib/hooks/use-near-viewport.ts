"use client";

import { type RefObject, useEffect, useEffectEvent } from "react";

/** 대상이 화면 아래위 240 안으로 들어오면 onNear를 한 번 부릅니다. watchKey가 바뀌면 다시 관찰합니다. */
export default function useNearViewport(
    ref: RefObject<Element | null>,
    active: boolean,
    onNear: () => void,
    watchKey?: unknown
) {
    const near = useEffectEvent(onNear);
    useEffect(() => {
        const target = ref.current;
        if (!active || !target) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                observer.disconnect();
                near();
            },
            { rootMargin: "240px 0px" }
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [ref, active, watchKey]);
}
