BEGIN;

-- CreateEnum
CREATE TYPE "pinned_record_mode" AS ENUM ('basic', 'recital');

-- DropIndex
DROP INDEX "user_pinned_records_user_id_chart_id_key";

-- DropIndex
DROP INDEX "user_pinned_records_user_id_position_key";

-- AlterTable (기존 고정은 모두 basic 으로 둔다)
ALTER TABLE "user_pinned_records" ADD COLUMN     "mode" "pinned_record_mode" NOT NULL DEFAULT 'basic';

-- CreateIndex
CREATE UNIQUE INDEX "user_pinned_records_user_id_mode_position_key" ON "user_pinned_records"("user_id", "mode", "position");

-- CreateIndex
CREATE UNIQUE INDEX "user_pinned_records_user_id_mode_chart_id_key" ON "user_pinned_records"("user_id", "mode", "chart_id");

COMMIT;
