"use client";

import { useSearchParams } from "next/navigation";

import { useTranslations } from "@/components/i18n/locale-provider";
import { StatusMessage } from "@/components/ui/status-message";
import { summarizeAchievements } from "@/features/achievements/achievement-definitions";
import ProfileAchievements from "@/features/achievements/components/profile-achievements";
import ProfileContribution from "@/features/contributions/components/profile-contribution";
import type { ProfileLevelRow } from "@/features/profile/schemas/profile-stats-schema";
import type {
    ProfileListPayload,
    ProfileMode,
    ProfileProgressPayload,
} from "@/features/profile/schemas/public-profile-schema";
import type {
    ProfileHeaderContext,
    ProfileOverviewContext,
} from "@/features/profile/server/profile-overview-service";
import type { ProfilePinnedRecords } from "@/features/profile/server/profile-pinned-service";
import type { ProfileUser } from "@/features/profile/types/profile";

import { ProfileHeadline } from "./profile-identity";
import ProfileLevels from "./profile-levels";
import ProfilePinned from "./profile-pinned";
import ProfilePlaysList from "./profile-plays-list";
import ProfileProgress from "./profile-progress";
import ProfileSyncEmpty from "./profile-sync-empty";

export default function PublicProfilePage({
    user,
    isOwner,
    overview,
    initialBest,
    initialRecent,
    initialProgress,
    levels = [],
    pinned = null,
    recentOnlyMe = false,
    scoresHidden = false,
    standings,
}: {
    user: ProfileUser;
    isOwner: boolean;
    /** 점수 비공개 플레이어를 남이 볼 때입니다. 점수와 기록 없이 잠금 한 줄만 보입니다. */
    scoresHidden?: boolean;
    overview: ProfileOverviewContext | null;
    initialBest: ProfileListPayload | null;
    initialRecent: ProfileListPayload | null;
    initialProgress: ProfileProgressPayload | null;
    /** 레벨별 달성 요약입니다(옆 열) */
    levels?: readonly ProfileLevelRow[];
    pinned?: ProfilePinnedRecords | null;
    /** 숨긴 최근 플레이를 본인이 볼 때입니다. */
    recentOnlyMe?: boolean;
    /** 폰 개요 탭의 수치 띠 면에 쓰는 모드별 레이팅 순위입니다. 개요 탭만 넘깁니다. */
    standings?: ProfileHeaderContext["ratingStandings"];
}) {
    const t = useTranslations();
    const params = useSearchParams();
    const achievements = user.achievements
        ? summarizeAchievements(user.achievements, Boolean(scoresHidden))
        : null;
    const side = (
        <>
            {achievements ? (
                <ProfileAchievements
                    userId={user.id}
                    summary={achievements}
                    isOwner={isOwner}
                />
            ) : null}
            {/* 기여는 점수 비공개와 별개로 보입니다. */}
            <ProfileContribution totals={user.contribution} isOwner={isOwner} />
        </>
    );
    if (scoresHidden || !overview)
        return (
            <div className="nl-profile-body nl-profile-body--single">
                <div className="nl-profile-empty">
                    <StatusMessage
                        title={t("profile.scoresPrivate")}
                        description={t("profile.scoresPrivateBody")}
                    />
                </div>
                {side}
            </div>
        );
    const mode: ProfileMode =
        params.get("mode") === "recital" ? "recital" : "basic";
    const hasRecords = Boolean(
        overview.hasRecords ||
        user.grade_basic ||
        user.grade_recital ||
        initialBest?.items.length ||
        initialRecent?.items.length
    );
    if (!hasRecords)
        return (
            <div className="nl-profile-body nl-profile-body--single">
                <ProfileSyncEmpty isOwner={isOwner} />
                {side}
            </div>
        );
    return (
        <div className="nl-profile-body">
            {standings && (user.grade_basic || user.grade_recital) ? (
                <section className="nl-profile-section nl-profile-headline-face">
                    <ProfileHeadline
                        user={user}
                        standings={standings}
                        mode={mode}
                    />
                </section>
            ) : null}
            {pinned ? (
                <ProfilePinned pinned={pinned} isOwner={isOwner} />
            ) : null}
            <div className="nl-profile-main">
                <ProfileProgress
                    userId={user.id}
                    mode={mode}
                    initialData={initialProgress}
                />
                <ProfilePlaysList
                    userId={user.id}
                    kind="best"
                    mode={mode}
                    initialData={initialBest}
                />
                {initialRecent?.status !== "hidden" ? (
                    <ProfilePlaysList
                        userId={user.id}
                        kind="recent"
                        mode="basic"
                        initialData={initialRecent}
                        onlyMe={recentOnlyMe}
                    />
                ) : null}
            </div>
            <div className="nl-profile-side">
                <ProfileLevels
                    userId={user.id}
                    levels={levels}
                    variant="summary"
                />
                {side}
            </div>
        </div>
    );
}
