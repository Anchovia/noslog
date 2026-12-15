import "server-only";

import db from "@/lib/db";

/** 건강 확인은 DB에 한 번 닿는지만 봅니다(라우트에서 옮겼습니다). */
export async function pingDatabase() {
    await db.$queryRaw`SELECT 1`;
}
