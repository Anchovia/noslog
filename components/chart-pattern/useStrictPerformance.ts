"use client";

import { useStoredValue } from "@/lib/hooks/use-stored-value";

const STRICT_PERFORMANCE_STORAGE_KEY = "noslog-strict-performance-enabled";
const STRICT_PERFORMANCE_CHANGE_EVENT = "noslog-strict-performance-change";

const parseEnabled = (raw: string | null) => raw === "true";

export function useStrictPerformance() {
    return useStoredValue(
        STRICT_PERFORMANCE_STORAGE_KEY,
        STRICT_PERFORMANCE_CHANGE_EVENT,
        parseEnabled
    );
}
