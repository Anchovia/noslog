// Prisma 7 설정(v7)입니다. 스키마, 마이그레이션 위치와 DB 주소를 정합니다
// v7 CLI는 .env를 스스로 읽지 않습니다. 그래서 로컬은 .env를 읽고, Vercel과 CI는 환경 변수를 그대로 씁니다.
import { defineConfig } from "prisma/config";

try {
    process.loadEnvFile(".env");
} catch {
    // .env가 없는 곳(Vercel, CI)에서는 아무것도 하지 않습니다.
}

// 앱은 PgBouncer(6432)로 붙고, 마이그레이션은 세션 잠금을 쓰므로 직접 연결(5432) 주소가 있으면 그쪽으로 돕니다.
const url = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;

export default defineConfig({
    // 영역별 파일을 쓰므로 prisma/schema 폴더의 *.prisma를 모두 읽습니다.
    schema: "prisma/schema",
    migrations: { path: "prisma/migrations" },
    // generate와 validate는 DB 주소가 없어도 됩니다(CI 스키마 검사)
    ...(url ? { datasource: { url } } : {}),
});
