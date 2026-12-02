"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { StatusMessage } from "@/components/ui/status-message";
import type { ProfilePatternSkill } from "@/features/profile/schemas/profile-pattern-schema";
import type { ProfileStats as ProfileStatsData } from "@/features/profile/schemas/profile-stats-schema";
import type { ProfileUser } from "@/features/profile/types/profile";

import ProfileLevels from "./profile-levels";
import ProfilePatternSkillBox from "./profile-pattern-skill";
import {
    ProfileJudgementSummary,
    ProfileRankDistribution,
} from "./profile-record-overview";

export default function ProfileStats({
    user,
    stats,
    pattern = null,
    privatePlayCount = null,
}: {
    user: ProfileUser;
    stats: ProfileStatsData;
    pattern?: ProfilePatternSkill | null;
    /** 본인에게만 — 숨긴 플레이 횟수(2026-09-26 P1) */
    privatePlayCount?: number | null;
}) {
    const t = useTranslations();
    if (!stats.played && !user.grade_basic && !user.grade_recital)
        return (
            <div className="nl-profile-empty">
                <StatusMessage title={t("profile.noSyncedRecords")} />
            </div>
        );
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
