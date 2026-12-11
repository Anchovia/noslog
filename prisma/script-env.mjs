import { loadEnvFile } from "node:process";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

// 가져오기 스크립트 공용 env를 읽고 대상 DB를 확인합니다.
// 로컬 DB가 아니면 DATABASE_EXPECTED_HOST가 DATABASE_URL의 호스트와 같아야 돕니다. 앱(lib/env/server.ts)과 같은 규칙입니다.
// 엉뚱한 .env로 운영 DB에 쓰는 사고를 막습니다. 호스트 이름은 출력하지 않습니다.
const LOCAL_HOSTS = new Set([
    "localhost",
    "127.0.0.1",
    "::1",
    "[::1]",
    "postgres",
]);

export function loadScriptDatabaseEnv(argv = process.argv) {
    const envFile = argv
        .find((argument) => argument.startsWith("--env-file="))
        ?.split("=")
        .slice(1)
        .join("=");

    if (envFile) {
        loadEnvFile(envFile);
    } else if (!process.env.DATABASE_URL) {
        loadEnvFile(".env");
    }

    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
        throw new Error("DATABASE_URL 이 없습니다.");
    }

    const host = new URL(databaseUrl).hostname;
    const expectedHost = process.env.DATABASE_EXPECTED_HOST?.trim();
    if (expectedHost) {
        if (host !== expectedHost) {
            throw new Error(
                "DATABASE_URL 의 호스트가 DATABASE_EXPECTED_HOST 와 다릅니다. 대상 DB 를 확인하세요."
            );
        }
        return;
    }

    if (!LOCAL_HOSTS.has(host)) {
        throw new Error(
            "로컬이 아닌 DB 에는 DATABASE_EXPECTED_HOST 를 그 호스트로 지정해야 실행합니다."
        );
    }
}

/** 스크립트용 Prisma 클라이언트입니다. Prisma 7은 pg 어댑터로 연결하므로 loadScriptDatabaseEnv 뒤에 부릅니다. */
export function createScriptPrismaClient() {
    return new PrismaClient({
        // 세션 시간대를 UTC로 고정합니다. lib/db.ts와 같은 까닭입니다(adapter-pg가 timestamptz 시차를 +00:00으로 읽습니다).
        adapter: new PrismaPg({
            connectionString: process.env.DATABASE_URL,
            options: "-c TimeZone=UTC",
        }),
    });
}
