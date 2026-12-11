import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ProfileStats from "@/features/profile/components/profile-stats";
import PublicProfilePage from "@/features/profile/components/public-profile-page";
import { profileIdSchema } from "@/features/profile/schemas/public-profile-schema";
import { getOwnerPrivateFields } from "@/features/profile/server/owner-private-service";
import { createProfileMetadata } from "@/features/profile/server/profile-metadata";
import { getProfilePatternSkill } from "@/features/profile/server/profile-pattern-service";
import { getProfileStats } from "@/features/profile/server/profile-stats-service";
import { getCachedProfileData } from "@/features/profile/server/public-profile-data";
import {
    hideProfileActivity,
    hideProfileScores,
} from "@/features/profile/server/score-visibility";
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
        tab: "stats",
        locale,
        t,
    });
}

/** 프로필 통계 탭은 판정 요약, 랭크 분포, 레벨별 달성 전체를 보여 줍니다. */
export default async function ProfileStatsRoute({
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
    // 점수가 비공개이면 탭은 숨기지만 주소로 들어오면 개요와 같은 잠금을 보여 줍니다.
    if (!isOwner && profileData.user.hide_play_scores)
        return (
            <PublicProfilePage
                user={hideProfileScores(profileData.user)}
                isOwner={false}
                scoresHidden
                overview={null}
                initialBest={null}
                initialRecent={null}
                initialProgress={null}
            />
        );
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
