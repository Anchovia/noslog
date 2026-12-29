import "server-only";

import { serverEnv } from "@/lib/env/server";
import { createTokenCrypto } from "@/lib/token-crypto";

// X 토큰 보관은 뮤즈캣 토큰 보관과 같은 방식이고 키는 따로 씁니다.
export const { encrypt: encryptSocialToken, decrypt: decryptSocialToken } =
    createTokenCrypto("X_TOKEN_KEY", () => serverEnv.X_TOKEN_KEY);
