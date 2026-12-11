import "server-only";

import type { Prisma } from "@prisma/client";

import db from "@/lib/db";

// 라우트(로그인, 연동, 관리자 확인)가 쓰는 User 읽기와 쓰기입니다. 라우트에서 옮겼습니다.

/** 권한 확인용 역할입니다. 관리자 전용 라우트와 통계 제외에 씁니다. */
export function getUserRole(userId: number) {
    return db.user.findUnique({
        where: { id: userId },
        select: { role: true },
    });
}

/** 연동 토큰 판(무효화 확인)과 역할입니다. 자켓 수집 라우트가 씁니다. */
export function getUserSyncAuth(userId: number) {
    return db.user.findUnique({
        where: { id: userId },
        select: { syncTokenVersion: true, role: true },
    });
}

/** 온보딩을 마쳤는지 나타냅니다. */
export function getProfileCompletedAt(userId: number) {
    return db.user.findUnique({
        where: { id: userId },
        select: { profileCompletedAt: true },
    });
}

/** Discord 연동을 시작한 로그인 사용자입니다. */
export function getDiscordLinkingUser(userId: number) {
    return db.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            discordId: true,
            avatar: true,
            avatarUserManaged: true,
            role: true,
        },
    });
}

/** 이 Discord 계정에 이미 이어진 사용자입니다. */
export function findUserByDiscordId(discordId: string) {
    return db.user.findUnique({
        where: { discordId },
        select: {
            id: true,
            avatar: true,
            avatarUserManaged: true,
            discordName: true,
            discordUsername: true,
            profileCompletedAt: true,
            locale: true,
            role: true,
            sessionVersion: true,
        },
    });
}

/** Discord 이름, 아바타, 연동 id를 저장하고 세션에 넣을 값을 돌려줍니다. */
export function updateDiscordIdentity(
    userId: number,
    data: Pick<
        Prisma.UserUpdateInput,
        "discordId" | "discordName" | "discordUsername" | "avatar"
    >
) {
    return db.user.update({
        where: { id: userId },
        data,
        select: { id: true, locale: true, role: true, sessionVersion: true },
    });
}

/** Discord로 처음 들어온 사용자입니다. */
export function createDiscordUser(data: {
    discordId: string;
    discordName: string | null;
    discordUsername: string;
}) {
    return db.user.create({
        data,
        select: { id: true, locale: true, role: true, sessionVersion: true },
    });
}
