import "server-only";

import { getAchievementRecords } from "@/features/achievements/server/achievement-service";
import { getActiveArcades } from "@/features/arcades/server/active-arcades";
import { profileCountrySchema } from "@/features/profile/schemas/profile-settings-schema";
import { getPinnableRecords } from "@/features/profile/server/profile-pinned-service";
import db from "@/lib/db";
import getSession from "@/lib/session";

function findSettingsUser(userId: number) {
    return db.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            username: true,
            avatar: true,
            country: true,
            nostalgiaName: true,
            discordName: true,
            discordUsername: true,
            preferredArcadeId: true,
            preferredArcade: {
                select: {
                    id: true,
                    name: true,
                    isActive: true,
                    publicDetails: {
                        select: { administrativeArea: true },
                    },
                },
            },
            hideNostalgiaName: true,
            hideDiscordName: true,
            hidePreferredArcade: true,
            hidePlayCount: true,
            hidePlayActivity: true,
            hidePlayScores: true,
            translationConsentAt: true,
        },
    });
}

type SettingsUserRow = NonNullable<
    Awaited<ReturnType<typeof findSettingsUser>>
>;

// 개인 정보와 연결 칸이 함께 쓰는 값입니다.
function toAccountFields(user: SettingsUserRow) {
    return {
        discordName: user.discordName ?? user.discordUsername ?? "Discord",
        privacy: {
            showNostalgiaName: !user.hideNostalgiaName,
            showDiscordIdentity: !user.hideDiscordName,
            showPreferredArcade: !user.hidePreferredArcade,
            showPlayCount: !user.hidePlayCount,
            showPlayActivity: !user.hidePlayActivity,
            showPlayScores: !user.hidePlayScores,
            allowTranslation: user.translationConsentAt !== null,
        },
    };
}

/** 개인 정보와 연결 칸은 업적, 고정 기록, 오락실 목록이 필요 없어 사용자 행만 읽습니다. */
export async function getSettingsUserData() {
    const session = await getSession();
    if (!session.id) return null;
    const user = await findSettingsUser(session.id);
    return user && { id: user.id, ...toAccountFields(user) };
}

export async function getSettingsPageData() {
    const session = await getSession();
    if (!session.id) return { user: null, arcades: [] };
    const [user, arcades, achievements, pinned] = await Promise.all([
        findSettingsUser(session.id),
        getActiveArcades(),
        // 프로필 업적 칸에 쓸 얻은 단계, 건 업적, 자동 진열 순서용 달성 인원을 읽습니다.
        getAchievementRecords(session.id),
        // 고정 기록 칸에 쓸 고를 수 있는 기록(점수가 있는 채보)과 지금 고른 값을 읽습니다.
        getPinnableRecords(session.id),
    ]);
    if (!user) return { user: null, arcades: [] };
    return {
        user: {
            id: user.id,
            profile: {
                username: user.username ?? "",
                avatar: user.avatar ?? "",
                country: profileCountrySchema
                    .catch("global")
                    .parse(user.country),
                preferredArcadeId: user.preferredArcadeId?.toString() ?? "",
                achievementShowcase: achievements.pins.join(","),
                pinnedRecordsBasic: pinned.pins.basic.length
                    ? JSON.stringify(pinned.pins.basic)
                    : "",
                pinnedRecordsRecital: pinned.pins.recital.length
                    ? JSON.stringify(pinned.pins.recital)
                    : "",
            },
            achievements,
            pinnableRecords: pinned.records,
            nostalgiaName: user.nostalgiaName,
            preferredArcade: user.preferredArcade && {
                id: user.preferredArcade.id,
                name: user.preferredArcade.name,
                is_active: user.preferredArcade.isActive,
                region:
                    user.preferredArcade.publicDetails?.administrativeArea ??
                    null,
            },
            ...toAccountFields(user),
        },
        arcades,
    };
}

export type SettingsPageData = Awaited<ReturnType<typeof getSettingsPageData>>;
export type SettingsUser = NonNullable<SettingsPageData["user"]>;
