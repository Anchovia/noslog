import "server-only";

import { appendFileSync } from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

import { serverEnv } from "@/lib/env/server";
import { maintenanceState } from "@/lib/maintenance-state";
import { prismaPgSessionOptions } from "@/lib/prisma-pg";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
    prismaReadOnly: PrismaClient | undefined;
};

// 쿼리 수를 실측합니다. 개발에서만 값으로 준 파일에 쿼리마다 JSON 한 줄을 붙입니다.
// scripts/measure-queries.mjs가 화면 요청 전후로 늘어난 줄을 셉니다. 운영 빌드에서는 켜지지 않습니다.
const queryLogFile =
    process.env.NODE_ENV === "production"
        ? undefined
        : process.env.NOSLOG_QUERY_LOG;

// Prisma 7은 DB 연결을 드라이버 어댑터(pg)로 합니다. 세션 시간대 UTC 고정은 lib/prisma-pg.ts에 있습니다.

function adapter(readOnly: boolean) {
    return new PrismaPg({
        connectionString: serverEnv.DATABASE_URL,
        options: prismaPgSessionOptions(readOnly),
    });
}

function createClient(readOnly: boolean) {
    if (!queryLogFile) {
        return new PrismaClient({ adapter: adapter(readOnly) });
    }

    const client = new PrismaClient({
        adapter: adapter(readOnly),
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

// 점검 상태는 켜고 끌 때마다 바뀌므로 연결 옵션을 요청 중에 바꿀 수 없습니다(풀러 연결에 세션 SET을 쓰면 값이 연결에 남습니다).
// 그래서 일반 클라이언트와 읽기 전용 클라이언트를 따로 만들고, 쓸 때마다 점검 상태를 보고 하나를 고릅니다.
// 읽기 전용 클라이언트는 처음 쓸 때 만들어 점검이 없는 동안에는 연결이 늘지 않습니다.
// 점검 상태를 읽는 쿼리는 일반 클라이언트로만 보내 고르는 일과 순환하지 않게 합니다.
// Next.js 개발 중 모듈을 다시 실행해도 Prisma 연결을 하나씩만 유지합니다.
const writableDb = globalForPrisma.prisma ?? createClient(false);

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = writableDb;
}

function readOnlyDb() {
    const client =
        globalForPrisma.prismaReadOnly ?? (createClient(true) as PrismaClient);
    globalForPrisma.prismaReadOnly = client;
    return client;
}

maintenanceState.setLoader(() =>
    writableDb.maintenanceState.findUnique({
        where: { id: 1 },
        select: {
            enabled: true,
            expectedEndAt: true,
            updatedAt: true,
            retryAfterSeconds: true,
        },
    })
);

// 이미 시작한 쿼리와 트랜잭션은 시작한 클라이언트에서 끝납니다. 다음 접근부터 바뀐 상태를 따릅니다.
const db = new Proxy(writableDb, {
    get(_target, property) {
        const client = maintenanceState.peekActive()
            ? readOnlyDb()
            : writableDb;
        const value = Reflect.get(client, property, client);
        return typeof value === "function" ? value.bind(client) : value;
    },
});

export default db;
