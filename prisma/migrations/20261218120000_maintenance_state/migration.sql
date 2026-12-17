BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- 새 표의 열 타입은 다른 표와 같은 Prisma 기본형(Int 와 DateTime)에 맞춘다.
-- squawk-ignore-file prefer-bigint-over-int, prefer-timestamp-tz

-- 점검 상태 표. 행은 id 1 하나이고 시드 행은 넣지 않는다(행이 없으면 점검이 아니다).
-- CreateTable
CREATE TABLE "maintenance_state" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "expected_end_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3),
    "retry_after_seconds" INTEGER,

    CONSTRAINT "maintenance_state_pkey" PRIMARY KEY ("id")
);

COMMIT;
