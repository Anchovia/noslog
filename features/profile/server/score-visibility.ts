import "server-only";

import { cache } from "react";

import { achievementRecordsForViewer } from "@/features/achievements/achievement-definitions";
import type { ProfileUser } from "@/features/profile/types/profile";
import db from "@/lib/db";
import { STATS_GRADE_SELECT } from "@/lib/profile/player-stats";

/**
 * 남에게 보여도 되는지 정하는 설정과 지금 Grd 입니다. 공개 설정은 요청마다 다시 확인해야 하므로 요청 사이에는 캐시하지 않습니다.
 * 한 화면을 그리는 동안만 한 번 읽어 나눠 씁니다. Route Handler에서는 React cache가 묶이지 않아 읽은 값을 인자로 넘깁니다.
 */
export const readProfileVisibility = cache((userId: number) =>
    db.user.findUnique({
        where: { id: userId },
        select: {
            hidePlayScores: true,
            hidePlayActivity: true,
            // 지금 Grd는 player_stats에서 읽습니다.
            stats: { select: STATS_GRADE_SELECT },
        },
    })
);
export type ProfileVisibility = Awaited<
    ReturnType<typeof readProfileVisibility>
>;

/** 플레이 활동이 비공개면 본인이 아닌 사람에게 업적 달성일을 넘기지 않습니다. */
export function hideProfileActivity(user: ProfileUser): ProfileUser {
    if (!user.hide_play_activity || !user.achievements) return user;
    return {
        ...user,
        achievements: achievementRecordsForViewer(
            user.achievements,
            false,
            true
        ),
    };
}

/** 점수가 비공개면 본인이 아닌 사람에게 점수, 순위, 점수에서 나온 업적을 넘기지 않습니다. */
export function hideProfileScores(user: ProfileUser): ProfileUser {
    return {
        ...user,
        grade_basic: null,
        grade_recital: null,
        rank_basic: null,
        rank_basic_country: null,
        rank_recital: null,
        rank_recital_country: null,
        score_p: null,
        score_f: null,
        score_s: null,
        score_a2: null,
        score_a: null,
        score_b2: null,
        score_b: null,
        score_c: null,
        score_d: null,
        achievements: user.achievements
            ? achievementRecordsForViewer(
                  user.achievements,
                  true,
                  user.hide_play_activity
              )
            : undefined,
    };
}
