import type {
  AuditLog,
  DepartmentImpact,
  DetectedChange,
  Document,
  DocumentCategory,
  DocumentClause,
  DocumentVersion,
  Membership,
  Notification,
  Organisation,
  Project,
  ProjectStage,
  ReviewDecision,
  User,
} from "@prisma/client";

const STAGE_LABELS: Record<ProjectStage, string> = {
  CONCEPT_BRIEF: "Concept Brief",
  DESIGN_REVISION: "Design Revision",
  PRE_LAUNCH: "Pre-Launch",
  BASELINE_ISSUED: "Baseline Issued",
};

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  PROJECT_BRIEF: "Project Brief",
  DESIGN_ADDENDUM: "Design Addendum",
  LAUNCH_SPECIFICATION: "Launch Specification",
};

export function mapOrganisation(org: Organisation) {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    code: org.code,
    region: org.region,
    description: org.description,
  };
}

export function mapAuthenticatedUser(
  user: Pick<User, "id" | "name" | "email" | "title" | "initials">,
  membership: Pick<Membership, "organisationId" | "role" | "department">,
) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    title: user.title,
    initials: user.initials,
    organisationId: membership.organisationId,
    role: membership.role,
    department: membership.department,
    isPrimarySeedAccount: false,
  };
}

export function mapProject(project: Project) {
  return {
    id: project.id,
    organisationId: project.organisationId,
    code: project.code,
    name: project.name,
    location: project.location,
    assetType: project.assetType,
    stage: STAGE_LABELS[project.stage],
    leadName: project.leadName,
    summary: project.summary,
    latestVersionNumber: project.latestVersionNumber,
    baselineVersionNumber: project.baselineVersionNumber,
    updatedAt: project.updatedAt.toISOString(),
    specs: {
      entranceFacade: project.entranceFacade,
      clubhouseArea: project.clubhouseArea,
      salesGalleryOpening: project.salesGalleryOpening,
      ...(project.apartmentMix ? { apartmentMix: project.apartmentMix } : {}),
    },
  };
}

export function mapDocument(doc: Document) {
  return {
    id: doc.id,
    projectId: doc.projectId,
    organisationId: doc.organisationId,
    title: doc.title,
    category: CATEGORY_LABELS[doc.category],
    latestVersionId: doc.latestVersionId ?? "",
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function mapDocumentVersion(
  ver: DocumentVersion & { clauses: DocumentClause[] },
) {
  return {
    id: ver.id,
    documentId: ver.documentId,
    projectId: ver.projectId,
    organisationId: ver.organisationId,
    versionNumber: ver.versionNumber,
    versionIndex: ver.versionIndex,
    fileName: ver.fileName,
    fileType: ver.fileType,
    mimeType:
      ver.mimeType ??
      (ver.fileType === "pdf" ? "application/pdf" : "text/plain; charset=utf-8"),
    fileSizeBytes: ver.fileSizeBytes,
    checksumSha256: ver.checksumSha256 ?? null,
    hasStoredFile: Boolean(ver.storageKey),
    uploadedByName: ver.uploadedByName,
    uploadedByRole: ver.uploadedByRole,
    uploadedAt: ver.uploadedAt.toISOString(),
    note: ver.note,
    status: ver.status,
    comparisonError: ver.comparisonError ?? null,
    comparedFromVersionId: ver.comparedFromVersionId ?? null,
    comparedAt: ver.comparedAt ? ver.comparedAt.toISOString() : null,
    clauses: ver.clauses
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({
        sectionRef: c.sectionRef,
        label: c.label,
        value: c.value,
        rawText: c.rawText,
      })),
    fullText: ver.fullText,
  };
}

export function mapDetectedChange(
  change: DetectedChange & { impacts: DepartmentImpact[] },
) {
  return {
    id: change.id,
    projectId: change.projectId,
    organisationId: change.organisationId,
    documentId: change.documentId,
    fromVersionNumber: change.fromVersionNumber,
    toVersionNumber: change.toVersionNumber,
    changeType: change.changeType,
    category: change.category,
    attribute: change.attribute,
    summary: change.summary,
    ...(change.changeDelta ? { changeDelta: change.changeDelta } : {}),
    previousValue: change.previousValue,
    newValue: change.newValue,
    originalEvidence: {
      sectionRef: change.originalSectionRef,
      quote: change.originalQuote,
    },
    revisedEvidence: {
      sectionRef: change.revisedSectionRef,
      quote: change.revisedQuote,
    },
    status: change.status,
    confidence: change.confidence,
    confidenceScore: change.confidenceScore,
    uncertainty: change.uncertainty ?? null,
    confidenceNote: change.confidenceNote,
    explicitFact: change.explicitFact,
    impacts: change.impacts.map((imp) => ({
      department: imp.department,
      explanation: imp.explanation,
      suggestedAction: imp.suggestedAction,
      isInferred: imp.isInferred,
      confidenceScore: imp.confidenceScore ?? null,
      uncertainty: imp.uncertainty ?? null,
    })),
    detectedAt: change.detectedAt.toISOString(),
  };
}

export function mapReviewDecision(decision: ReviewDecision) {
  return {
    id: decision.id,
    changeId: decision.changeId,
    projectId: decision.projectId,
    organisationId: decision.organisationId,
    decision: decision.decision,
    reviewerName: decision.reviewerName,
    reviewerEmail: decision.reviewerEmail,
    comment: decision.comment,
    decidedAt: decision.decidedAt.toISOString(),
  };
}

export function mapNotification(notification: Notification) {
  return {
    id: notification.id,
    organisationId: notification.organisationId,
    targetRoles: notification.targetRoles,
    projectId: notification.projectId,
    title: notification.title,
    body: notification.body,
    type: notification.type,
    read: Boolean(notification.readAt),
    createdAt: notification.createdAt.toISOString(),
    href: notification.href,
  };
}

export function mapAuditLog(entry: AuditLog) {
  return {
    id: entry.id,
    organisationId: entry.organisationId,
    ...(entry.projectId ? { projectId: entry.projectId } : {}),
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    detail: entry.detail,
    timestamp: entry.createdAt.toISOString(),
  };
}
