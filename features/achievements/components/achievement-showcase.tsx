"use client";

import type { AchievementSummary } from "@/features/achievements/achievement-definitions";
import AchievementInfoBadge from "@/features/achievements/components/achievement-info-badge";

/**
 * 프로필 머리 진열입니다(개수 글자는 없앴습니다). 명판과 기여 라벨 뒤에 고른 업적(없으면 자동) 3개를 보입니다.
 * 배지마다 올리거나 누르면 osu! 메달 창 같은 정보 카드(`AchievementInfoBadge`)가 뜹니다.
 * 업적 페이지 입구는 프로필 업적 구역의 모두 보기입니다. 얻은 업적이 없으면 그리지 않습니다.
 */
export default function AchievementShowcase({
    summary,
}: {
    summary: AchievementSummary;
}) {
    if (!summary.showcase.length) return null;
    return (
        <span className="nl-achievement-showcase">
            {summary.showcase.map((item) => (
                <AchievementInfoBadge
                    key={item.key}
                    achievementKey={item.key}
                    tier={item.tier}
                    achievedAt={item.achievedAt}
                    recipients={item.recipients}
                    size="inline"
                />
            ))}
        </span>
    );
}
