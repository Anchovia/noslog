BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- 앞 배포부터 코드가 네 열을 쓰지 않아 지워도 기존 요청이 깨지지 않는다.
-- squawk-ignore-file ban-drop-column

-- 채보 시각 의견의 분류(kind)와 해결(resolved · resolved_at · resolved_by_id) 제거.
-- 의견 행은 그대로 남고 이 네 열의 값만 사라진다.

-- DropForeignKey
ALTER TABLE "chart_comments" DROP CONSTRAINT "chart_comments_resolved_by_id_fkey";

-- DropIndex
-- 의견 표는 줄이 많지 않아 쓰기를 잠깐 막는 일반 DROP INDEX 로 충분하다
-- squawk-ignore require-concurrent-index-deletion
DROP INDEX "chart_comments_resolved_by_id_idx";

-- AlterTable
-- 앞 배포부터 코드가 네 열을 쓰지 않는다
ALTER TABLE "chart_comments" DROP COLUMN "kind",
DROP COLUMN "resolved",
DROP COLUMN "resolved_at",
DROP COLUMN "resolved_by_id";

-- DropEnum
DROP TYPE "chart_comment_kind";

COMMIT;
