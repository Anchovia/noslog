"use client";

import { useCallback, useSyncExternalStore } from "react";

/** storage 이벤트는 같은 탭에 오지 않아, 같은 탭의 변경은 넘겨받은 event로 구독합니다. */
export function useStorageSnapshot<T>(
    event: string,
    getSnapshot: () => T,
    getServerSnapshot: () => T
) {
    const subscribe = useCallback(
        (onStoreChange: () => void) => {
            window.addEventListener("storage", onStoreChange);
            window.addEventListener(event, onStoreChange);
            return () => {
                window.removeEventListener("storage", onStoreChange);
                window.removeEventListener(event, onStoreChange);
            };
        },
        [event]
    );
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** localStorage의 값 하나를 읽고 씁니다. 서버에서는 parse(null)의 값을 씁니다. */
export function useStoredValue<T extends boolean | number>(
    key: string,
    event: string,
    parse: (raw: string | null) => T
) {
    const value = useStorageSnapshot(
        event,
        () => parse(window.localStorage.getItem(key)),
        () => parse(null)
    );
    const setValue = useCallback(
        (next: T) => {
            window.localStorage.setItem(key, String(next));
            window.dispatchEvent(new Event(event));
        },
        [key, event]
    );
    return [value, setValue] as const;
}
