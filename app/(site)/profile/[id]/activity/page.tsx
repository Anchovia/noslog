import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ProfileActivity from "@/features/profile/components/profile-activity";
import ProfileActivityHidden from "@/features/profile/components/profile-activity-hidden";
import ProfileSyncEmpty from "@/features/profile/components/profile-sync-empty";
import {
    PROFILE_ACTIVITY_BATCH_SIZE,
    profileIdSchema,
} from "@/features/profile/schemas/public-profile-schema";
import { getProfileActivity } from "@/features/profile/server/profile-activity-service";
import { createProfileMetadata } from "@/features/profile/server/profile-metadata";
import { isProfileSyncEmpty } from "@/features/profile/server/profile-overview-service";
import { getPublicProfilePlays } from "@/features/profile/server/profile-plays-service";
import { getCachedProfileData } from "@/features/profile/server/public-profile-data";
import { getServerI18n } from "@/lib/i18n/server";
import getSession from "@/lib/session";

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const [{ id: rawId }, { locale, t }] = await Promise.all([
        params,
        getServerI18n(),
    ]);
    const id = profileIdSchema.safeParse(rawId);
    const profile = id.success ? await getCachedProfileData(id.data) : null;
    return createProfileMetadata({
        id: id.success ? id.data : null,
        profile,
        tab: "activity",
        locale,
        t,
    });
}

/**
 * 프로필 「활동」 탭: 활동 달력, 요약, 최근 플레이(한 판씩). 「플레이 활동 비공개」 면 남에게는 탭이 없고 주소로 들어오면 잠금
 * (본인에게는 보인다),
 * 점수 비공개 프로필을 남이 보면 달력, 요약만(점수가 있는 목록이 없다)
 */
export default async function ProfileActivityRoute({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id: rawId } = await params;
    const parsedId = profileIdSchema.safeParse(rawId);
    if (!parsedId.success) notFound();
    const id = parsedId.data;
    const [profileData, session] = await Promise.all([
        getCachedProfileData(id),
        getSession(),
    ]);
    if (!profileData) notFound();
    const isOwner = session.id === profileData.user.id;
    // 「플레이 활동 비공개」: 남에게는 잠금, 본인에게는 「나에게만 보입니다」 와 함께 보인다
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
