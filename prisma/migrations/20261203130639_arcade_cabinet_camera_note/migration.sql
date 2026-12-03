BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- AlterTable
ALTER TABLE "arcade_cabinets" ADD COLUMN     "camera_note" TEXT;

COMMIT;
