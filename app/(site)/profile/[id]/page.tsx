import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PublicProfilePage from "@/features/profile/components/public-profile-page";
import { profileIdSchema } from "@/features/profile/schemas/public-profile-schema";
import { createProfileMetadata } from "@/features/profile/server/profile-metadata";
import {
    getProfileHeaderContext,
    getProfileOverviewContext,
} from "@/features/profile/server/profile-overview-service";
import { getProfilePinnedRecords } from "@/features/profile/server/profile-pinned-service";
import { getPublicProfilePlays } from "@/features/profile/server/profile-plays-service";
import { getPublicProfileProgress } from "@/features/profile/server/profile-progress-service";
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
        tab: "overview",
        locale,
        t,
    });
}

export default async function ProfilePage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { id: rawId } = await params;
    const parsedId = profileIdSchema.safeParse(rawId);
    if (!parsedId.success) notFound();
    const id = parsedId.data;

    const [profileData, session, query] = await Promise.all([
        getCachedProfileData(id),
        getSession(),
        searchParams,
    ]);

    if (!profileData) notFound();

    const isOwner = session.id === profileData.user.id;
    const mode = query.mode === "recital" ? "recital" : "basic";
    // 점수 비공개(2026-09-18 S3) — 본인이 아니면 점수 · 기록을 아예 불러오지 않고, 넘기는 값에서도 지운다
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
    const [
        overview,
        initialBest,
        initialRecent,
        initialProgress,
        stats,
        pinned,
        header,
    ] = await Promise.all([
        getProfileOverviewContext(id),
        // 플레이 활동을 숨겨도 달성일은 본인에게 보인다
        getPublicProfilePlays(
            id,
            {
                kind: "best",
                mode,
                metric: "grade",
                offset: 0,
                limit: 5,
            },
            { owner: isOwner }
        ),
        // 본인에게는 숨긴 최근 플레이도 보인다(2026-09-26 P1)
        getPublicProfilePlays(
            id,
            {
                kind: "recent",
                mode: "basic",
                metric: "grade",
                offset: 0,
                limit: 5,
            },
            { owner: isOwner }
        ),
        getPublicProfileProgress(
            id,
            {
                mode,
                metric: "grade",
                range: "90",
            },
            { owner: isOwner }
        ),
        getProfileStats(id),
        getProfilePinnedRecords(id, mode, { owner: isOwner }),
        // 폰 개요 탭의 수치 띠 면(레이팅 순위) — 머리와 같은 값, 동기화 상태는 쓰지 않아 남의 보기와 같게 부른다
        getProfileHeaderContext(id, false, profileData.user.country),
    ]);

    return (
        <PublicProfilePage
            user={
                isOwner
                    ? profileData.user
                    : hideProfileActivity(profileData.user)
            }
            initialProgress={initialProgress}
            isOwner={isOwner}
            overview={overview}
            initialBest={initialBest}
            initialRecent={initialRecent}
            levels={stats.levels}
            pinned={pinned}
            standings={header.ratingStandings}
            recentOnlyMe={isOwner && profileData.user.hide_play_activity}
        />
    );
}
