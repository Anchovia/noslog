import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * 외부 서비스 토큰 보관에는 AES-256-GCM, 무작위 96비트 IV를 쓰고, AAD로 다른 줄이나 칸에 옮겨 붙이지 못하게 합니다(OWASP, coder dbcrypt 방식).
 * 키는 `keyName` 환경 변수의 값이고 암호화하거나 복호화할 때마다 `readKey`로 읽습니다.
 */
export function createTokenCrypto(
    keyName: string,
    readKey: () => string | undefined
) {
    function key() {
        const value = readKey();
        const bytes = value ? Buffer.from(value, "base64") : null;
        if (!bytes || bytes.length !== 32) {
            throw new Error(`${keyName} must be 32 bytes in base64`);
        }
        return bytes;
    }

    function encrypt(value: string, aad: string) {
        const iv = randomBytes(12);
        const cipher = createCipheriv("aes-256-gcm", key(), iv);
        cipher.setAAD(Buffer.from(aad, "utf8"));
        const body = Buffer.concat([
            cipher.update(value, "utf8"),
            cipher.final(),
        ]);
        return Buffer.concat([iv, cipher.getAuthTag(), body]).toString(
            "base64"
        );
    }

    function decrypt(stored: string, aad: string) {
        const data = Buffer.from(stored, "base64");
        const decipher = createDecipheriv(
            "aes-256-gcm",
            key(),
            data.subarray(0, 12)
        );
        decipher.setAAD(Buffer.from(aad, "utf8"));
        decipher.setAuthTag(data.subarray(12, 28));
        return Buffer.concat([
            decipher.update(data.subarray(28)),
            decipher.final(),
        ]).toString("utf8");
    }

    return { encrypt, decrypt };
}
