import ProfileActivity from "@/features/profile/components/profile-activity";
import ProfileActivityHidden from "@/features/profile/components/profile-activity-hidden";
import ProfileSyncEmpty from "@/features/profile/components/profile-sync-empty";
import { PROFILE_ACTIVITY_BATCH_SIZE } from "@/features/profile/schemas/public-profile-schema";
import { getProfileActivity } from "@/features/profile/server/profile-activity-service";
import { profileTabMetadata } from "@/features/profile/server/profile-metadata";
import { isProfileSyncEmpty } from "@/features/profile/server/profile-overview-service";
import { getPublicProfilePlays } from "@/features/profile/server/profile-plays-service";
import { loadProfileRoute } from "@/features/profile/server/public-profile-data";

export const generateMetadata = profileTabMetadata("activity");

/**
 * 프로필 활동 탭은 활동 달력, 요약, 최근 플레이(한 판씩)를 보입니다. 플레이 활동 비공개면 남에게는 탭이 없고 주소로 들어오면 잠금이 보입니다
 * (본인에게는 탭이 보입니다).
 * 점수 비공개 프로필을 남이 보면 달력과 요약만 보입니다(점수가 있는 목록이 없습니다)
 */
export default async function ProfileActivityRoute({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id, profileData, isOwner } = await loadProfileRoute(params);
    // 플레이 활동 비공개면 남에게는 잠금이 보이고, 본인에게는 나에게만 보입니다 문구와 함께 보입니다.
    if (profileData.user.hide_play_activity && !isOwner)
        return <ProfileActivityHidden />;
    const scoresHidden = !isOwner && profileData.user.hide_play_scores;
    const [activity, initialRecent, syncEmpty] = await Promise.all([
        getProfileActivity(id),
        scoresHidden
            ? null
            : getPublicProfilePlays(
                  id,
                  {
                      kind: "recent",
                      mode: "basic",
                      metric: "grade",
                      offset: 0,
                      limit: PROFILE_ACTIVITY_BATCH_SIZE,
                  },
                  { owner: isOwner }
              ),
        scoresHidden ? false : isProfileSyncEmpty(profileData.user),
    ]);
    const page = (
        <ProfileActivity
            userId={id}
            activity={activity}
            initialRecent={initialRecent}
            onlyMe={isOwner && profileData.user.hide_play_activity}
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
