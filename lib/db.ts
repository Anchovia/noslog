import "server-only";

import { appendFileSync } from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

import { serverEnv } from "@/lib/env/server";
import { prismaPgSessionOptions } from "@/lib/prisma-pg";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

// 쿼리 수를 실측합니다. 개발에서만 값으로 준 파일에 쿼리마다 JSON 한 줄을 붙입니다.
// scripts/measure-queries.mjs가 화면 요청 전후로 늘어난 줄을 셉니다. 운영 빌드에서는 켜지지 않습니다.
const queryLogFile =
    process.env.NODE_ENV === "production"
        ? undefined
        : process.env.NOSLOG_QUERY_LOG;

// Prisma 7은 DB 연결을 드라이버 어댑터(pg)로 합니다. 세션 시간대 UTC 고정은 lib/prisma-pg.ts에 있습니다.

function adapter() {
    return new PrismaPg({
        connectionString: serverEnv.DATABASE_URL,
        options: prismaPgSessionOptions(
            process.env.MAINTENANCE_MODE?.toLowerCase() === "true"
        ),
    });
}

function createClient() {
    if (!queryLogFile) {
        return new PrismaClient({ adapter: adapter() });
    }

    const client = new PrismaClient({
        adapter: adapter(),
        log: [{ emit: "event", level: "query" }],
    });
    client.$on("query", (event) => {
        appendFileSync(
            queryLogFile,
            `${JSON.stringify({ at: Date.now(), ms: event.duration, sql: event.query })}\n`
        );
    });
    // 로그 옵션만 다르고 쓰는 쪽에서 보는 모양은 같습니다.
    return client as unknown as PrismaClient;
}

// Next.js 개발 중 모듈을 다시 실행해도 Prisma 연결을 하나만 유지합니다.
const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = db;
}

export default db;
