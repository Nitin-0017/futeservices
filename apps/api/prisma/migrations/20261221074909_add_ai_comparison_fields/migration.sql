-- CreateEnum
CREATE TYPE "ChangeType" AS ENUM ('added', 'removed', 'modified', 'unchanged');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "VersionStatus" ADD VALUE 'processing';
ALTER TYPE "VersionStatus" ADD VALUE 'failed';

-- AlterTable
ALTER TABLE "department_impacts" ADD COLUMN     "confidenceScore" DOUBLE PRECISION,
ADD COLUMN     "uncertainty" TEXT;

-- AlterTable
ALTER TABLE "detected_changes" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'General',
ADD COLUMN     "changeType" "ChangeType" NOT NULL DEFAULT 'modified',
ADD COLUMN     "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
ADD COLUMN     "uncertainty" TEXT;

-- AlterTable
ALTER TABLE "document_versions" ADD COLUMN     "comparedAt" TIMESTAMP(3),
ADD COLUMN     "comparedFromVersionId" TEXT,
ADD COLUMN     "comparisonError" TEXT;
