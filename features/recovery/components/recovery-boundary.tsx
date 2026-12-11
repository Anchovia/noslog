"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { stripLocaleFromPath } from "@/lib/i18n/routing";

// 루트 복구 화면은 잠긴 경로와 함께 씁니다. 지금 모양을 그대로 둡니다.
export default function RecoveryBoundary({
    ordinary,
    legacy,
}: {
    ordinary: ReactNode;
    legacy: ReactNode;
}) {
    const path = stripLocaleFromPath(usePathname());
    const preserved =
        /^\/admin(?:\/|$)/.test(path) ||
        /^\/music\/[^/]+\/[^/]+\/pattern(?:\/|$)/.test(path);
    return preserved ? legacy : ordinary;
}
