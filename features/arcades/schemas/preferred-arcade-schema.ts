import { z } from "zod";

// 기존 정수 검사를 그대로 둡니다. 존재 여부와 활성 상태는 서버에서 확인합니다.
export const preferredArcadeSchema = z.object({
    arcadeId: z.number().refine(Number.isInteger),
});
