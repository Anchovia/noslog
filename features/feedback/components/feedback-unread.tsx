"use client";

import type { ReactNode } from "react";
import { createContext, useContext, useState } from "react";

// 피드백 새 답변 수입니다. 헤더 메뉴 줄과 홈 칸 어느 쪽으로 창을 열어도 같은 값을 봅니다.
// 내 제보를 열어 읽으면 0으로 바뀝니다(서버에서도 읽음 처리됩니다)
const FeedbackUnreadContext = createContext<{
    count: number;
    markSeen: () => void;
}>({ count: 0, markSeen: () => {} });

export function FeedbackUnreadProvider({
    initial,
    children,
}: {
    initial: number;
    children: ReactNode;
}) {
    const [count, setCount] = useState(initial);
    // 셸이 새 값을 받으면(새로고침, 로그인 전환) 따라갑니다.
    const [seenInitial, setSeenInitial] = useState(initial);
    if (seenInitial !== initial) {
        setSeenInitial(initial);
        setCount(initial);
    }
    return (
        <FeedbackUnreadContext.Provider
            value={{ count, markSeen: () => setCount(0) }}
        >
            {children}
        </FeedbackUnreadContext.Provider>
    );
}

export function useFeedbackUnread() {
    return useContext(FeedbackUnreadContext);
}
