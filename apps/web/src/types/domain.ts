export type Role = "designer" | "reviewer" | "marketing" | "sales";

export type Department = "Design" | "Marketing" | "Sales" | "Commercial";

export type ChangeStatus = "pending" | "approved" | "rejected" | "unchanged";

export type ChangeType = "added" | "removed" | "modified" | "unchanged";

export type ConfidenceLevel = "high" | "medium" | "inferred";

export interface Organisation {
  id: string;
  name: string;
  slug: string;
  code: string;
  region: string;
  description: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  title: string;
  initials: string;
  organisationId: string;
  role: Role;
  department: Department;
  isPrimarySeedAccount: boolean;
}

export interface ProjectSummarySpecs {
  entranceFacade: string;
  clubhouseArea: string;
  salesGalleryOpening: string;
  apartmentMix?: string;
}

export interface Project {
  id: string;
  organisationId: string;
  code: string;
  name: string;
  location: string;
  assetType: string;
  stage: "Concept Brief" | "Design Revision" | "Pre-Launch" | "Baseline Issued";
  leadName: string;
  summary: string;
  latestVersionNumber: string;
  baselineVersionNumber: string;
  updatedAt: string;
  specs: ProjectSummarySpecs;
}

export interface DocumentClause {
  sectionRef: string;
  label: string;
  value: string;
  rawText: string;
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  projectId: string;
  organisationId: string;
  versionNumber: string;
  versionIndex: number;
  fileName: string;
  fileType: "pdf" | "txt";
  mimeType?: string;
  fileSizeBytes: number;
  checksumSha256?: string | null;
  hasStoredFile?: boolean;
  uploadedByName: string;
  uploadedByRole: Role;
  uploadedAt: string;
  note: string;
  status: "baseline" | "compared" | "awaiting_comparison" | "processing" | "failed";
  comparisonError?: string | null;
  comparedFromVersionId?: string | null;
  comparedAt?: string | null;
  clauses: DocumentClause[];
  fullText: string;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  organisationId: string;
  title: string;
  category: "Project Brief" | "Design Addendum" | "Launch Specification";
  latestVersionId: string;
  updatedAt: string;
}

export interface DepartmentImpact {
  department: Department;
  explanation: string;
  suggestedAction: string;
  isInferred: boolean;
  confidenceScore?: number | null;
  uncertainty?: string | null;
}

export interface DetectedChange {
  id: string;
  projectId: string;
  organisationId: string;
  documentId: string;
  fromVersionNumber: string;
  toVersionNumber: string;
  changeType?: ChangeType;
  category?: string;
  attribute: string;
  summary: string;
  changeDelta?: string;
  previousValue: string;
  newValue: string;
  originalEvidence: {
    sectionRef: string;
    quote: string;
  };
  revisedEvidence: {
    sectionRef: string;
    quote: string;
  };
  status: ChangeStatus;
  confidence: ConfidenceLevel;
  confidenceScore?: number;
  uncertainty?: string | null;
  confidenceNote: string;
  explicitFact: string;
  impacts: DepartmentImpact[];
  detectedAt: string;
}

export interface ReviewDecision {
  id: string;
  changeId: string;
  projectId: string;
  organisationId: string;
  decision: "approved" | "rejected";
  reviewerName: string;
  reviewerEmail: string;
  comment: string;
  decidedAt: string;
}

export interface NotificationItem {
  id: string;
  organisationId: string;
  targetRoles: Role[];
  projectId: string;
  title: string;
  body: string;
  type: "revision_uploaded" | "review_required" | "change_approved" | "change_rejected" | "baseline_published";
  read: boolean;
  createdAt: string;
  href: string;
}

export interface AuditLogEntry {
  id: string;
  organisationId: string;
  projectId?: string;
  actorName: string;
  actorRole: Role;
  action: string;
  detail: string;
  timestamp: string;
}

export interface ReviewQueueChange extends DetectedChange {
  projectName: string;
  projectCode: string;
  documentTitle: string;
  latestDecision: ReviewDecision | null;
}

export interface ReviewHistoryEntry extends ReviewDecision {
  previousStatus: "pending";
  projectName: string;
  projectCode: string;
  documentTitle: string;
  changeAttribute: string;
  changeSummary: string;
  fromVersionNumber: string;
  toVersionNumber: string;
}
