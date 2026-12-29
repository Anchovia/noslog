"use client";

import { useCallback } from "react";

import {
    DEFAULT_METRONOME_VOLUME,
    METRONOME_VOLUME_STORAGE_KEY,
    normalizeMetronomeVolume,
} from "@/lib/chart-pattern/metronome";
import { useStoredValue } from "@/lib/hooks/use-stored-value";

const METRONOME_VOLUME_CHANGE_EVENT = "noslog-metronome-volume-change";

function parseVolume(stored: string | null) {
    if (stored === null) return DEFAULT_METRONOME_VOLUME;
    return normalizeMetronomeVolume(Number(stored));
}

export function useMetronomeVolume() {
    const [volume, setStored] = useStoredValue(
        METRONOME_VOLUME_STORAGE_KEY,
        METRONOME_VOLUME_CHANGE_EVENT,
        parseVolume
    );
    const setVolume = useCallback(
        (nextVolume: number) => setStored(normalizeMetronomeVolume(nextVolume)),
        [setStored]
    );

    return [volume, setVolume] as const;
}
