import "server-only";

import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

import { syncDiscordAvatar } from "@/features/users/server/discord-avatar";
import {
    createDiscordUser,
    findUserByDiscordId,
    getDiscordLinkingUser,
    updateDiscordIdentity,
} from "@/features/users/server/user-data";
import { getSafeAuthReturnPath } from "@/lib/auth-return-path";
import { deleteBlobIfOwned } from "@/lib/blob";
import { CACHE_TAGS, getUserProfileTag } from "@/lib/cache-tags";
import { serverEnv } from "@/lib/env/server";
import { isLocale, type Locale, localizePath } from "@/lib/i18n/routing";
import { logSecurityEvent } from "@/lib/observability/server";
import { hasRecentDiscordVerification } from "@/lib/recent-discord-verification";
import getSession from "@/lib/session";

const DISCORD_TIMEOUT_MS = 10_000;

interface DiscordTokenResponse {
    access_token?: string;
}

interface DiscordUserResponse {
    id: string;
    username: string;
    global_name: string | null;
    avatar: string | null;
    mfa_enabled?: boolean;
}

type DiscordSession = Awaited<ReturnType<typeof getSession>>;
type DiscordLinkingUser = NonNullable<
    Awaited<ReturnType<typeof getDiscordLinkingUser>>
>;
type LinkedUser = Awaited<ReturnType<typeof findUserByDiscordId>>;

interface DiscordFlow {
    request: NextRequest;
    session: DiscordSession;
    mode: DiscordSession["discordOAuthMode"];
    returnTo: string;
    errorResponse: (error: string) => NextResponse;
}

interface DiscordIdentity {
    discordUser: DiscordUserResponse;
    discordName: string;
    mfaEnabled: boolean;
}

function errorRedirect(
    request: NextRequest,
    error: string,
    isLinking: boolean,
    returnTo: string = "/",
    locale?: Locale
) {
    const url = new URL(
        isLinking
            ? "/profile/settings"
            : locale
              ? localizePath("/login", locale)
              : "/login",
        request.url
    );
    url.searchParams.set(isLinking ? "discordError" : "error", error);
    if (!isLinking && returnTo !== "/")
        url.searchParams.set("returnTo", returnTo);
    return NextResponse.redirect(url);
}

async function fetchDiscordUser(
    code: string,
    clientId: string,
    clientSecret: string,
    redirectUri: string
): Promise<{ error: string } | { discordUser: DiscordUserResponse }> {
    const tokenResponse = await fetch(
        "https://discord.com/api/v10/oauth2/token",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
                grant_type: "authorization_code",
                code,
                client_id: clientId,
                client_secret: clientSecret,
                redirect_uri: redirectUri,
            }),
            cache: "no-store",
            signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS),
        }
    );
    if (!tokenResponse.ok) {
        return { error: "token_exchange" };
    }

    const token = (await tokenResponse.json()) as DiscordTokenResponse;
    if (!token.access_token) {
        return { error: "token_exchange" };
    }

    const userResponse = await fetch("https://discord.com/api/v10/users/@me", {
        headers: { Authorization: `Bearer ${token.access_token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS),
    });
    if (!userResponse.ok) {
        return { error: "profile_fetch" };
    }

    const discordUser = (await userResponse.json()) as DiscordUserResponse;
    if (!discordUser.id || !discordUser.username) {
        return { error: "profile_fetch" };
    }
    return { discordUser };
}

async function completeAdminVerification(
    flow: DiscordFlow,
    currentUser: DiscordLinkingUser,
    { discordUser, mfaEnabled }: DiscordIdentity
) {
    const { request, session, mode, errorResponse } = flow;
    session.discordMfaEnabled = mfaEnabled;
    if (!session.discordMfaEnabled) {
        await session.save();
        return errorResponse("admin_mfa_required");
    }
    session.adminVerification = {
        userId: currentUser.id,
        discordId: discordUser.id,
        verifiedAt: Date.now(),
    };
    await session.save();
    logSecurityEvent({
        event: "auth.discord.succeeded",
        actorUserId: currentUser.id,
        mode,
    });
    return NextResponse.redirect(new URL("/admin/users", request.url));
}

async function completeDeleteVerification(
    flow: DiscordFlow,
    currentUser: DiscordLinkingUser,
    { discordUser, mfaEnabled }: DiscordIdentity
) {
    const { request, session, returnTo } = flow;
    session.discordMfaEnabled = mfaEnabled;
    session.deletionVerification = {
        userId: currentUser.id,
        discordId: discordUser.id,
        verifiedAt: Date.now(),
    };
    await session.save();
    const destination = new URL(returnTo, request.url);
    destination.searchParams.set("discordResult", "delete");
    return NextResponse.redirect(destination);
}

async function linkToCurrentUser(
    flow: DiscordFlow,
    currentUser: DiscordLinkingUser,
    linkedUser: LinkedUser,
    { discordUser, discordName, mfaEnabled }: DiscordIdentity
) {
    const { request, session, mode, returnTo, errorResponse } = flow;
    if (linkedUser && linkedUser.id !== currentUser.id) {
        return errorResponse("already_linked");
    }
    // 재확인은 연결된 Discord로 하므로, 훔친 쿠키로 자기 Discord를 연결하면 재확인이 뚫립니다.
    if (
        currentUser.role === "admin" &&
        currentUser.discordId !== discordUser.id
    ) {
        return errorResponse("admin_discord_locked");
    }
    // 훔친 쿠키만으로 로그인 계정을 가져가지 못하게, 다른 계정으로 바꾸려면 지금 연결된 계정의 재확인이 있어야 합니다.
    let changeVerified = false;
    if (currentUser.discordId && currentUser.discordId !== discordUser.id) {
        const verified = hasRecentDiscordVerification(
            session.discordChangeVerification,
            currentUser.id,
            currentUser.discordId
        );
        delete session.discordChangeVerification;
        if (!verified) {
            await session.save();
            return errorResponse("change_verification_required");
        }
    } else if (mode === "change" && currentUser.role !== "admin") {
        session.discordChangeVerification = {
            userId: currentUser.id,
            discordId: discordUser.id,
            verifiedAt: Date.now(),
        };
        changeVerified = true;
    }
    session.discordMfaEnabled = mfaEnabled;

    const avatar =
        mode === "refresh"
            ? currentUser.avatar
            : await syncDiscordAvatar(currentUser, discordUser);
    await updateDiscordIdentity(currentUser.id, {
        ...(mode === "refresh" ? {} : { discordId: discordUser.id }),
        discordName: discordName,
        discordUsername: discordUser.username,
        ...(mode === "refresh" ? {} : { avatar }),
    });
    if (avatar !== currentUser.avatar)
        await deleteBlobIfOwned(currentUser.avatar);
    // 이름과 아바타는 랭킹 줄과 악곡 순위 줄에도 나옵니다(설정 저장과 같게 처리합니다)
    revalidateTag(getUserProfileTag(currentUser.id), "max");
    revalidateTag(CACHE_TAGS.userRankings, "max");
    revalidateTag(CACHE_TAGS.chartRankings, "max");
    await session.save();
    logSecurityEvent({
        event: "auth.discord.succeeded",
        actorUserId: currentUser.id,
        mode,
    });
    if (currentUser.role === "admin" && !session.discordMfaEnabled)
        return errorResponse("admin_mfa_required");
    const destination = new URL(returnTo, request.url);
    if (mode)
        destination.searchParams.set(
            "discordResult",
            changeVerified ? "change_verified" : mode
        );
    return NextResponse.redirect(destination);
}

async function signInWithDiscord(
    flow: DiscordFlow,
    linkedUser: LinkedUser,
    { discordUser, discordName, mfaEnabled }: DiscordIdentity
) {
    const { request, session, returnTo } = flow;
    // 다시 로그인할 때 값이 그대로면 쓰지 않습니다. 랭킹 줄에 나오는 아바타가 바뀐 경우만 랭킹을 비웁니다.
    const linkedValues = linkedUser
        ? {
              discordName: linkedUser.discordName ?? discordName,
              discordUsername:
                  linkedUser.discordUsername ?? discordUser.username,
              avatar: await syncDiscordAvatar(linkedUser, discordUser),
          }
        : null;
    const linkedChanged =
        linkedUser !== null &&
        linkedValues !== null &&
        (linkedValues.discordName !== linkedUser.discordName ||
            linkedValues.discordUsername !== linkedUser.discordUsername ||
            linkedValues.avatar !== linkedUser.avatar);
    const user = linkedUser
        ? linkedChanged
            ? await updateDiscordIdentity(linkedUser.id, linkedValues!)
            : {
                  id: linkedUser.id,
                  locale: linkedUser.locale,
                  role: linkedUser.role,
                  sessionVersion: linkedUser.sessionVersion,
              }
        : await createDiscordUser({
              discordId: discordUser.id,
              discordName: discordName,
              discordUsername: discordUser.username,
          });
    // 저장 경로에 회원 번호가 들어가므로 새 계정은 만든 뒤에 사진을 복사합니다.
    if (!linkedUser) {
        const avatar = await syncDiscordAvatar(
            { id: user.id, avatar: null, avatarUserManaged: false },
            discordUser
        );
        if (avatar) await updateDiscordIdentity(user.id, { avatar });
    }
    const profileCompleted = Boolean(linkedUser?.profileCompletedAt);

    // 새 계정은 그 id로 캐시된 없는 프로필을 비웁니다.
    if (linkedChanged || !linkedUser)
        revalidateTag(getUserProfileTag(user.id), "max");
    if (linkedChanged && linkedValues?.avatar !== linkedUser?.avatar) {
        await deleteBlobIfOwned(linkedUser.avatar);
        revalidateTag(CACHE_TAGS.userRankings, "max");
        revalidateTag(CACHE_TAGS.chartRankings, "max");
    }
    session.id = user.id;
    session.authenticatedAt = Date.now();
    session.discordMfaEnabled = mfaEnabled;
    session.role = user.role;
    session.sessionVersion = user.sessionVersion;
    session.profileCompleted = profileCompleted;
    if (!profileCompleted) session.onboardingReturnTo = returnTo;
    if (profileCompleted && isLocale(user.locale)) {
        session.locale = user.locale;
    }
    await session.save();
    logSecurityEvent({
        event: "auth.discord.succeeded",
        actorUserId: user.id,
    });
    if (
        user.role === "admin" &&
        !session.discordMfaEnabled &&
        profileCompleted
    ) {
        logSecurityEvent({
            event: "auth.discord.admin-mfa-denied",
            actorUserId: user.id,
        });
        const settings = new URL("/profile/settings", request.url);
        settings.searchParams.set("discordError", "admin_mfa_required");
        return NextResponse.redirect(settings);
    }
    return NextResponse.redirect(
        new URL(
            profileCompleted
                ? returnTo
                : session.locale
                  ? localizePath("/onboarding", session.locale)
                  : "/onboarding",
            request.url
        )
    );
}

export async function completeDiscordOAuth(request: NextRequest) {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    const session = await getSession({ allowIncompleteProfile: true });
    const currentUser = session.id
        ? await getDiscordLinkingUser(session.id)
        : null;
    if (session.id && !currentUser) {
        delete session.id;
        delete session.profileCompleted;
        delete session.locale;
    }
    const isLinking = Boolean(currentUser);
    const expectedState = session.discordOAuthState;
    const mode = session.discordOAuthMode;
    const initiatingUserId = session.discordOAuthUserId;
    const returnTo = getSafeAuthReturnPath(session.discordOAuthReturnTo) ?? "/";
    const errorResponse = (error: string) => {
        logSecurityEvent({
            event: "auth.discord.failed",
            actorUserId: currentUser?.id,
            mode,
            reason: error,
        });
        // 복귀 주소 검사는 /admin을 받지 않아, 관리자 재확인 실패는 안내가 보이는 연결 설정으로 보냅니다.
        if (mode && mode !== "admin") {
            const url = new URL(returnTo, request.url);
            url.searchParams.set("discordError", error);
            return NextResponse.redirect(url);
        }
        return errorRedirect(
            request,
            error,
            isLinking,
            returnTo,
            session.locale
        );
    };

    // state가 맞을 때만 진행 값을 지웁니다. 다른 사이트가 이 주소를 열게 해 진행 중인 인증을 끊지 못합니다.
    if (!state || !expectedState || state !== expectedState) {
        return errorResponse("invalid_state");
    }
    delete session.discordOAuthState;
    delete session.discordOAuthReturnTo;
    delete session.discordOAuthMode;
    delete session.discordOAuthUserId;
    await session.save();

    if (mode && (!currentUser || currentUser.id !== initiatingUserId))
        return errorResponse("session_expired");
    if (request.nextUrl.searchParams.get("error") === "access_denied")
        return errorResponse("cancelled");
    if (!code) return errorResponse("invalid_state");

    const clientId = serverEnv.DISCORD_CLIENT_ID;
    const clientSecret = serverEnv.DISCORD_CLIENT_SECRET;
    const redirectUri = serverEnv.DISCORD_REDIRECT_URI;
    if (!clientId || !clientSecret || !redirectUri) {
        return errorResponse("oauth_config");
    }

    const flow: DiscordFlow = {
        request,
        session,
        mode,
        returnTo,
        errorResponse,
    };

    try {
        const profile = await fetchDiscordUser(
            code,
            clientId,
            clientSecret,
            redirectUri
        );
        if ("error" in profile) return errorResponse(profile.error);
        const { discordUser } = profile;

        const discordName = discordUser.global_name ?? discordUser.username;
        if (
            (mode === "refresh" || mode === "delete" || mode === "admin") &&
            currentUser?.discordId !== discordUser.id
        )
            return errorResponse("identity_mismatch");
        // 2단계 값은 이 인증을 계정의 것으로 받아들인 자리에서만 세션에 넣습니다. 연결을 거절한 다른 Discord 계정의 값이 남으면 그 값으로 관리자 판정을 지납니다.
        const identity: DiscordIdentity = {
            discordUser,
            discordName,
            mfaEnabled: discordUser.mfa_enabled === true,
        };
        if (mode === "admin" && currentUser)
            return await completeAdminVerification(flow, currentUser, identity);
        if (mode === "delete" && currentUser)
            return await completeDeleteVerification(
                flow,
                currentUser,
                identity
            );
        const linkedUser = await findUserByDiscordId(discordUser.id);

        if (currentUser)
            return await linkToCurrentUser(
                flow,
                currentUser,
                linkedUser,
                identity
            );
        return await signInWithDiscord(flow, linkedUser, identity);
    } catch {
        return errorResponse("account_update");
    }
}
