import { clientEnv } from "@/lib/env/client";

// 라이트 디자인이 끝나기 전까지 쓰는 임시 개발자 스위치입니다.
export const themeSwitchingEnabled =
    clientEnv.NEXT_PUBLIC_ENABLE_THEME_SWITCHING === "true";
