import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { achievementRecordsForViewer } from "@/features/achievements/achievement-definitions";
import AchievementsPage from "@/features/achievements/components/achievements-page";
import {
    collectAchievementMetrics,
    getAchievementRecipientCounts,
} from "@/features/achievements/server/achievement-service";
import ProfileSyncEmpty from "@/features/profile/components/profile-sync-empty";
import { profileIdSchema } from "@/features/profile/schemas/public-profile-schema";
import { createProfileMetadata } from "@/features/profile/server/profile-metadata";
import { isProfileSyncEmpty } from "@/features/profile/server/profile-overview-service";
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
        tab: "achievements",
        locale,
        t,
    });
}

/** 프로필 업적 탭입니다. 머리와 탭은 레이아웃이 그리고 여기는 내용만 그립니다. */
export default async function ProfileAchievementsRoute({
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
