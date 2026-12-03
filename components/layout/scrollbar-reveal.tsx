"use client";

import { useEffect } from "react";

import { parseDuration } from "@/lib/motion";

export default function ScrollbarReveal() {
    useEffect(() => {
        const timers = new WeakMap<Element, number>();
        const hasScrollEnd = "onscrollend" in window;
        const delay = parseDuration(
            getComputedStyle(document.documentElement).getPropertyValue(
                "--nl-motion-delay-skeleton"
            ) ||
                getComputedStyle(
                    document.querySelector(".noslog-ui") ?? document.body
                ).getPropertyValue("--nl-motion-delay-skeleton")
        );
        const targetOf = (event: Event) =>
            event.target instanceof Element
                ? event.target
                : document.documentElement;
        const show = (event: Event) => {
            const element = targetOf(event);
            element.setAttribute("data-scrolling", "");
            if (hasScrollEnd) return;
            window.clearTimeout(timers.get(element));
            timers.set(
                element,
                window.setTimeout(
                    () => element.removeAttribute("data-scrolling"),
                    delay
                )
            );
        };
        const hide = (event: Event) =>
            targetOf(event).removeAttribute("data-scrolling");
        document.addEventListener("scroll", show, {
            capture: true,
            passive: true,
        });
        document.addEventListener("scrollend", hide, true);
        return () => {
            document.removeEventListener("scroll", show, true);
            document.removeEventListener("scrollend", hide, true);
        };
    }, []);
    return null;
}
