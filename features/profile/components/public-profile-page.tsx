"use client";

import { useSearchParams } from "next/navigation";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import ButtonLink from "@/components/ui/button-link";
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
    /** 점수 비공개 플레이어를 남이 볼 때 — 점수 · 기록 없이 잠금 한 줄(2026-09-18 S3) */
    scoresHidden?: boolean;
    overview: ProfileOverviewContext | null;
    initialBest: ProfileListPayload | null;
    initialRecent: ProfileListPayload | null;
    initialProgress: ProfileProgressPayload | null;
    /** 레벨별 달성 요약(옆 열, 2026-09-26 R2) */
    levels?: readonly ProfileLevelRow[];
    pinned?: ProfilePinnedRecords | null;
    /** 숨긴 최근 플레이를 본인이 볼 때(2026-09-26 P1) */
    recentOnlyMe?: boolean;
    /** 폰 개요 탭의 수치 띠 면에 쓰는 모드별 레이팅 순위. 개요 탭만 넘긴다 */
    standings?: ProfileHeaderContext["ratingStandings"];
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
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
            {/* 기여는 점수 비공개와 별개로 보인다(2026-09-24) */}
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
                <div className="nl-profile-empty">
                    <StatusMessage title={t("profile.noSyncedRecords")} />
                    {isOwner ? (
                        <ButtonLink
                            href={href("/bookmarklet")}
                            variant="primary"
                        >
                            {t("sync.title")}
                        </ButtonLink>
                    ) : null}
                </div>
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
            {pinned ? <ProfilePinned pinned={pinned} /> : null}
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
