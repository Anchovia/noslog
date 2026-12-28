"use client";

import { useRef, useState } from "react";

/** 트리거를 다시 눌러 닫은 직후 같은 누름이 다시 여는 것을 무시하는 시간입니다. */
export const REOPEN_GUARD_MS = 200;

/**
 * 셀렉트 열림 상태입니다. 열린 채로 트리거를 누르면 닫히고 끝나야 합니다.
 * Radix는 바깥 누름으로 닫기와 트리거 누름으로 열기가 같은 누름에서 잇달아 일어나서
 * 목록이 깜빡이며 다시 열립니다. 누름으로 닫힌 직후 잠깐은 열기 요청을 받지 않습니다.
 * Escape는 누름이 아니라서 이 깜빡임이 없습니다. 막지 않으므로 키보드로 곧바로 다시 열 수 있습니다.
 * root는 Root에, onEscapeKeyDown은 Content에 넘깁니다.
 */
export function useSelectOpen() {
    const [open, setOpen] = useState(false);
    const closedAt = useRef(0);
    return {
        root: {
            open,
            onOpenChange: (next: boolean) => {
                if (next && Date.now() - closedAt.current < REOPEN_GUARD_MS)
                    return;
                if (!next) closedAt.current = Date.now();
                setOpen(next);
            },
        },
        onEscapeKeyDown: (event: KeyboardEvent) => {
            event.preventDefault();
            setOpen(false);
        },
    };
}
