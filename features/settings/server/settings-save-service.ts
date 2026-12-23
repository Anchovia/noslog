import "server-only";

import { Prisma } from "@prisma/client";
import { updateTag } from "next/cache";

import { setAchievementShowcase } from "@/features/achievements/server/achievement-service";
import { enqueueRecordsInvalidationForUser } from "@/features/partner/server/oauth-grant-service";
import { pinnedRecordsValueSchema } from "@/features/profile/schemas/pinned-record-schema";
import { setPinnedRecords } from "@/features/profile/server/profile-pinned-service";
import type {
    SettingsPrivacyValues,
    SettingsProfileValues,
} from "@/features/settings/schemas/settings-schema";
import {
    createSettingsProfileSchema,
    settingsPrivacyInput,
    settingsPrivacySchema,
    settingsProfileInput,
} from "@/features/settings/schemas/settings-schema";
import type { ActionResult } from "@/lib/actions/result";
import { actionValidationFailure } from "@/lib/actions/validation";
import { deleteBlobIfOwned, isValidImageBlob } from "@/lib/blob";
import { CACHE_TAGS, getUserProfileTag } from "@/lib/cache-tags";
import db from "@/lib/db";
import { getServerI18n } from "@/lib/i18n/server";
import { logServerError } from "@/lib/observability/server";
import getSession from "@/lib/session";
import { claimUploadTokenQuota } from "@/lib/upload-rate-limit";

/**
 * 바뀐 값이 들어 있는 캐시만 비웁니다. 본인 프로필은 늘 비웁니다.
 * ranking은 랭킹, 악곡 랭킹, 점수 분포 줄에 나오는 닉네임, 아바타, 국가, 점수 비공개입니다.
 * positions는 다른 사람 프로필의 순위 숫자입니다. 점수 비공개나 국가가 바뀌면 남의 (국가) 순위가 한 칸 움직입니다.
 * arcade는 선호 오락실(오락실 공개 정보)입니다.
 */
function refreshPublicIdentity(
    userId: number,
    changed: { ranking: boolean; positions: boolean; arcade: boolean }
) {
    updateTag(getUserProfileTag(userId));
    if (changed.ranking) {
        updateTag(CACHE_TAGS.userRankings);
        updateTag(CACHE_TAGS.chartRankings);
    }
    if (changed.positions) updateTag(CACHE_TAGS.userProfiles);
    if (changed.arcade) updateTag(CACHE_TAGS.arcades);
}

export async function saveSettingsProfile(
    formData: FormData
): Promise<
    ActionResult<{ values: SettingsProfileValues }, keyof SettingsProfileValues>
> {
    const { t } = await getServerI18n();
    const session = await getSession();
    if (!session.id || !session.profileCompleted)
        return { success: false, message: t("settings.loginRequired") };
    const parsed = createSettingsProfileSchema(t).safeParse(
        settingsProfileInput(formData)
    );
    if (!parsed.success)
        return actionValidationFailure(parsed.error, {
            message: t("settings.checkInput"),
            alwaysIncludeFieldErrors: true,
        });
    const values = parsed.data;
    if (!(await claimUploadTokenQuota(session.id, "settings-save")).allowed)
        return { success: false, message: t("common.tooManyRequests") };
    const current = await db.user.findUnique({
        where: { id: session.id },
        select: {
            username: true,
            country: true,
            avatar: true,
            preferredArcadeId: true,
        },
    });
    if (!current)
        return { success: false, message: t("settings.userNotFound") };
    const avatarChanged = values.avatar !== (current.avatar ?? "");
    if (
        avatarChanged &&
        values.avatar &&
        !(await isValidImageBlob(
            values.avatar,
            `avatars/${session.id}/profile`
        ))
    ) {
        return {
            success: false,
            message: t("settings.invalidAvatarUrl"),
            fieldErrors: { avatar: [t("settings.invalidAvatarUrl")] },
        };
    }
    const preferredId = values.preferredArcadeId
        ? Number(values.preferredArcadeId)
        : null;
    if (preferredId !== null && preferredId !== current.preferredArcadeId) {
        const arcade = await db.arcade.findFirst({
            where: { id: preferredId, isActive: true },
            select: { id: true },
        });
        if (!arcade)
            return {
                success: false,
                message: t("settings.arcadeNotFound"),
                fieldErrors: {
                    preferredArcadeId: [t("settings.arcadeNotFound")],
                },
            };
    }
    // 업적 진열은 얻은 업적 3개까지만 받습니다. 잘못된 값이면 프로필도 저장하지 않습니다.
    const showcaseKeys =
        values.achievementShowcase === undefined
            ? null
            : values.achievementShowcase.split(",").filter(Boolean);
    try {
        if (showcaseKeys) {
            const showcase = await setAchievementShowcase(
                session.id,
                showcaseKeys
            );
            if (showcase.status !== "ok")
                return {
                    success: false,
                    message: t("achievement.pin.failed"),
                    fieldErrors: {
                        achievementShowcase: [t("achievement.pin.failed")],
                    },
                };
        }
        // 고정 기록은 점수가 있는 채보만 받습니다. 잘못된 값이면 프로필도 저장하지 않습니다.
        for (const mode of ["basic", "recital"] as const) {
            const field =
                mode === "basic"
                    ? "pinnedRecordsBasic"
                    : "pinnedRecordsRecital";
            const value = values[field];
            if (value === undefined) continue;
            const pinned = await setPinnedRecords(
                session.id,
                mode,
                pinnedRecordsValueSchema.parse(value)
            );
            if (pinned.status !== "ok")
                return {
                    success: false,
                    message: t("profile.pinned.failed"),
                    fieldErrors: {
                        [field]: [t("profile.pinned.failed")],
                    },
                };
        }
        await db.user.update({
            where: { id: session.id, avatar: current.avatar },
            data: {
                username: values.username,
                country: values.country,
                preferredArcadeId: preferredId,
                ...(avatarChanged
                    ? {
                          avatar: values.avatar || null,
                          avatarUserManaged: true,
                      }
                    : {}),
            },
        });
    } catch (error) {
        // 실패한 뒤에도 단계에 올린 업로드를 남겨 다시 시도할 수 있게 합니다. 여기서 지우면
        // 동시에 저장한 쪽에서 이긴 업로드까지 지울 수 있습니다.
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            return {
                success: false,
                message: t("settings.nicknameTaken"),
                fieldErrors: { username: [t("settings.nicknameTaken")] },
            };
        }
        logServerError(error, {
            event: "settings.profile.save.failed",
            routePath: "/settings",
            routeType: "action",
        });
        return { success: false, message: t("settings.saveError") };
    }
    refreshPublicIdentity(session.id, {
        ranking:
            avatarChanged ||
            values.username !== current.username ||
            values.country !== current.country,
        positions: values.country !== current.country,
        arcade: preferredId !== current.preferredArcadeId,
    });
    if (avatarChanged) await deleteBlobIfOwned(current.avatar);
    return { success: true, message: t("settings.saved"), values };
}

export async function saveSettingsPrivacy(
    formData: FormData
): Promise<ActionResult<{ values: SettingsPrivacyValues }>> {
    const { t } = await getServerI18n();
    const session = await getSession();
    if (!session.id || !session.profileCompleted)
        return { success: false, message: t("settings.loginRequired") };
    const parsed = settingsPrivacySchema.safeParse(
        settingsPrivacyInput(formData)
    );
    if (!parsed.success)
        return { success: false, message: t("settings.checkInput") };
    const values = parsed.data;
    const userId = session.id;
    if (!(await claimUploadTokenQuota(userId, "settings-save")).allowed)
        return { success: false, message: t("common.tooManyRequests") };
    let scoresVisibilityChanged: boolean;
    try {
        scoresVisibilityChanged = await db.$transaction(async (tx) => {
            const current = await tx.user.findUnique({
                where: { id: userId },
                select: {
                    hidePlayScores: true,
                    hidePlayActivity: true,
                    translationConsentAt: true,
                },
            });
            await tx.user.update({
                where: { id: userId },
                data: {
                    hideNostalgiaName: !values.showNostalgiaName,
                    hideDiscordName: !values.showDiscordIdentity,
                    hidePreferredArcade: !values.showPreferredArcade,
                    hidePlayCount: !values.showPlayCount,
                    hidePlayActivity: !values.showPlayActivity,
                    hidePlayScores: !values.showPlayScores,
                    // 처음 동의한 시각을 남깁니다. 다시 저장해도 바꾸지 않습니다.
                    translationConsentAt: values.allowTranslation
                        ? (current?.translationConsentAt ?? new Date())
                        : null,
                },
            });
            // 동의를 거두면 만들어 둔 번역도 지웁니다. 남은 번역문이 보이면 철회가 화면에 드러나지 않습니다.
            if (current?.translationConsentAt && !values.allowTranslation) {
                await tx.communityChartEvaluation.updateMany({
                    where: { userId },
                    data: { opinionTranslations: Prisma.DbNull },
                });
                await tx.communityOpinionReply.updateMany({
                    where: { userId },
                    data: { translations: Prisma.DbNull },
                });
            }
            // 파트너가 이미 받아 간 기록도 거둬야 하므로 공개와 비공개로 바뀔 때 무효화를 알립니다.
            if (
                (current?.hidePlayScores === false && !values.showPlayScores) ||
                (current?.hidePlayActivity === false &&
                    !values.showPlayActivity)
            ) {
                await enqueueRecordsInvalidationForUser(tx, userId);
            }
            return current?.hidePlayScores !== !values.showPlayScores;
        });
    } catch (error) {
        logServerError(error, {
            event: "settings.privacy.save.failed",
            routePath: "/settings",
            routeType: "action",
        });
        return { success: false, message: t("settings.privacySaveError") };
    }
    // 랭킹 줄에 영향을 주는 것은 점수 비공개뿐입니다. 나머지 스위치는 본인 프로필에만 영향이 있습니다.
    refreshPublicIdentity(userId, {
        ranking: scoresVisibilityChanged,
        positions: scoresVisibilityChanged,
        arcade: false,
    });
    if (scoresVisibilityChanged) updateTag(CACHE_TAGS.patternPopulation);
    return { success: true, message: t("settings.saved"), values };
}
