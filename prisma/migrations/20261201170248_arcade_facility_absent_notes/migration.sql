BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- AlterTable
ALTER TABLE "arcade_public_details" ADD COLUMN     "facilities_absent" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "facility_notes" JSONB;

COMMIT;
