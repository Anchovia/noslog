"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import {
    parseViewerDefaults,
    VIEWER_DEFAULTS_CHANGE_EVENT,
    VIEWER_DEFAULTS_STORAGE_KEY,
    type ViewerDefaults,
} from "@/lib/chart-pattern/viewer-defaults";

function subscribe(onStoreChange: () => void) {
    window.addEventListener("storage", onStoreChange);
    window.addEventListener(VIEWER_DEFAULTS_CHANGE_EVENT, onStoreChange);
    return () => {
        window.removeEventListener("storage", onStoreChange);
        window.removeEventListener(VIEWER_DEFAULTS_CHANGE_EVENT, onStoreChange);
    };
}

function getSnapshot() {
    try {
        return window.localStorage.getItem(VIEWER_DEFAULTS_STORAGE_KEY);
    } catch {
        return null;
    }
}

/** 기기에 저장한 채보 뷰어 기본값입니다. 저장소를 못 쓰면 처음 값 그대로이고 저장은 이번 방문에만 남습니다. */
export function useViewerDefaults() {
    const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
    const defaults = useMemo(() => parseViewerDefaults(raw), [raw]);
    const update = useCallback((patch: Partial<ViewerDefaults>) => {
        const next = { ...parseViewerDefaults(getSnapshot()), ...patch };
        try {
            window.localStorage.setItem(
                VIEWER_DEFAULTS_STORAGE_KEY,
                JSON.stringify(next)
            );
        } catch {
            return false;
        }
        window.dispatchEvent(new Event(VIEWER_DEFAULTS_CHANGE_EVENT));
        return true;
    }, []);
    return [defaults, update] as const;
}
