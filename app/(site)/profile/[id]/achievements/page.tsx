import { achievementRecordsForViewer } from "@/features/achievements/achievement-definitions";
import AchievementsPage from "@/features/achievements/components/achievements-page";
import {
    collectAchievementMetrics,
    getAchievementRecipientCounts,
} from "@/features/achievements/server/achievement-service";
import ProfileSyncEmpty from "@/features/profile/components/profile-sync-empty";
import { profileTabMetadata } from "@/features/profile/server/profile-metadata";
import { isProfileSyncEmpty } from "@/features/profile/server/profile-overview-service";
import { loadProfileRoute } from "@/features/profile/server/public-profile-data";

export const generateMetadata = profileTabMetadata("achievements");

/** 프로필 업적 탭입니다. 머리와 탭은 레이아웃이 그리고 여기는 내용만 그립니다. */
export default async function ProfileAchievementsRoute({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id, profileData, isOwner } = await loadProfileRoute(params);
    // 점수 비공개이면 남에게는 점수에서 나온 업적(실력, 수집)을 넘기지 않습니다.
    const scoresHidden = !isOwner && profileData.user.hide_play_scores;
    const records = achievementRecordsForViewer(
        profileData.user.achievements,
        scoresHidden,
        !isOwner && profileData.user.hide_play_activity
    );
    // 진행 값은 본인에게만 주고, 남의 기록 값은 불러오지 않습니다.
    const [metrics, recipients, syncEmpty] = await Promise.all([
        isOwner ? collectAchievementMetrics(id) : null,
        getAchievementRecipientCounts(),
        scoresHidden ? false : isProfileSyncEmpty(profileData.user),
    ]);
    const page = (
        <AchievementsPage
            records={records}
            metrics={metrics}
            recipients={recipients}
            scoresHidden={scoresHidden}
        />
    );
    if (!syncEmpty) return page;
    return (
        <div className="nl-stack">
            <ProfileSyncEmpty isOwner={isOwner} />
            {page}
        </div>
    );
}
