import "server-only";

import type { Prisma } from "@prisma/client";
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { cache } from "react";

import db from "@/lib/db";
import { serverEnv } from "@/lib/env/server";
import type { Locale } from "@/lib/i18n/routing";

interface SessionContent {
    id?: number;
    profileCompleted?: boolean;
    locale?: Locale;
    /** 통계에서 운영자 방문을 빼는 데만 씁니다. 권한 확인은 늘 DB로 합니다. 로그인 때 채우고 바뀐 역할은 다시 로그인하면 반영됩니다. */
    role?: string;
    discordOAuthState?: string;
    discordOAuthReturnTo?: string;
    discordOAuthMode?: "refresh" | "change" | "delete" | "admin";
    discordOAuthUserId?: number;
    deletionVerification?: {
        userId: number;
        discordId: string;
        verifiedAt: number;
    };
    /** 역할 변경과 동기화 토큰 초기화 앞의 Discord 재확인입니다. 탈퇴 재확인으로 관리자 작업이 열리지 않게 칸을 나눕니다. */
    adminVerification?: {
        userId: number;
        discordId: string;
        verifiedAt: number;
    };
    /** 로그인 Discord 계정을 바꾸기 앞의 재확인입니다. 지금 연결된 계정으로 먼저 인증해야 다른 계정으로 바꿀 수 있습니다. */
    discordChangeVerification?: {
        userId: number;
        discordId: string;
        verifiedAt: number;
    };
    /** User.sessionVersion과 다르면 로그아웃으로 칩니다. 이 칸이 생기기 전의 쿠키는 0으로 봅니다. */
    sessionVersion?: number;
    /** 마지막 Discord 인증 때 받은 mfa_enabled입니다. true가 아니면 관리자 권한을 주지 않습니다. */
    discordMfaEnabled?: boolean;
    /** 로그인한 때입니다. 쿠키 수명은 저장할 때마다 새로 시작하므로, 이 값으로 로그인부터의 상한을 따로 셉니다. */
    authenticatedAt?: number;
    onboardingReturnTo?: string;
    /** 파트너 OAuth 동의 대기입니다. /oauth/authorize가 검사한 요청을 동의 화면까지 들고 갑니다. */
    oauthAuthorize?: {
        clientId: string;
        redirectUri: string;
        scopes: string[];
        state: string | null;
        codeChallenge: string;
        /** 동의 폼에 실어 보내는 값입니다. 화면에 보인 요청에만 동의하게 합니다. */
        requestId: string;
        createdAt: number;
    };
    /** 뮤즈캣 연결(A 방향) 진행 중에 PKCE verifier, state, 돌아갈 곳(live)을 담습니다. */
    musecatConnect?: {
        state: string;
        verifier: string;
        returnTo: string;
        createdAt: number;
    };
    /** MUSECAT_MODE=mock의 흉내 연결입니다. DB 없이 화면 흐름만 확인합니다. */
    musecatMock?: { username: string; connectedAt: number };
}

const SESSION_TTL_SECONDS = 14 * 24 * 60 * 60;
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function clearLogin(session: SessionContent) {
    delete session.id;
    delete session.profileCompleted;
    delete session.role;
    delete session.discordMfaEnabled;
    delete session.authenticatedAt;
    delete session.adminVerification;
    delete session.deletionVerification;
    delete session.discordChangeVerification;
    delete session.oauthAuthorize;
    delete session.musecatConnect;
    delete session.musecatMock;
    delete session.onboardingReturnTo;
}

/**
 * 권한을 판단하지 않고 언어와 온보딩 이동만 보는 proxy용입니다. 모든 요청에서 DB를 읽지 않게 버전을 비교하지 않습니다.
 * 로그인한 지 상한을 넘긴 세션은 DB 없이 알 수 있어 여기서 로그아웃으로 돌려줍니다.
 */
export async function getUncheckedSession() {
    const session = await getIronSession<SessionContent>(await cookies(), {
        cookieName: "user_session_cookie",
        password: serverEnv.COOKIE_PASSWORD,
        ttl: SESSION_TTL_SECONDS,
        cookieOptions: {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            priority: "high",
        },
    });
    if (session.id) {
        // 로그인한 때가 없는 옛 쿠키는 다음에 저장될 때부터 셉니다. 저장되지 않으면 쿠키 수명으로 끝납니다.
        session.authenticatedAt ??= Date.now();
        if (Date.now() - session.authenticatedAt > SESSION_MAX_AGE_MS)
            clearLogin(session);
    }
    return session;
}

// 요청마다 읽는 로그인 사용자입니다. 셸, 권한, 언어 판단에 쓰는 열만 읽습니다.
// 예전에는 select 없이 User 43열을 모두 읽었습니다. 다른 열이 필요하면 그 화면의 data 함수가 따로 읽습니다.
const SESSION_USER_SELECT = {
    id: true,
    username: true,
    avatar: true,
    role: true,
    locale: true,
    nostalgiaName: true,
    showLocalizedMusicTitle: true,
    preferredArcadeId: true,
    syncTokenVersion: true,
} satisfies Prisma.UserSelect;

// 세션 버전 비교와 사용자 읽기가 같은 행을 씁니다.
const readSessionUser = cache((userId: number) =>
    db.user.findUnique({
        where: { id: userId },
        select: { ...SESSION_USER_SELECT, sessionVersion: true },
    })
);

interface GetSessionOptions {
    /** 가입(약관 동의, 프로필 설정)을 마치기 전의 세션도 로그인으로 받습니다. 가입 흐름과 로그아웃만 씁니다. */
    allowIncompleteProfile?: boolean;
}

/**
 * 세션과 그 세션을 확인하며 읽은 사용자 행을 함께 돌려줍니다. 로그아웃으로 친 세션에는 사용자를 주지 않습니다.
 * 역할을 낮추기 전의 값이므로 lib/user의 getSessionUser만 씁니다.
 */
export async function loadSession(options: GetSessionOptions = {}) {
    const session = await getUncheckedSession();
    if (!session.id) return { session, user: null };

    const row = await readSessionUser(session.id);
    // 서버 컴포넌트에서는 쿠키를 지울 수 없어 이 요청에서만 로그아웃 상태로 돌려줍니다. 쿠키는 다음 저장이나 로그인이 덮어씁니다
    // 탈퇴로 사용자가 없어진 쿠키도 같이 끊습니다.
    if (!row || (session.sessionVersion ?? 0) !== row.sessionVersion) {
        clearLogin(session);
        return { session, user: null };
    }
    if (session.profileCompleted === false && !options.allowIncompleteProfile) {
        delete session.id;
        delete session.role;
        delete session.discordMfaEnabled;
        delete session.adminVerification;
        delete session.deletionVerification;
        delete session.discordChangeVerification;
        delete session.oauthAuthorize;
        delete session.musecatConnect;
        delete session.musecatMock;
        return { session, user: null };
    }
    // 캐시한 행은 다른 호출도 쓰므로 복사본에서 버전을 뗍니다.
    const user: Omit<typeof row, "sessionVersion"> & {
        sessionVersion?: number;
    } = { ...row };
    delete user.sessionVersion;
    return { session, user };
}

/**
 * 로그인 판단의 공용 입구입니다. 서버 액션, Route Handler, 서버 컴포넌트가 모두 이것으로 세션을 읽습니다.
 * 가입을 마치지 않은 세션(Discord 인증만 됨)은 allowIncompleteProfile이 없으면 로그아웃 상태로 돌려줍니다.
 */
export default async function getSession(options: GetSessionOptions = {}) {
    return (await loadSession(options)).session;
}
