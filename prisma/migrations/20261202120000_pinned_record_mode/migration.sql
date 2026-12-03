BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- CreateEnum
CREATE TYPE "pinned_record_mode" AS ENUM ('basic', 'recital');

-- 고정 기록 표는 줄이 많지 않아 쓰기를 잠깐 막는 일반 DROP INDEX 로 충분하다
-- squawk-ignore require-concurrent-index-deletion
DROP INDEX "user_pinned_records_user_id_chart_id_key";

-- squawk-ignore require-concurrent-index-deletion
DROP INDEX "user_pinned_records_user_id_position_key";

-- AlterTable (기존 고정은 모두 basic 으로 둔다)
ALTER TABLE "user_pinned_records" ADD COLUMN     "mode" "pinned_record_mode" NOT NULL DEFAULT 'basic';

-- 위와 같은 이유로 쓰기를 잠깐 막는 일반 CREATE INDEX 로 충분하다
-- squawk-ignore require-concurrent-index-creation
CREATE UNIQUE INDEX "user_pinned_records_user_id_mode_position_key" ON "user_pinned_records"("user_id", "mode", "position");

-- squawk-ignore require-concurrent-index-creation
CREATE UNIQUE INDEX "user_pinned_records_user_id_mode_chart_id_key" ON "user_pinned_records"("user_id", "mode", "chart_id");

COMMIT;
