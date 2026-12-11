import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * 파트너 OAuth(뮤즈캣 연동 방향)의 비밀값입니다.
 * 값은 256비트 무작위에 종류 접두를 붙인 것이고(유출 검사에 걸리게 합니다. GitHub, Gitea, Lichess 방식), DB에는 SHA-256 해시만 둡니다.
 */
const OAUTH_TOKEN_PREFIXES = {
    code: "nlc_",
    access: "nla_",
    refresh: "nlr_",
} as const;

export type OAuthTokenKind = keyof typeof OAUTH_TOKEN_PREFIXES;

export function hashOAuthSecret(value: string) {
    return createHash("sha256").update(value, "utf8").digest("hex");
}

export function createOAuthToken(kind: OAuthTokenKind) {
    const token = `${OAUTH_TOKEN_PREFIXES[kind]}${randomBytes(32).toString("base64url")}`;
    return { token, hash: hashOAuthSecret(token) };
}

/** 저장해 둔 해시와 시간 차이 없이 비교합니다. 클라이언트 비밀값과 토큰 모두에 씁니다. */
export function oauthSecretMatches(value: string, storedHash: string) {
    const actual = Buffer.from(hashOAuthSecret(value), "hex");
    const expected = Buffer.from(storedHash, "hex");
    return (
        expected.length === actual.length && timingSafeEqual(actual, expected)
    );
}

/** 파트너에게 주는 사용자 식별자입니다. 숫자나 이메일이 아니고 다시 쓰지 않는 값입니다(OIDC Core, 뮤즈캣 spec) */
export function createOAuthSubject() {
    return `nl_${randomBytes(18).toString("base64url")}`;
}

const PKCE_VERIFIER = /^[A-Za-z0-9\-._~]{43,128}$/;
const PKCE_S256_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

export function isPkceS256Challenge(value: string) {
    return PKCE_S256_CHALLENGE.test(value);
}

/** RFC 7636 4.6절에 따라 S256 만 받습니다(plain은 authorize에서 거절합니다) */
export function verifyPkceS256(verifier: string, challenge: string) {
    if (!PKCE_VERIFIER.test(verifier) || !isPkceS256Challenge(challenge)) {
        return false;
    }
    const computed = createHash("sha256")
        .update(verifier, "ascii")
        .digest("base64url");
    return timingSafeEqual(Buffer.from(computed), Buffer.from(challenge));
}
