import type { PublicArcade } from "@/features/arcades/schemas/public-arcade-schema";

export interface ArcadeOrigin {
    latitude: number;
    longitude: number;
}

export interface ArcadeBounds {
    south: number;
    north: number;
    west: number;
    east: number;
}

/** 지도 핀이 쓰는 값입니다. slug는 핀을 눌러 상세로 갈 때 씁니다. */
export type ArcadeMapPin = Pick<
    PublicArcade,
    "id" | "slug" | "name" | "latitude" | "longitude"
>;
