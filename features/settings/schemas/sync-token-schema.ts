import { z } from "zod";

import { SUPPORTED_LOCALES } from "@/lib/i18n/routing";

// 액션은 로케일만 받고 호출자가 넘긴 사용자 ID나 토큰 버전은 받지 않습니다.
export const syncTokenRequestSchema = z.object({
    locale: z.enum(SUPPORTED_LOCALES).catch("ko"),
});
