-- CreateEnum
CREATE TYPE "Role" AS ENUM ('designer', 'reviewer', 'marketing', 'sales');

-- CreateEnum
CREATE TYPE "Department" AS ENUM ('Design', 'Marketing', 'Sales', 'Commercial');

-- CreateEnum
CREATE TYPE "ProjectStage" AS ENUM ('CONCEPT_BRIEF', 'DESIGN_REVISION', 'PRE_LAUNCH', 'BASELINE_ISSUED');

-- CreateEnum
CREATE TYPE "DocumentCategory" AS ENUM ('PROJECT_BRIEF', 'DESIGN_ADDENDUM', 'LAUNCH_SPECIFICATION');

-- CreateEnum
CREATE TYPE "FileType" AS ENUM ('txt', 'pdf');

-- CreateEnum
CREATE TYPE "VersionStatus" AS ENUM ('baseline', 'compared', 'awaiting_comparison');

-- CreateEnum
CREATE TYPE "ChangeStatus" AS ENUM ('pending', 'approved', 'rejected', 'unchanged');

-- CreateEnum
CREATE TYPE "ConfidenceLevel" AS ENUM ('high', 'medium', 'inferred');

-- CreateEnum
CREATE TYPE "DecisionOutcome" AS ENUM ('approved', 'rejected');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('revision_uploaded', 'review_required', 'change_approved', 'baseline_published');

-- CreateTable
CREATE TABLE "organisations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organisations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "initials" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "department" "Department" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "assetType" TEXT NOT NULL,
    "stage" "ProjectStage" NOT NULL,
    "leadName" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "baselineVersionNumber" TEXT NOT NULL,
    "latestVersionNumber" TEXT NOT NULL,
    "entranceFacade" TEXT NOT NULL,
    "clubhouseArea" TEXT NOT NULL,
    "salesGalleryOpening" TEXT NOT NULL,
    "apartmentMix" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "DocumentCategory" NOT NULL,
    "latestVersionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_versions" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "versionNumber" TEXT NOT NULL,
    "versionIndex" INTEGER NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileType" "FileType" NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT,
    "uploadedByUserId" TEXT,
    "uploadedByName" TEXT NOT NULL,
    "uploadedByRole" "Role" NOT NULL,
    "note" TEXT NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'baseline',
    "fullText" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_clauses" (
    "id" TEXT NOT NULL,
    "documentVersionId" TEXT NOT NULL,
    "sectionRef" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_clauses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detected_changes" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "fromVersionId" TEXT NOT NULL,
    "toVersionId" TEXT NOT NULL,
    "fromVersionNumber" TEXT NOT NULL,
    "toVersionNumber" TEXT NOT NULL,
    "attribute" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "changeDelta" TEXT,
    "previousValue" TEXT NOT NULL,
    "newValue" TEXT NOT NULL,
    "originalSectionRef" TEXT NOT NULL,
    "originalQuote" TEXT NOT NULL,
    "revisedSectionRef" TEXT NOT NULL,
    "revisedQuote" TEXT NOT NULL,
    "status" "ChangeStatus" NOT NULL DEFAULT 'pending',
    "confidence" "ConfidenceLevel" NOT NULL DEFAULT 'high',
    "confidenceNote" TEXT NOT NULL,
    "explicitFact" TEXT NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "detected_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "department_impacts" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "department" "Department" NOT NULL,
    "explanation" TEXT NOT NULL,
    "suggestedAction" TEXT NOT NULL,
    "isInferred" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "department_impacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_decisions" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "reviewerUserId" TEXT NOT NULL,
    "reviewerName" TEXT NOT NULL,
    "reviewerEmail" TEXT NOT NULL,
    "decision" "DecisionOutcome" NOT NULL,
    "comment" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "recipientUserId" TEXT,
    "targetRoles" "Role"[],
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "href" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "projectId" TEXT,
    "actorUserId" TEXT,
    "actorName" TEXT NOT NULL,
    "actorRole" "Role" NOT NULL,
    "action" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organisations_slug_key" ON "organisations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "organisations_code_key" ON "organisations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "memberships_organisationId_role_idx" ON "memberships"("organisationId", "role");

-- CreateIndex
CREATE INDEX "memberships_userId_isActive_idx" ON "memberships"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_userId_organisationId_key" ON "memberships"("userId", "organisationId");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_id_organisationId_key" ON "memberships"("id", "organisationId");

-- CreateIndex
CREATE INDEX "projects_organisationId_updatedAt_idx" ON "projects"("organisationId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "projects_id_organisationId_key" ON "projects"("id", "organisationId");

-- CreateIndex
CREATE UNIQUE INDEX "projects_organisationId_code_key" ON "projects"("organisationId", "code");

-- CreateIndex
CREATE INDEX "documents_organisationId_projectId_idx" ON "documents"("organisationId", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "documents_id_organisationId_key" ON "documents"("id", "organisationId");

-- CreateIndex
CREATE INDEX "document_versions_organisationId_projectId_uploadedAt_idx" ON "document_versions"("organisationId", "projectId", "uploadedAt");

-- CreateIndex
CREATE UNIQUE INDEX "document_versions_id_organisationId_key" ON "document_versions"("id", "organisationId");

-- CreateIndex
CREATE UNIQUE INDEX "document_versions_documentId_versionNumber_key" ON "document_versions"("documentId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "document_versions_documentId_versionIndex_key" ON "document_versions"("documentId", "versionIndex");

-- CreateIndex
CREATE INDEX "document_clauses_documentVersionId_sortOrder_idx" ON "document_clauses"("documentVersionId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "document_clauses_documentVersionId_sectionRef_key" ON "document_clauses"("documentVersionId", "sectionRef");

-- CreateIndex
CREATE INDEX "detected_changes_organisationId_projectId_status_idx" ON "detected_changes"("organisationId", "projectId", "status");

-- CreateIndex
CREATE INDEX "detected_changes_organisationId_status_idx" ON "detected_changes"("organisationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "detected_changes_id_organisationId_key" ON "detected_changes"("id", "organisationId");

-- CreateIndex
CREATE INDEX "department_impacts_organisationId_department_idx" ON "department_impacts"("organisationId", "department");

-- CreateIndex
CREATE UNIQUE INDEX "department_impacts_changeId_department_key" ON "department_impacts"("changeId", "department");

-- CreateIndex
CREATE INDEX "review_decisions_organisationId_projectId_decidedAt_idx" ON "review_decisions"("organisationId", "projectId", "decidedAt");

-- CreateIndex
CREATE INDEX "review_decisions_organisationId_changeId_idx" ON "review_decisions"("organisationId", "changeId");

-- CreateIndex
CREATE INDEX "notifications_organisationId_recipientUserId_readAt_idx" ON "notifications"("organisationId", "recipientUserId", "readAt");

-- CreateIndex
CREATE INDEX "notifications_organisationId_createdAt_idx" ON "notifications"("organisationId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_organisationId_createdAt_idx" ON "audit_logs"("organisationId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_organisationId_projectId_createdAt_idx" ON "audit_logs"("organisationId", "projectId", "createdAt");

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_projectId_organisationId_fkey" FOREIGN KEY ("projectId", "organisationId") REFERENCES "projects"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_projectId_organisationId_fkey" FOREIGN KEY ("projectId", "organisationId") REFERENCES "projects"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_documentId_organisationId_fkey" FOREIGN KEY ("documentId", "organisationId") REFERENCES "documents"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_clauses" ADD CONSTRAINT "document_clauses_documentVersionId_fkey" FOREIGN KEY ("documentVersionId") REFERENCES "document_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detected_changes" ADD CONSTRAINT "detected_changes_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detected_changes" ADD CONSTRAINT "detected_changes_projectId_organisationId_fkey" FOREIGN KEY ("projectId", "organisationId") REFERENCES "projects"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detected_changes" ADD CONSTRAINT "detected_changes_documentId_organisationId_fkey" FOREIGN KEY ("documentId", "organisationId") REFERENCES "documents"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detected_changes" ADD CONSTRAINT "detected_changes_fromVersionId_organisationId_fkey" FOREIGN KEY ("fromVersionId", "organisationId") REFERENCES "document_versions"("id", "organisationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detected_changes" ADD CONSTRAINT "detected_changes_toVersionId_organisationId_fkey" FOREIGN KEY ("toVersionId", "organisationId") REFERENCES "document_versions"("id", "organisationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_impacts" ADD CONSTRAINT "department_impacts_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_impacts" ADD CONSTRAINT "department_impacts_changeId_organisationId_fkey" FOREIGN KEY ("changeId", "organisationId") REFERENCES "detected_changes"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_decisions" ADD CONSTRAINT "review_decisions_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_decisions" ADD CONSTRAINT "review_decisions_projectId_organisationId_fkey" FOREIGN KEY ("projectId", "organisationId") REFERENCES "projects"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_decisions" ADD CONSTRAINT "review_decisions_changeId_organisationId_fkey" FOREIGN KEY ("changeId", "organisationId") REFERENCES "detected_changes"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_decisions" ADD CONSTRAINT "review_decisions_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_projectId_organisationId_fkey" FOREIGN KEY ("projectId", "organisationId") REFERENCES "projects"("id", "organisationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_projectId_organisationId_fkey" FOREIGN KEY ("projectId", "organisationId") REFERENCES "projects"("id", "organisationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
