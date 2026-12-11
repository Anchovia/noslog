import { z } from "zod";

/** 레벨별 달성 한 막대의 칸입니다. 채보마다 가장 높은 한 칸을 고르며 Pianist(= P), FC, S, A+, A, B 이하가 있습니다.
 * 실패는 따로 세지 않고(그 판의 랭크 칸), 안 함은 수록 채보 수에서 뺀 나머지입니다. */
export const PROFILE_TIER_KEYS = [
    "pianist",
    "fc",
    "S",
    "A+",
    "A",
    "B",
] as const;
export type ProfileTierKey = (typeof PROFILE_TIER_KEYS)[number];

const count = z.number().int().min(0);
const levelRowSchema = z.object({
    difficulty: z.string(),
    level: z.number().int(),
    total: count,
    tiers: z.record(z.enum(PROFILE_TIER_KEYS), count),
});
export type ProfileLevelRow = z.infer<typeof levelRowSchema>;

export const profileStatsSchema = z.object({
    levels: z.array(levelRowSchema),
    judgement: z.object({
        counts: z.object({
            sjust: count,
            just: count,
            good: count,
            near: count,
            miss: count,
        }),
        chartCount: count,
    }),
    played: count,
});
export type ProfileStats = z.infer<typeof profileStatsSchema>;

/** 활동 탭에는 최근 1년 날짜별 플레이 수(한국 날짜)와 요약이 들어갑니다. */
export const profileActivitySchema = z.object({
    /** 달력 첫날(일요일)부터 오늘까지의 `YYYY-MM-DD` 목록입니다. */
    start: z.string(),
    end: z.string(),
    days: z.array(z.object({ date: z.string(), count: count })),
    summary: z.object({
        year: count,
        month: count,
        /** 지금 이어지는 연속 플레이 일수입니다(오늘 아직 안 쳤으면 어제까지 셉니다) */
        currentStreak: count,
        longestStreak: count,
    }),
});
export type ProfileActivity = z.infer<typeof profileActivitySchema>;
