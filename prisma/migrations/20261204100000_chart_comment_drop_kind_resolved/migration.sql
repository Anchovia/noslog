BEGIN;

-- 채보 시각 의견의 분류(kind)와 해결(resolved · resolved_at · resolved_by_id) 제거.
-- 의견 행은 그대로 남고 이 네 열의 값만 사라진다.

-- DropForeignKey
ALTER TABLE "chart_comments" DROP CONSTRAINT "chart_comments_resolved_by_id_fkey";

-- DropIndex
DROP INDEX "chart_comments_resolved_by_id_idx";

-- AlterTable
ALTER TABLE "chart_comments" DROP COLUMN "kind",
DROP COLUMN "resolved",
DROP COLUMN "resolved_at",
DROP COLUMN "resolved_by_id";

-- DropEnum
DROP TYPE "chart_comment_kind";

COMMIT;
