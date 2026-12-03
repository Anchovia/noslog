BEGIN;

-- AlterTable
ALTER TABLE "arcade_public_details" ADD COLUMN     "facilities_absent" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "facility_notes" JSONB;

COMMIT;
