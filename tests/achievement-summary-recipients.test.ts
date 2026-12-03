import { describe, expect, it } from "vitest";

import {
    ACHIEVEMENT_DEFINITIONS,
    achievementSteps,
    recipientKey,
    summarizeAchievements,
} from "@/features/achievements/achievement-definitions";

describe("업적 요약의 달성 인원", () => {
    it("육각 정보 카드가 단계별 달성 인원을 읽도록 원자료의 값을 그대로 싣는다", () => {
        const definition = ACHIEVEMENT_DEFINITIONS[0];
        const tier = achievementSteps(definition)[0].tier;
        const recipients = { [recipientKey(definition.key, tier)]: 7 };
        const summary = summarizeAchievements({
            earned: [
                {
                    key: definition.key,
                    tier,
                    achievedAt: "2026-12-01T00:00:00Z",
                },
            ],
            pins: [],
            recipients,
        });
        expect(summary.recipients).toEqual(recipients);
        expect(summary.recipients[recipientKey(definition.key, tier)]).toBe(7);
    });
});
