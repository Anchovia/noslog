"use client";
import { create } from "zustand";

import type {
    ArcadeBounds,
    ArcadeOrigin,
} from "@/features/arcades/types/arcade-geography";

// 메모리에만 둡니다. 현재 위치는 저장소, URL, 서버 요청에 들어가면 안 됩니다.
export const useArcadeSession = create<{
    origin: ArcadeOrigin | null;
    bounds: ArcadeBounds | null;
    selectedId: number | null;
    /** 목록에서 펼친 카드입니다. 상세에 다녀와도 같은 카드가 펼쳐진 채로 돌아옵니다. */
    expandedId: number | null;
    discoveryQuery: string;
    setDiscoveryQuery: (query: string) => void;
    setOrigin: (origin: ArcadeOrigin) => void;
    setBounds: (bounds: ArcadeBounds | null) => void;
    select: (selectedId: number | null) => void;
    expand: (expandedId: number | null) => void;
}>((set) => ({
    origin: null,
    bounds: null,
    selectedId: null,
    expandedId: null,
    discoveryQuery: "",
    setDiscoveryQuery: (discoveryQuery) => set({ discoveryQuery }),
    setOrigin: (origin) => set({ origin }),
    setBounds: (bounds) => set({ bounds }),
    select: (selectedId) => set({ selectedId }),
    expand: (expandedId) => set({ expandedId }),
}));
