import "server-only";

import { serverEnv } from "@/lib/env/server";

/** 비우면 지금 NosLog 오락실 화면을 쓰고, mock은 흉내 데이터를, live는 실제 뮤즈캣을 씁니다. */
export type MusecatMode = "off" | "mock" | "live";

export function getMusecatMode(): MusecatMode {
    return serverEnv.MUSECAT_MODE ?? "off";
}
