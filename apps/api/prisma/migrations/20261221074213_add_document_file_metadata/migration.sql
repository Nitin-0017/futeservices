-- AlterTable
ALTER TABLE "document_versions" ADD COLUMN     "checksumSha256" TEXT,
ADD COLUMN     "mimeType" TEXT;
