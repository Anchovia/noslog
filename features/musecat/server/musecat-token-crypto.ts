import "server-only";

import { serverEnv } from "@/lib/env/server";
import { createTokenCrypto } from "@/lib/token-crypto";

export const MUSECAT_TOKEN_KEY_ID = "k1";

export const { encrypt: encryptMusecatToken, decrypt: decryptMusecatToken } =
    createTokenCrypto("MUSECAT_TOKEN_KEY", () => serverEnv.MUSECAT_TOKEN_KEY);
