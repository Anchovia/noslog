import "server-only";

import { createHash, randomBytes } from "node:crypto";

import {
    decryptSocialToken,
    encryptSocialToken,
} from "@/features/social/server/social-token-crypto";
import db from "@/lib/db";
import { serverEnv } from "@/lib/env/server";
import { logServerError } from "@/lib/observability/server";

const X_TOKEN_URL = "https://api.x.com/2/oauth2/token";
const X_AUTHORIZE_URL = "https://x.com/i/oauth2/authorize";
const X_ME_URL = "https://api.x.com/2/users/me";
export const X_SCOPES = [
    "tweet.read",
    "tweet.write",
    "users.read",
    "media.write",
    "offline.access",
] as const;
/** 액세스 토큰(2시간)이 이만큼 남았으면 쓰기 전에 갱신합니다. */
const REFRESH_SKEW_MS = 5 * 60 * 1000;
/** 토큰 교환, 계정 확인, 갱신 요청 하나의 시간 상한입니다. */
export const X_TOKEN_TIMEOUT_MS = 10_000;
/** 갱신 트랜잭션을 시작하기까지 기다리는 상한과 트랜잭션(줄 잠금 대기 포함) 전체의 상한입니다. */
export const X_REFRESH_TX_MAX_WAIT_MS = 2_000;
export const X_REFRESH_TX_TIMEOUT_MS = 20_000;
const TOKEN_ROW_ID = 1;
/** 연결하는 동안 state와 PKCE verifier를 두는 쿠키입니다. */
export const X_CONNECT_COOKIE = "noslog-social-x-connect";

const aad = (column: "access" | "refresh") => `social_x|${column}`;

export function isXConfigured() {
    return Boolean(
        serverEnv.X_CLIENT_ID &&
        serverEnv.X_CLIENT_SECRET &&
        serverEnv.X_TOKEN_KEY
    );
}

function clientAuthHeader() {
    const basic = Buffer.from(
        `${serverEnv.X_CLIENT_ID}:${serverEnv.X_CLIENT_SECRET}`
    ).toString("base64");
    return `Basic ${basic}`;
}

interface TokenResponse {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
}

async function requestToken(body: URLSearchParams) {
    const response = await fetch(X_TOKEN_URL, {
        method: "POST",
        headers: {
            Authorization: clientAuthHeader(),
            "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
        signal: AbortSignal.timeout(X_TOKEN_TIMEOUT_MS),
        cache: "no-store",
    });
    const json = (await response
        .json()
        .catch(() => null)) as TokenResponse | null;
    return { status: response.status, json };
}

/** 관리자 연결을 시작합니다. state와 PKCE(S256)를 만들고 X 동의 화면 주소를 돌려줍니다. */
export function createXAuthorization(redirectUri: string) {
    const state = randomBytes(24).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const url = new URL(X_AUTHORIZE_URL);
    url.search = new URLSearchParams({
        response_type: "code",
        client_id: serverEnv.X_CLIENT_ID ?? "",
        redirect_uri: redirectUri,
        scope: X_SCOPES.join(" "),
        state,
        code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
        code_challenge_method: "S256",
    }).toString();
    return { state, verifier, url: url.toString() };
}

async function saveToken(
    token: Required<Pick<TokenResponse, "access_token" | "refresh_token">> &
        TokenResponse,
    xUserId: string,
    fallbackScope: string
) {
    const data = {
        xUserId,
        accessToken: encryptSocialToken(token.access_token, aad("access")),
        refreshToken: encryptSocialToken(token.refresh_token, aad("refresh")),
        expiresAt: new Date(Date.now() + (token.expires_in ?? 7200) * 1000),
        scope: token.scope ?? fallbackScope,
    };
    await db.socialXToken.upsert({
        where: { id: TOKEN_ROW_ID },
        create: { id: TOKEN_ROW_ID, ...data },
        update: data,
    });
}

/** 연결을 끝냅니다. code를 토큰으로 바꾸고 연결한 X 계정 id를 확인해 암호화해 저장합니다. */
export async function completeXConnect({
    code,
    verifier,
    redirectUri,
}: {
    code: string;
    verifier: string;
    redirectUri: string;
}) {
    const token = await requestToken(
        new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri,
            code_verifier: verifier,
            client_id: serverEnv.X_CLIENT_ID ?? "",
        })
    );
    if (
        token.status !== 200 ||
        !token.json?.access_token ||
        !token.json.refresh_token
    ) {
        return { ok: false as const, error: "token_exchange" };
    }
    const me = await fetch(X_ME_URL, {
        headers: { Authorization: `Bearer ${token.json.access_token}` },
        signal: AbortSignal.timeout(X_TOKEN_TIMEOUT_MS),
        cache: "no-store",
    })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null);
    const xUserId = (me as { data?: { id?: unknown } } | null)?.data?.id;
    if (typeof xUserId !== "string" || !xUserId) {
        return { ok: false as const, error: "profile_fetch" };
    }
    await saveToken(
        {
            ...token.json,
            access_token: token.json.access_token,
            refresh_token: token.json.refresh_token,
        },
        xUserId,
        X_SCOPES.join(" ")
    );
    return { ok: true as const };
}

export type XAccess =
    | { ok: true; accessToken: string; xUserId: string }
    | {
          ok: false;
          error: "x_not_configured" | "x_not_connected" | "x_refresh_failed";
      };

/**
 * 쓰기에 쓸 액세스 토큰을 돌려줍니다. 만료가 가까우면 갱신하고 새 토큰 한 벌을 통째로 저장합니다.
 * refresh token이 바뀔 수 있어서(문서에 회전 여부가 없습니다) 응답의 새 값을 늘 저장합니다.
 * 두 실행이 함께 갱신하지 않게 줄을 잠급니다.
 */
export async function getXAccess(): Promise<XAccess> {
    if (!isXConfigured()) return { ok: false, error: "x_not_configured" };
    const current = await db.socialXToken.findUnique({
        where: { id: TOKEN_ROW_ID },
    });
    if (!current) return { ok: false, error: "x_not_connected" };
    if (current.expiresAt.getTime() - Date.now() > REFRESH_SKEW_MS) {
        return {
            ok: true,
            accessToken: decryptSocialToken(current.accessToken, aad("access")),
            xUserId: current.xUserId,
        };
    }
    // 새 토큰을 받은 뒤 저장이 롤백되면 옛 refresh token만 남아 연결을 다시 해야 하므로 원인을 남깁니다.
    return db
        .$transaction(
            async (tx): Promise<XAccess> => {
                await tx.$queryRaw`SELECT 1 FROM social_x_tokens WHERE id = ${TOKEN_ROW_ID} FOR UPDATE`;
                const row = await tx.socialXToken.findUnique({
                    where: { id: TOKEN_ROW_ID },
                });
                if (!row) return { ok: false, error: "x_not_connected" };
                // 기다리는 사이 다른 실행이 이미 갱신했을 수 있습니다.
                if (row.expiresAt.getTime() - Date.now() > REFRESH_SKEW_MS) {
                    return {
                        ok: true,
                        accessToken: decryptSocialToken(
                            row.accessToken,
                            aad("access")
                        ),
                        xUserId: row.xUserId,
                    };
                }
                const refreshed = await requestToken(
                    new URLSearchParams({
                        grant_type: "refresh_token",
                        refresh_token: decryptSocialToken(
                            row.refreshToken,
                            aad("refresh")
                        ),
                        client_id: serverEnv.X_CLIENT_ID ?? "",
                    })
                ).catch(() => null);
                if (
                    refreshed?.status !== 200 ||
                    !refreshed.json?.access_token ||
                    !refreshed.json.refresh_token
                ) {
                    logServerError(new Error("x_refresh_failed"), {
                        event: "social.x.refresh.failed",
                    });
                    return { ok: false, error: "x_refresh_failed" };
                }
                const data = {
                    accessToken: encryptSocialToken(
                        refreshed.json.access_token,
                        aad("access")
                    ),
                    refreshToken: encryptSocialToken(
                        refreshed.json.refresh_token,
                        aad("refresh")
                    ),
                    expiresAt: new Date(
                        Date.now() + (refreshed.json.expires_in ?? 7200) * 1000
                    ),
                    scope: refreshed.json.scope ?? row.scope,
                };
                await tx.socialXToken.update({
                    where: { id: TOKEN_ROW_ID },
                    data,
                });
                return {
                    ok: true,
                    accessToken: refreshed.json.access_token,
                    xUserId: row.xUserId,
                };
            },
            {
                maxWait: X_REFRESH_TX_MAX_WAIT_MS,
                timeout: X_REFRESH_TX_TIMEOUT_MS,
            }
        )
        .catch((error: unknown): XAccess => {
            logServerError(error, { event: "social.x.refresh.save_failed" });
            return { ok: false, error: "x_refresh_failed" };
        });
}
