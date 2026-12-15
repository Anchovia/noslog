import ProfileScoresLocked from "@/features/profile/components/profile-scores-locked";
import ProfileStats from "@/features/profile/components/profile-stats";
import { getOwnerPrivateFields } from "@/features/profile/server/owner-private-service";
import { profileTabMetadata } from "@/features/profile/server/profile-metadata";
import { getProfilePatternSkill } from "@/features/profile/server/profile-pattern-service";
import { getProfileStats } from "@/features/profile/server/profile-stats-service";
import { loadProfileRoute } from "@/features/profile/server/public-profile-data";
import { hideProfileActivity } from "@/features/profile/server/score-visibility";

export const generateMetadata = profileTabMetadata("stats");

/** 프로필 통계 탭은 판정 요약, 랭크 분포, 레벨별 달성 전체를 보여 줍니다. */
export default async function ProfileStatsRoute({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id, profileData, isOwner } = await loadProfileRoute(params);
    // 점수가 비공개이면 탭은 숨기지만 주소로 들어오면 개요와 같은 잠금을 보여 줍니다.
    if (!isOwner && profileData.user.hide_play_scores)
        return <ProfileScoresLocked user={profileData.user} />;
    const [stats, pattern, ownerPrivate] = await Promise.all([
        getProfileStats(id),
        getProfilePatternSkill(id),
        // 본인에게는 숨긴 플레이 횟수도 자물쇠와 함께 보여 줍니다.
        isOwner ? getOwnerPrivateFields(id) : null,
    ]);
    return (
        <ProfileStats
            user={
                isOwner
                    ? profileData.user
                    : hideProfileActivity(profileData.user)
            }
            stats={stats}
            pattern={pattern}
            privatePlayCount={ownerPrivate?.playCount ?? null}
            isOwner={isOwner}
        />
    );
}
