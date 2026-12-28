import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** 서버에서 그릴 때와 하이드레이션 중에는 false이고 그 뒤에는 true입니다. */
export default function useIsHydrated() {
    return useSyncExternalStore(
        subscribe,
        () => true,
        () => false
    );
}
