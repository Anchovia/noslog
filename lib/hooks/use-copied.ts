"use client";

import { useEffect, useState } from "react";

/** 복사에 성공하면 `markCopied()`로 켜고 2초 뒤에 스스로 끕니다. */
export default function useCopied() {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timer);
    }, [copied]);
    return [copied, () => setCopied(true)] as const;
}
