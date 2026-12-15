"use client";

import type { ProfilePatternSkill } from "@/features/profile/schemas/profile-pattern-schema";
import type { ProfileStats as ProfileStatsData } from "@/features/profile/schemas/profile-stats-schema";
import type { ProfileUser } from "@/features/profile/types/profile";

import ProfileLevels from "./profile-levels";
import ProfilePatternSkillBox from "./profile-pattern-skill";
import {
    ProfileJudgementSummary,
    ProfileRankDistribution,
} from "./profile-record-overview";
import ProfileSyncEmpty from "./profile-sync-empty";

export default function ProfileStats({
    user,
    stats,
    pattern = null,
    privatePlayCount = null,
    isOwner = false,
}: {
    user: ProfileUser;
    stats: ProfileStatsData;
    pattern?: ProfilePatternSkill | null;
    /** 본인에게만 보이는 숨긴 플레이 횟수입니다. */
    privatePlayCount?: number | null;
    isOwner?: boolean;
}) {
    if (!stats.played && !user.grade_basic && !user.grade_recital)
        return <ProfileSyncEmpty isOwner={isOwner} />;
    return (
        <div className="nl-profile-stats">
            {pattern ? <ProfilePatternSkillBox skill={pattern} /> : null}
            <ProfileJudgementSummary judgement={stats.judgement} />
            <ProfileRankDistribution
                user={user}
                privatePlayCount={privatePlayCount}
            />
            <ProfileLevels
                userId={user.id}
                levels={stats.levels}
                variant="full"
            />
        </div>
    );
}
