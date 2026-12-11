import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";

import {
    musecatOAuthPost,
    musecatOrigin,
} from "@/features/musecat/server/musecat-http";
import { getMusecatMode } from "@/features/musecat/server/musecat-mode";
import {
    decryptMusecatToken,
    encryptMusecatToken,
    MUSECAT_TOKEN_KEY_ID,
} from "@/features/musecat/server/musecat-token-crypto";
import db from "@/lib/db";
import { serverEnv } from "@/lib/env/server";
import getSession from "@/lib/session";

/** 뮤즈캣 refresh 묶음의 절대 수명입니다(뮤즈캣 spec 30일). 응답에 만료가 없으면 이 값으로 계산합니다. */
const MUSECAT_FAMILY_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CONNECT_TTL_MS = 10 * 60 * 1000;
const REFRESH_LEASE_MS = 15_000;
/** 쓰기 직전 만료가 이만큼 남았으면 refresh합니다. 미리 refresh하지 않는 이유는 회전만 늘어 위험해지기 때문입니다. */
const REFRESH_SKEW_MS = 60_000;

export type MusecatConnectionView =
    | { status: "none" }
    | {
          status: "active" | "needs_reconnect";
          username: string | null;
          connectedAt: string;
          familyExpiresAt: string | null;
      };

const aad = (userId: number, column: string, generation: number) =>
    `${userId}|${column}|${generation}`;

export async function getMusecatConnection(
    userId: number
): Promise<MusecatConnectionView> {
    const mode = getMusecatMode();
    if (mode === "off") return { status: "none" };
    if (mode === "mock") {
        const session = await getSession();
        const mock = session.id === userId ? session.musecatMock : undefined;
        return mock
            ? {
                  status: "active",
                  username: mock.username,
                  connectedAt: new Date(mock.connectedAt).toISOString(),
                  familyExpiresAt: new Date(
                      mock.connectedAt + MUSECAT_FAMILY_TTL_MS
                  ).toISOString(),
              }
            : { status: "none" };
    }
    const row = await db.musecatConnection.findUnique({
        where: { userId },
        select: {
            status: true,
            musecatUsername: true,
            connectedAt: true,
            familyExpiresAt: true,
        },
    });
    if (!row || row.status === "revoked") return { status: "none" };
    const expired = row.familyExpiresAt && row.familyExpiresAt <= new Date();
    return {
        status:
            row.status === "needs_reconnect" || expired
                ? "needs_reconnect"
                : "active",
        username: row.musecatUsername,
        connectedAt: row.connectedAt.toISOString(),
        familyExpiresAt: row.familyExpiresAt?.toISOString() ?? null,
    };
}

/** 연결을 시작합니다. mock은 바로 연결된 것으로 보고, live는 뮤즈캣 동의 화면 주소(PKCE S256, state)를 돌려줍니다. */
export async function beginMusecatConnect(returnTo: string) {
    const session = await getSession();
    if (!session.id) throw new Error("login required");
    if (getMusecatMode() === "mock") {
        const user = await db.user.findUnique({
            where: { id: session.id },
            select: { username: true },
        });
        session.musecatMock = {
            username: user?.username ?? "mock-user",
            connectedAt: Date.now(),
        };
        await session.save();
        return returnTo;
    }
    const state = randomBytes(24).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    session.musecatConnect = {
        state,
        verifier,
        returnTo,
        createdAt: Date.now(),
    };
    await session.save();
    const url = new URL(`${musecatOrigin()}/oauth/authorize`);
    url.search = new URLSearchParams({
        response_type: "code",
        client_id: serverEnv.MUSECAT_CLIENT_ID ?? "",
        redirect_uri: serverEnv.MUSECAT_REDIRECT_URI ?? "",
        scope: "account:access",
        state,
        code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
        code_challenge_method: "S256",
    }).toString();
    return url.toString();
}

async function tokenRequest(body: URLSearchParams) {
    const response = await musecatOAuthPost("/oauth/token", body);
    const json = (await response.json().catch(() => null)) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
        error?: string;
    } | null;
    return { status: response.status, json };
}

/** live 콜백에서 state와 iss를 확인하고, code를 교환하고, 뮤즈캣 계정을 확인한 뒤 암호화해 저장합니다. */
export async function completeMusecatConnect(params: URLSearchParams) {
    const session = await getSession();
    const pending = session.musecatConnect;
    const returnTo = pending?.returnTo ?? "/settings?category=connections";
    // state가 맞을 때만 진행 값을 지웁니다. 다른 사이트가 이 주소를 열게 해 진행 중인 연결을 끊지 못하게 하려는 것입니다.
    if (!pending || params.get("state") !== pending.state) {
        return { ok: false as const, error: "invalid_state", returnTo };
    }
    delete session.musecatConnect;
    await session.save();
    if (!session.id || Date.now() - pending.createdAt > CONNECT_TTL_MS) {
        return { ok: false as const, error: "invalid_state", returnTo };
    }
    const issuer = params.get("iss");
    if (issuer && issuer.replace(/\/$/, "") !== musecatOrigin()) {
        return { ok: false as const, error: "invalid_issuer", returnTo };
    }
    if (params.get("error")) {
        return { ok: false as const, error: "denied", returnTo };
    }
    const code = params.get("code");
    if (!code)
        return { ok: false as const, error: "invalid_request", returnTo };
    const token = await tokenRequest(
        new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: serverEnv.MUSECAT_REDIRECT_URI ?? "",
            code_verifier: pending.verifier,
        })
    ).catch(() => null);
    if (token?.status !== 200 || !token.json?.access_token) {
        return { ok: false as const, error: "token_exchange", returnTo };
    }
    const me = (await fetch(`${musecatOrigin()}/developer/v1/me`, {
        headers: { Authorization: `Bearer ${token.json.access_token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
    })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null)) as { sub?: unknown; username?: unknown } | null;
    if (typeof me?.sub !== "string" || !me.sub)
        return { ok: false as const, error: "profile_fetch", returnTo };
    const now = Date.now();
    const userId = session.id;
    const existing = await db.musecatConnection.findUnique({
        where: { userId },
        select: { generation: true },
    });
    const generation = (existing?.generation ?? 0) + 1;
    const data = {
        musecatSubject: me.sub,
        musecatUsername: typeof me.username === "string" ? me.username : null,
        generation,
        status: "active" as const,
        scopes: (token.json.scope ?? "account:access").split(" "),
        accessTokenEnc: encryptMusecatToken(
            token.json.access_token,
            aad(userId, "access", generation)
        ),
        accessExpiresAt: new Date(now + (token.json.expires_in ?? 600) * 1000),
        refreshTokenEnc: token.json.refresh_token
            ? encryptMusecatToken(
                  token.json.refresh_token,
                  aad(userId, "refresh", generation)
              )
            : null,
        familyExpiresAt: new Date(now + MUSECAT_FAMILY_TTL_MS),
        encKeyId: MUSECAT_TOKEN_KEY_ID,
        refreshLeaseUntil: null,
        refreshAttemptId: null,
        refreshSentAt: null,
        lastErrorCode: null,
        blockedUntil: null,
        connectedAt: new Date(now),
        revokedAt: null,
    };
    await db.musecatConnection.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
    });
    return { ok: true as const, returnTo };
}

/**
 * 쓸 수 있는 access 토큰을 돌려줍니다. 만료가 가까우면 refresh하되 DB lease를 잡은 실행만 보내고, 보내기 전에 attempt id를 남깁니다.
 * 응답이 불확실하면(보냈는데 못 받음) 다시 보내지 않고 다시 연결이 필요하다고 답합니다(뮤즈캣은 재사용을 감지하면 연결을 폐기합니다).
 */
export async function getMusecatAccessToken(userId: number) {
    const row = await db.musecatConnection.findUnique({ where: { userId } });
    if (!row || row.status !== "active" || !row.accessTokenEnc) {
        return { ok: false as const, error: "not_connected" };
    }
    const now = new Date();
    if (row.blockedUntil && row.blockedUntil > now) {
        return { ok: false as const, error: "rate_limited" };
    }
    if (row.familyExpiresAt && row.familyExpiresAt <= now) {
        await db.musecatConnection.update({
            where: { userId },
            data: {
                status: "needs_reconnect",
                lastErrorCode: "family_expired",
            },
        });
        return { ok: false as const, error: "needs_reconnect" };
    }
    if (
        row.accessExpiresAt &&
        row.accessExpiresAt.getTime() - now.getTime() > REFRESH_SKEW_MS
    ) {
        return {
            ok: true as const,
            token: decryptMusecatToken(
                row.accessTokenEnc,
                aad(userId, "access", row.generation)
            ),
            generation: row.generation,
            connectionId: row.id,
        };
    }
    if (!row.refreshTokenEnc)
        return { ok: false as const, error: "needs_reconnect" };
    const attemptId = randomUUID();
    const lease = await db.musecatConnection.updateMany({
        where: {
            id: row.id,
            status: "active",
            OR: [
                { refreshLeaseUntil: null },
                { refreshLeaseUntil: { lt: now } },
            ],
        },
        data: {
            refreshLeaseUntil: new Date(now.getTime() + REFRESH_LEASE_MS),
            refreshAttemptId: attemptId,
            refreshSentAt: now,
        },
    });
    if (lease.count !== 1) return { ok: false as const, error: "busy" };
    const refreshToken = decryptMusecatToken(
        row.refreshTokenEnc,
        aad(userId, "refresh", row.generation)
    );
    let result: Awaited<ReturnType<typeof tokenRequest>> | null = null;
    try {
        result = await tokenRequest(
            new URLSearchParams({
                grant_type: "refresh_token",
                refresh_token: refreshToken,
            })
        );
    } catch {
        result = null;
    }
    const failWith = async (
        code: string,
        status: "active" | "needs_reconnect",
        blockedUntil?: Date
    ) => {
        await db.musecatConnection.updateMany({
            where: {
                id: row.id,
                refreshAttemptId: attemptId,
                status: "active",
            },
            data: {
                status,
                lastErrorCode: code,
                refreshLeaseUntil: null,
                ...(blockedUntil ? { blockedUntil } : {}),
            },
        });
        return {
            ok: false as const,
            error: status === "needs_reconnect" ? "needs_reconnect" : code,
        };
    };
    // 보냈는데 응답을 못 받았거나 5xx이면 옛 토큰이 이미 소비됐을 수 있어 다시 보내지 않습니다.
    if (!result || result.status >= 500)
        return failWith("uncertain_refresh", "needs_reconnect");
    if (result.status === 429) {
        return failWith(
            "rate_limited",
            "active",
            new Date(now.getTime() + 60_000)
        );
    }
    if (result.status !== 200 || !result.json?.access_token) {
        return failWith(
            result.json?.error ?? `http_${result.status}`,
            "needs_reconnect"
        );
    }
    // 갱신 중에 연결을 끊었으면 새 토큰을 저장하지도 쓰지도 않습니다.
    const saved = await db.musecatConnection.updateMany({
        where: { id: row.id, refreshAttemptId: attemptId, status: "active" },
        data: {
            accessTokenEnc: encryptMusecatToken(
                result.json.access_token,
                aad(userId, "access", row.generation)
            ),
            accessExpiresAt: new Date(
                now.getTime() + (result.json.expires_in ?? 600) * 1000
            ),
            ...(result.json.refresh_token
                ? {
                      refreshTokenEnc: encryptMusecatToken(
                          result.json.refresh_token,
                          aad(userId, "refresh", row.generation)
                      ),
                  }
                : {}),
            refreshLeaseUntil: null,
            lastErrorCode: null,
        },
    });
    if (saved.count !== 1)
        return { ok: false as const, error: "not_connected" };
    return {
        ok: true as const,
        token: result.json.access_token,
        generation: row.generation,
        connectionId: row.id,
    };
}

/** 뮤즈캣이 토큰을 401로 거절하면 표시합니다. 그 뒤 다시 연결했다면 새 연결은 그대로 둡니다. */
export async function markMusecatNeedsReconnect(token: {
    connectionId: number;
    generation: number;
}) {
    await db.musecatConnection.updateMany({
        where: {
            id: token.connectionId,
            generation: token.generation,
            status: "active",
        },
        data: { status: "needs_reconnect", lastErrorCode: "http_401" },
    });
}

/**
 * 연결을 끊습니다. NosLog 쪽 연결 줄을 바로 지워 막고, live면 뮤즈캣 토큰 폐기를 한 번 부릅니다(RFC 7009, 실패해도 지운 상태를 유지합니다).
 * 이 연결로 보낸 요청 기록(musecat_actions)은 외래 키 연쇄로 함께 지워집니다.
 */
export async function disconnectMusecat(userId: number) {
    if (getMusecatMode() === "mock") {
        const session = await getSession();
        delete session.musecatMock;
        await session.save();
        return;
    }
    const row = await db.musecatConnection.findUnique({
        where: { userId },
        select: { refreshTokenEnc: true, generation: true },
    });
    await db.musecatConnection.deleteMany({ where: { userId } });
    if (row?.refreshTokenEnc) {
        await musecatOAuthPost(
            "/oauth/revoke",
            new URLSearchParams({
                token: decryptMusecatToken(
                    row.refreshTokenEnc,
                    aad(userId, "refresh", row.generation)
                ),
                token_type_hint: "refresh_token",
            })
        ).catch(() => null);
    }
}
