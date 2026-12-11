import { z } from "zod";

/** offset은 즈레이고 chords는 변박입니다. */
export const PROFILE_PATTERN_AXES = [
    "stairs",
    "repetition",
    "polyrhythm",
    "offset",
    "chords",
] as const;
export type ProfilePatternAxis = (typeof PROFILE_PATTERN_AXES)[number];

const axisSchema = z.object({
    key: z.enum(PROFILE_PATTERN_AXES),
    mine: z.number().int().min(0).max(100).nullable(),
    topPercent: z.number().int().min(1).max(100).nullable(),
    peers: z.number().min(0).max(100).nullable(),
});

export const profilePatternSkillSchema = z.object({
    axes: z.array(axisSchema),
});
export type ProfilePatternSkill = z.infer<typeof profilePatternSkillSchema>;
