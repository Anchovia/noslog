import { useSyncExternalStore } from "react";

/** 화면 설정 「움직임 줄이기」 — 이 기기에만 저장하고 `<html data-motion="reduce">` 로 건다 */
export const MOTION_STORAGE_KEY = "noslog-motion";
const MOTION_CHANGE_EVENT = "noslog-motion-change";

function read() {
    try {
        return localStorage.getItem(MOTION_STORAGE_KEY) === "reduce";
    } catch {
        return false;
    }
}

function subscribe(onStoreChange: () => void) {
    window.addEventListener("storage", onStoreChange);
    window.addEventListener(MOTION_CHANGE_EVENT, onStoreChange);
    return () => {
        window.removeEventListener("storage", onStoreChange);
        window.removeEventListener(MOTION_CHANGE_EVENT, onStoreChange);
    };
}

export function useReduceMotion() {
    return useSyncExternalStore(subscribe, read, () => false);
}

/** 저장소를 못 쓰면 false 를 돌려주고 이번 방문에만 적용한다 */
export function setReduceMotion(value: boolean) {
    document.documentElement.dataset.motion = value ? "reduce" : "";
    try {
        localStorage.setItem(MOTION_STORAGE_KEY, value ? "reduce" : "");
    } catch {
        return false;
    }
    window.dispatchEvent(new Event(MOTION_CHANGE_EVENT));
    return true;
}
