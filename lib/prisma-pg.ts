// Prisma 7 pg 어댑터 연결 옵션입니다. 앱(lib/db.ts)과 DB 테스트가 같이 쓰고, prisma/script-env.mjs도 같은 값을 씁니다.
// 세션 시간대를 UTC로 고정합니다. adapter-pg 7.10 은 timestamptz 글자의 시차(+09 등)를 +00:00 으로 바꿔 읽어서,
// DB 기본 시간대가 UTC가 아니면(로컬 Postgres의 Asia/Seoul) 시각이 그만큼 밀립니다. 운영 PlanetScale과 개발 Neon은 원래 UTC 입니다.
export const PRISMA_PG_SESSION_OPTIONS = "-c TimeZone=UTC";

// 점검 중(MAINTENANCE_MODE=true)에는 연결을 읽기 전용으로 엽니다. 점검 화면을 비켜 온 서버 액션, 관리자 화면, cron도
// 덤프 뒤 옛 DB에 쓰지 못하게 하려는 것입니다. 원시 SQL까지 Postgres가 거절합니다.
export function prismaPgSessionOptions(maintenance: boolean) {
    return maintenance
        ? `${PRISMA_PG_SESSION_OPTIONS} -c default_transaction_read_only=on`
        : PRISMA_PG_SESSION_OPTIONS;
}
