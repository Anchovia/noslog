import { z } from "zod";

/** 이름 옆 기여 라벨이며 기준 등급 이상의 기여 Lv.N 문구입니다(점수는 작은 창에 씁니다). */
export const nameLabelSchema = z.object({
    kind: z.literal("level"),
    level: z.number().int().min(1).max(6),
    points: z.number().int().nonnegative(),
});
