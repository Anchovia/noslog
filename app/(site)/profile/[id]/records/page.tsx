import ProfileRecords from "@/features/profile/components/profile-records";
import ProfileScoresLocked from "@/features/profile/components/profile-scores-locked";
import ProfileSyncEmpty from "@/features/profile/components/profile-sync-empty";
import { profileTabMetadata } from "@/features/profile/server/profile-metadata";
import { isProfileSyncEmpty } from "@/features/profile/server/profile-overview-service";
import {
    countPlayedRecords,
    countRecordsWithGrade,
} from "@/features/profile/server/profile-records-service";
import { getPublicProfileRecords } from "@/features/profile/server/profile-records-service";
import { loadProfileRoute } from "@/features/profile/server/public-profile-data";

export const generateMetadata = profileTabMetadata("records");

/** 프로필 기록 탭입니다. 베스트 50과 모든 기록 표와 정렬을 보여 주고 검색과 필터는 두지 않습니다. */
export default async function ProfileRecordsRoute({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { id, profileData, isOwner } = await loadProfileRoute(params);
    const query = await searchParams;
    // 점수 비공개이면 탭은 숨기지만 주소로 들어오면 개요와 같은 잠금을 보여 줍니다.
    if (!isOwner && profileData.user.hide_play_scores)
        return <ProfileScoresLocked user={profileData.user} />;
    const mode = query.mode === "recital" ? "recital" : "basic";
    const field = mode === "basic" ? "gradeBasic" : "gradeRecital";
    const [best, all, initialData, syncEmpty] = await Promise.all([
        countRecordsWithGrade(id, field),
        countPlayedRecords(id),
        getPublicProfileRecords(
            id,
            { view: "best", mode, sort: "value", q: "", offset: 0 },
            { owner: isOwner }
        ),
        isProfileSyncEmpty(profileData.user),
    ]);
    const records = (
        <ProfileRecords
            userId={id}
            counts={{ best: Math.min(best, 50), all }}
            initialData={initialData}
            activityHidden={!isOwner && profileData.user.hide_play_activity}
        />
    );
    if (!syncEmpty) return records;
    return (
        <div className="nl-stack">
            <ProfileSyncEmpty isOwner={isOwner} />
            {records}
        </div>
    );
}
