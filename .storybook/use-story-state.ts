import { useState } from "react";

/**
 * 스토리에서 args 값을 처음 값으로 삼아 직접 바꿔 보게 합니다. `sync(콜백)`이 돌려주는
 * 처리기는 값을 바꾸고 args의 액션 콜백도 부릅니다.
 */
export function useStoryState<T>(initial: T) {
    const [value, setValue] = useState(initial);
    function sync<N extends T>(report: (next: N) => void) {
        return (next: N) => {
            setValue(next);
            report(next);
        };
    }
    return [value, setValue, sync] as const;
}
