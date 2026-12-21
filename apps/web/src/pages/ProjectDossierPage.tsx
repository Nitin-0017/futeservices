import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  FileDiff,
  FileText,
  History,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { DeptBadge } from "@/components/shared/DeptBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { PhaseNotice } from "@/components/shared/PhaseNotice";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { UploadDocumentDialog } from "@/components/shared/UploadDocumentDialog";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatDateTime, formatFileSize, formatShortDate } from "@/lib/utils";
import type { DetectedChange, ProjectDocument } from "@/types/domain";

const VALID_TABS = [
  "overview",
  "documents",
  "versions",
  "changes",
  "reviews",
  "activity",
] as const;

type DossierTab = (typeof VALID_TABS)[number];

export function ProjectDossierPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    organisation,
    getProjectById,
    documents,
    documentVersions,
    detectedChanges,
    reviewDecisions,
    auditLogs,
    refreshWorkspace,
  } = useAuth();

  const rawTab = searchParams.get("tab") as DossierTab | null;
  const activeTab: DossierTab =
    rawTab && VALID_TABS.includes(rawTab) ? rawTab : "overview";

  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null,
  );
  const [uploadNewOpen, setUploadNewOpen] = useState(false);
  const [revisionTargetDoc, setRevisionTargetDoc] =
    useState<ProjectDocument | null>(null);
  const [comparingVersionId, setComparingVersionId] = useState<string | null>(
    null,
  );
  const [comparisonBannerError, setComparisonBannerError] = useState<
    string | null
  >(null);
  const [expandedChangeIds, setExpandedChangeIds] = useState<string[]>(() => {
    const initial = searchParams.get("change");
    return initial ? [initial] : ["chg-cedar-facade"];
  });

  if (!user || !organisation) return null;

  const project = projectId ? getProjectById(projectId) : undefined;

  // Enforce strict organisation isolation on direct URL access
  if (!project) {
    return (
      <div className="space-y-6">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5E6560] hover:text-[#252D2B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to {organisation.name} projects</span>
        </Link>

        <EmptyState
          icon={ShieldAlert}
          title="Project not found in your organisation"
          description={`This project either does not exist or belongs to another organisation. Under tenant isolation, ${organisation.name} accounts can only access ${organisation.name} dossiers.`}
          action={
            <Button variant="outline" size="sm" asChild>
              <Link to="/projects">Return to your projects</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const projectDocs = documents.filter((d) => d.projectId === project.id);
  const projectVersions = documentVersions
    .filter((v) => v.projectId === project.id)
    .sort((a, b) => b.versionIndex - a.versionIndex);
  const projectChanges = detectedChanges.filter(
    (c) => c.projectId === project.id,
  );
  const projectReviews = reviewDecisions.filter(
    (r) => r.projectId === project.id,
  );
  const projectAudit = auditLogs
    .filter((a) => a.projectId === project.id)
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

  const pendingChanges = projectChanges.filter((c) => c.status === "pending");
  const unchangedItems = projectChanges.filter((c) => c.status === "unchanged");

  const activeVersion =
    projectVersions.find((v) => v.id === selectedVersionId) ??
    projectVersions[0];

  const handleTabChange = (next: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const toggleExpandChange = (id: string) => {
    setExpandedChangeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const canSeePendingDetails =
    user.role === "designer" || user.role === "reviewer";

  const handleRunComparison = async (
    documentId: string,
    versionId: string,
    isRetry: boolean,
  ) => {
    setComparisonBannerError(null);
    setComparingVersionId(versionId);
    try {
      const result = isRetry
        ? await api.retryComparison(documentId, versionId)
        : await api.compareVersion(documentId, versionId);
      await refreshWorkspace();
      if (result.changes.length > 0) {
        setExpandedChangeIds([result.changes[0].id]);
        handleTabChange("changes");
      }
    } catch (err) {
      setComparisonBannerError(
        err instanceof Error
          ? err.message
          : "Comparison failed. Your uploaded version is preserved; please retry.",
      );
      await refreshWorkspace();
    } finally {
      setComparingVersionId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#777D77] transition-colors hover:text-[#252D2B]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All projects</span>
      </Link>

      <PageHeader
        eyebrow={`${organisation.name} · ${project.code} · ${project.assetType}`}
        title={project.name}
        description={project.summary}
        meta={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-[#5E6560]">
            <span>{project.location}</span>
            <span className="text-[#C9CCC6]">·</span>
            <span>
              Baseline{" "}
              <span className="font-mono font-medium text-[#252D2B]">
                {project.baselineVersionNumber}
              </span>
            </span>
            <span className="text-[#C9CCC6]">·</span>
            <span>
              Latest{" "}
              <span className="font-mono font-medium text-[#252D2B]">
                {project.latestVersionNumber}
              </span>
            </span>
            <span className="text-[#C9CCC6]">·</span>
            <span>Lead: {project.leadName}</span>
          </div>
        }
        action={
          pendingChanges.length > 0 && canSeePendingDetails ? (
            <Button onClick={() => handleTabChange("changes")}>
              <FileDiff className="h-4 w-4" />
              <span>Inspect {pendingChanges.length} pending changes</span>
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => handleTabChange("documents")}
            >
              <FileText className="h-4 w-4" />
              <span>Inspect brief</span>
            </Button>
          )
        }
      />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="documents">
            Documents
            <span className="ml-1 tabular-nums text-[11.5px] text-[#949993]">
              {projectDocs.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="versions">
            Version History
            <span className="ml-1 tabular-nums text-[11.5px] text-[#949993]">
              {projectVersions.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="changes">
            Change Timeline
            {canSeePendingDetails && pendingChanges.length > 0 && (
              <span className="ml-1 tabular-nums rounded-[4px] bg-[#F8F2E6] px-1.5 py-0.25 text-[11px] font-medium text-[#7F5B20]">
                {pendingChanges.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="reviews">Review History</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        {/* OVERVIEW */}
        <TabsContent value="overview" className="space-y-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
            <div className="space-y-7">
              {/* Current Baseline Specification Table */}
              <section className="space-y-3">
                <SectionHeading
                  title="Key brief specifications"
                  description={`Issued baseline ${project.baselineVersionNumber} values${
                    project.latestVersionNumber !== project.baselineVersionNumber &&
                    canSeePendingDetails
                      ? ` alongside pending ${project.latestVersionNumber} updates`
                      : ""
                  }.`}
                />
                <div className="overflow-hidden rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
                  <table className="w-full text-left text-[13.5px]">
                    <thead>
                      <tr className="border-b border-[#DFE1DC] bg-[#F9F9F6] text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                        <th className="px-5 py-2.5">Attribute</th>
                        <th className="px-5 py-2.5">
                          Baseline ({project.baselineVersionNumber})
                        </th>
                        {project.latestVersionNumber !==
                          project.baselineVersionNumber &&
                          canSeePendingDetails && (
                            <th className="px-5 py-2.5">
                              Revised ({project.latestVersionNumber})
                            </th>
                          )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE1DC]">
                      {buildSpecRows(projectVersions).map((row) => (
                        <tr key={row.label} className="hover:bg-[#F9F9F6]">
                          <td className="px-5 py-3 font-medium text-[#252D2B]">
                            <span className="block">{row.label}</span>
                            <span className="font-mono text-[11px] font-normal text-[#949993]">
                              {row.sectionRef}
                            </span>
                          </td>
                          <td className="px-5 py-3 tabular-nums text-[#5E6560]">
                            {row.baseline}
                          </td>
                          {project.latestVersionNumber !==
                            project.baselineVersionNumber &&
                            canSeePendingDetails && (
                              <td className="px-5 py-3 tabular-nums">
                                <span
                                  className={
                                    row.changed
                                      ? "font-medium text-[#252D2B]"
                                      : "text-[#777D77]"
                                  }
                                >
                                  {row.latest}
                                </span>
                                {row.changed && (
                                  <span className="ml-2 inline-flex items-center rounded-[4px] bg-[#F8F2E6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#7F5B20]">
                                    Pending
                                  </span>
                                )}
                              </td>
                            )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Change Summary Callout */}
              {canSeePendingDetails && pendingChanges.length > 0 && (
                <section className="rounded-[10px] border border-[#E5D4B3] bg-[#FBF8F1] p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <p className="text-[13.5px] font-semibold text-[#7F5B20]">
                        {pendingChanges.length} detected changes awaiting review
                      </p>
                      <p className="text-[13px] text-[#5E6560]">
                        Comparing {project.baselineVersionNumber} against{" "}
                        {project.latestVersionNumber}. Inspect side-by-side
                        document evidence and inferred department impacts.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTabChange("changes")}
                      className="shrink-0 bg-white"
                    >
                      Inspect changes
                    </Button>
                  </div>
                </section>
              )}

              {!canSeePendingDetails && (
                <PhaseNotice
                  label="Release boundary"
                  message={`As a ${user.department} member, you only see reviewer-approved updates. Unapproved drafts from revised briefs remain restricted until formally released.`}
                />
              )}
            </div>

            {/* Right Dossier Metadata */}
            <aside className="space-y-6">
              <div className="rounded-[10px] border border-[#DFE1DC] bg-white p-5 shadow-sheet space-y-4">
                <h3 className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                  Dossier record
                </h3>
                <dl className="space-y-3 text-[13px]">
                  <div className="flex justify-between gap-4 border-b border-[#DFE1DC] pb-2.5">
                    <dt className="text-[#777D77]">Organisation</dt>
                    <dd className="font-medium text-[#252D2B]">
                      {organisation.name}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-[#DFE1DC] pb-2.5">
                    <dt className="text-[#777D77]">Project code</dt>
                    <dd className="font-mono font-medium text-[#252D2B]">
                      {project.code}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-[#DFE1DC] pb-2.5">
                    <dt className="text-[#777D77]">Stage</dt>
                    <dd className="font-medium text-[#252D2B]">
                      {project.stage}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-[#DFE1DC] pb-2.5">
                    <dt className="text-[#777D77]">Documents</dt>
                    <dd className="tabular-nums font-medium text-[#252D2B]">
                      {projectDocs.length}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#777D77]">Last updated</dt>
                    <dd className="tabular-nums font-medium text-[#252D2B]">
                      {formatShortDate(project.updatedAt)}
                    </dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>
        </TabsContent>

        {/* DOCUMENTS & PREVIEW */}
        <TabsContent value="documents" className="space-y-6">
          <SectionHeading
            title="Project documents"
            count={projectDocs.length}
            description="Original baselines remain permanently accessible and are never overwritten by revised uploads."
            action={
              user.role === "designer" ? (
                <Button size="sm" onClick={() => setUploadNewOpen(true)}>
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload document</span>
                </Button>
              ) : undefined
            }
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[330px_1fr]">
            {/* Grouped Document & Version Selector List */}
            <div className="space-y-4">
              {projectDocs.map((doc) => {
                const docVersions = projectVersions.filter(
                  (v) => v.documentId === doc.id,
                );
                return (
                  <div
                    key={doc.id}
                    className="rounded-[10px] border border-[#DFE1DC] bg-white p-3.5 shadow-sheet space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[#DFE1DC] pb-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#252D2B]">
                          {doc.title}
                        </p>
                        <p className="text-[11px] text-[#777D77]">
                          {doc.category} · {docVersions.length}{" "}
                          {docVersions.length === 1 ? "version" : "versions"}
                        </p>
                      </div>
                      {user.role === "designer" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setRevisionTargetDoc(doc)}
                          className="h-7 px-2 text-[11.5px] shrink-0"
                        >
                          <Upload className="h-3 w-3" />
                          <span>New version</span>
                        </Button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {docVersions.map((ver) => {
                        const isSelected = activeVersion?.id === ver.id;
                        return (
                          <button
                            key={ver.id}
                            type="button"
                            onClick={() => setSelectedVersionId(ver.id)}
                            className={`w-full rounded-[7px] border p-2.5 text-left transition-colors cursor-pointer ${
                              isSelected
                                ? "border-[#252D2B] bg-[#F9F9F6]"
                                : "border-[#DFE1DC] bg-white hover:border-[#C9CCC6] hover:bg-[#F9F9F6]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11.5px] font-semibold text-[#252D2B]">
                                {ver.versionNumber}
                              </span>
                              <VersionStatusLabel
                                status={ver.status}
                                isBusy={comparingVersionId === ver.id}
                              />
                            </div>
                            <p className="mt-1 truncate text-[12.5px] font-medium text-[#252D2B]">
                              {ver.fileName}
                            </p>
                            <p className="mt-0.5 text-[11px] tabular-nums text-[#777D77]">
                              {ver.fileType.toUpperCase()} · {ver.uploadedByName} ·{" "}
                              {formatShortDate(ver.uploadedAt)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {projectDocs.length === 0 && (
                <EmptyState
                  icon={FileText}
                  title="No documents uploaded yet"
                  description="Upload a UTF-8 TXT or text-based PDF brief to establish Version 1."
                />
              )}
            </div>

            {/* Editorial Document Sheet Preview */}
            {activeVersion ? (
              <article className="rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFE1DC] px-6 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-[#789581]" />
                      <h3 className="truncate text-[14.5px] font-semibold text-[#252D2B]">
                        {activeVersion.fileName}
                      </h3>
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-[#777D77]">
                      {activeVersion.versionNumber} · Uploaded by{" "}
                      {activeVersion.uploadedByName} on{" "}
                      {formatDateTime(activeVersion.uploadedAt)}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#949993]">
                      <span>{activeVersion.fileType.toUpperCase()}</span>
                      <span>{formatFileSize(activeVersion.fileSizeBytes)}</span>
                      {activeVersion.checksumSha256 && (
                        <span title={`SHA-256: ${activeVersion.checksumSha256}`}>
                          SHA-256: {activeVersion.checksumSha256.slice(0, 12)}…
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <VersionStatusLabel
                      status={activeVersion.status}
                      isBusy={comparingVersionId === activeVersion.id}
                    />
                    {user.role === "designer" &&
                      activeVersion.versionIndex > 1 &&
                      activeVersion.status === "awaiting_comparison" && (
                        <Button
                          size="sm"
                          disabled={comparingVersionId === activeVersion.id}
                          onClick={() =>
                            void handleRunComparison(
                              activeVersion.documentId,
                              activeVersion.id,
                              false,
                            )
                          }
                        >
                          {comparingVersionId === activeVersion.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileDiff className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {comparingVersionId === activeVersion.id
                              ? "Comparing…"
                              : "Compare with previous"}
                          </span>
                        </Button>
                      )}
                    {user.role === "designer" &&
                      activeVersion.versionIndex > 1 &&
                      activeVersion.status === "failed" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={comparingVersionId === activeVersion.id}
                          onClick={() =>
                            void handleRunComparison(
                              activeVersion.documentId,
                              activeVersion.id,
                              true,
                            )
                          }
                        >
                          {comparingVersionId === activeVersion.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          <span>Retry comparison</span>
                        </Button>
                      )}
                    <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DFE1DC] bg-[#F9F9F6] px-2.5 py-1 text-[12px] font-medium text-[#5E6560]">
                      <Lock className="h-3 w-3" />
                      <span>Immutable</span>
                    </span>
                    {activeVersion.hasStoredFile && (
                      <Button variant="outline" size="sm" asChild>
                        <a
                          href={api.getVersionDownloadUrl(
                            activeVersion.documentId,
                            activeVersion.id,
                          )}
                          download
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </a>
                      </Button>
                    )}
                  </div>
                </div>

                <div className="px-6 py-5 space-y-5">
                  {(comparisonBannerError || activeVersion.comparisonError) && (
                    <div
                      role="alert"
                      className="flex flex-col gap-2 rounded-[8px] border border-[#E2C3BE] bg-[#F7EAE8] px-4 py-3 text-[13px] text-[#843B32] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          {comparisonBannerError ?? activeVersion.comparisonError}
                        </span>
                      </div>
                      {user.role === "designer" &&
                        activeVersion.status === "failed" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={comparingVersionId === activeVersion.id}
                            onClick={() =>
                              void handleRunComparison(
                                activeVersion.documentId,
                                activeVersion.id,
                                true,
                              )
                            }
                            className="shrink-0 bg-white"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Retry</span>
                          </Button>
                        )}
                    </div>
                  )}

                  {activeVersion.status === "processing" && (
                    <div className="flex items-center gap-2.5 rounded-[8px] border border-[#E5D4B3] bg-[#F8F2E6] px-4 py-3 text-[13px] text-[#7F5B20]">
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      <span>
                        Comparing this version against the immediately previous version…
                      </span>
                    </div>
                  )}

                  <p className="text-[13.5px] leading-relaxed text-[#5E6560]">
                    <span className="font-medium text-[#252D2B]">
                      Version note:
                    </span>{" "}
                    {activeVersion.note}
                  </p>

                  <pre className="overflow-x-auto rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] p-5 font-mono text-[12.5px] leading-[1.85] text-[#252D2B] whitespace-pre-wrap">
                    {activeVersion.fullText}
                  </pre>
                </div>
              </article>
            ) : null}
          </div>
        </TabsContent>

        {/* VERSION HISTORY */}
        <TabsContent value="versions" className="space-y-5">
          <SectionHeading
            title="Version history"
            count={projectVersions.length}
            description="Complete chronological ledger of issued baselines and revised submissions."
          />

          <div className="overflow-hidden rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-[#DFE1DC] bg-[#F9F9F6] text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                    <th className="px-5 py-3">Version</th>
                    <th className="px-5 py-3">File</th>
                    <th className="px-5 py-3">Change note</th>
                    <th className="px-5 py-3">Uploaded by</th>
                    <th className="px-5 py-3 text-right">Date & actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE1DC]">
                  {projectVersions.map((ver) => (
                    <tr key={ver.id} className="hover:bg-[#F9F9F6]">
                      <td className="px-5 py-3.5 align-top">
                        <span className="inline-flex rounded-[5px] border border-[#DFE1DC] bg-[#F9F9F6] px-2 py-0.5 font-mono text-[12px] font-medium text-[#252D2B]">
                          {ver.versionNumber}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-top">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedVersionId(ver.id);
                            handleTabChange("documents");
                          }}
                          className="text-left font-mono text-[12px] font-medium text-[#385141] hover:underline cursor-pointer"
                        >
                          {ver.fileName}
                        </button>
                        <p className="mt-0.5 text-[11.5px] text-[#949993]">
                          {ver.fileType.toUpperCase()} ·{" "}
                          {formatFileSize(ver.fileSizeBytes)}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 align-top text-[13px] text-[#5E6560] max-w-md">
                        {ver.note}
                      </td>
                      <td className="px-5 py-3.5 align-top text-[13px] text-[#252D2B] whitespace-nowrap">
                        {ver.uploadedByName}
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        <p className="tabular-nums text-[12.5px] text-[#777D77]">
                          {formatDateTime(ver.uploadedAt)}
                        </p>
                        {ver.hasStoredFile && (
                          <a
                            href={api.getVersionDownloadUrl(
                              ver.documentId,
                              ver.id,
                            )}
                            download
                            className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[#385141] hover:underline"
                          >
                            <Download className="h-3 w-3" />
                            <span>Download</span>
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* CHANGE TIMELINE & COMPARISON PREVIEW */}
        <TabsContent value="changes" className="space-y-6">
          <SectionHeading
            title="Change timeline & evidence"
            count={canSeePendingDetails ? projectChanges.length : 0}
            description={
              canSeePendingDetails
                ? "Side-by-side preview of detected differences between document versions, separating explicit facts from inferred departmental impact."
                : "Approved specification changes released to your department."
            }
          />

          {!canSeePendingDetails ? (
            <EmptyState
              icon={Lock}
              title="No approved changes released yet"
              description={`Pending comparisons on ${project.name} are visible only to Design and Review roles until formal sign-off is recorded.`}
            />
          ) : projectChanges.length === 0 ? (
            <EmptyState
              icon={History}
              title="No version comparisons yet"
              description="This project only has its initial baseline brief stored. Upload a revised version in Phase 3 to run structured change comparison."
            />
          ) : (
            <div className="space-y-4">
              <PhaseNotice
                label="Pending review"
                message="Detected changes remain pending reviewer approval and are never automatically approved or released to Marketing or Sales."
                className="mb-1"
              />

              <div className="space-y-3">
                {pendingChanges.map((change) => (
                  <ChangeEvidenceCard
                    key={change.id}
                    change={change}
                    expanded={expandedChangeIds.includes(change.id)}
                    onToggle={() => toggleExpandChange(change.id)}
                  />
                ))}
              </div>

              {unchangedItems.length > 0 && (
                <div className="pt-3 space-y-3">
                  <p className="text-[11.5px] font-medium uppercase tracking-[0.07em] text-[#777D77]">
                    Verified unchanged clauses
                  </p>
                  {unchangedItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 rounded-[9px] border border-[#DFE1DC] bg-[#F9F9F6] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 text-[12px] text-[#777D77]">
                          <span className="font-mono">
                            {item.originalEvidence.sectionRef}
                          </span>
                          <span className="text-[#C9CCC6]">·</span>
                          <span className="font-medium text-[#252D2B]">
                            {item.attribute}
                          </span>
                        </div>
                        <p className="text-[13.5px] text-[#5E6560]">
                          {item.summary}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* REVIEW HISTORY */}
        <TabsContent value="reviews" className="space-y-5">
          <SectionHeading
            title="Review history"
            count={projectReviews.length}
            description="Permanent ledger of reviewer approvals, rejections, and explanatory comments."
          />

          {projectReviews.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No review decisions recorded yet"
              description={
                pendingChanges.length > 0 && canSeePendingDetails
                  ? `${pendingChanges.length} detected changes on ${project.name} are still awaiting reviewer action in the Review Desk.`
                  : "When a reviewer approves or rejects detected changes, every decision and comment will be preserved here."
              }
              action={
                user.role === "reviewer" && pendingChanges.length > 0 ? (
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/review-desk">Open Review Desk</Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#DFE1DC] bg-[#F9F9F6] text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                      <th className="px-5 py-3">Change</th>
                      <th className="px-4 py-3">Decision</th>
                      <th className="px-4 py-3">Reviewer</th>
                      <th className="px-4 py-3">Comment</th>
                      <th className="px-5 py-3 text-right">Decided</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE1DC]">
                    {projectReviews.map((review) => {
                      const related = projectChanges.find(
                        (c) => c.id === review.changeId,
                      );
                      return (
                        <tr key={review.id} className="hover:bg-[#F9F9F6]">
                          <td className="px-5 py-3.5 align-top">
                            <p className="font-medium text-[#252D2B]">
                              {related?.summary ?? "Detected change"}
                            </p>
                            {related && (
                              <p className="mt-0.5 text-[11.5px] font-mono text-[#777D77]">
                                {related.fromVersionNumber} → {related.toVersionNumber}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <StatusBadge status={review.decision} />
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-medium text-[#252D2B]">
                              {review.reviewerName}
                            </p>
                            <p className="font-mono text-[11px] text-[#777D77]">
                              {review.reviewerEmail}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top text-[#5E6560] max-w-xs">
                            {review.comment || "—"}
                          </td>
                          <td className="px-5 py-3.5 align-top text-right tabular-nums text-[12px] text-[#777D77] whitespace-nowrap">
                            {formatDateTime(review.decidedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* ACTIVITY */}
        <TabsContent value="activity" className="space-y-5">
          <SectionHeading
            title="Audit & activity log"
            count={projectAudit.length}
            description="Chronological record of uploads, comparisons, and governance events for this project."
          />

          <div className="rounded-[10px] border border-[#DFE1DC] bg-white px-6 py-5 shadow-sheet">
            <ol className="relative space-y-5 border-l border-[#DFE1DC] pl-5 ml-1">
              {projectAudit.map((entry) => (
                <li key={entry.id} className="relative space-y-1">
                  <span
                    className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#789581] bg-white"
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[14px] font-medium text-[#252D2B]">
                      {entry.action}
                    </p>
                    <span className="tabular-nums text-[12px] text-[#949993]">
                      {formatDateTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[#5E6560]">
                    {entry.detail}
                  </p>
                  <p className="text-[12px] text-[#777D77]">
                    Actor: {entry.actorName}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </TabsContent>
      </Tabs>

      {user.role === "designer" && (
        <>
          <UploadDocumentDialog
            open={uploadNewOpen}
            onOpenChange={setUploadNewOpen}
            mode="new_document"
            projects={[project]}
            defaultProjectId={project.id}
            onUploaded={async (result) => {
              setSelectedVersionId(result.version.id);
              await refreshWorkspace();
            }}
          />
          <UploadDocumentDialog
            open={Boolean(revisionTargetDoc)}
            onOpenChange={(next) => {
              if (!next) setRevisionTargetDoc(null);
            }}
            mode="new_version"
            targetDocument={revisionTargetDoc ?? undefined}
            onUploaded={async (result) => {
              setSelectedVersionId(result.version.id);
              await refreshWorkspace();
            }}
          />
        </>
      )}
    </div>
  );
}

function VersionStatusLabel({
  status,
  isBusy,
}: {
  status: "baseline" | "compared" | "awaiting_comparison" | "processing" | "failed";
  isBusy?: boolean;
}) {
  if (isBusy || status === "processing") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#E5D4B3] bg-[#F8F2E6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#7F5B20]">
        <Loader2 className="h-2.5 w-2.5 animate-spin" />
        <span>Processing</span>
      </span>
    );
  }
  switch (status) {
    case "baseline":
      return (
        <span className="inline-flex rounded-[5px] border border-[#DFE1DC] bg-[#F9F9F6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#5E6560]">
          Baseline
        </span>
      );
    case "compared":
      return (
        <span className="inline-flex rounded-[5px] border border-[#C5D6C8] bg-[#EBF1EC] px-1.5 py-0.5 text-[10.5px] font-medium text-[#31563C]">
          Compared
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex rounded-[5px] border border-[#E2C3BE] bg-[#F7EAE8] px-1.5 py-0.5 text-[10.5px] font-medium text-[#843B32]">
          Failed
        </span>
      );
    case "awaiting_comparison":
    default:
      return (
        <span className="inline-flex rounded-[5px] border border-[#E5D4B3] bg-[#F8F2E6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#7F5B20]">
          Awaiting comparison
        </span>
      );
  }
}

function ChangeTypeBadge({ changeType }: { changeType?: string }) {
  switch (changeType) {
    case "added":
      return (
        <span className="inline-flex rounded-[4px] border border-[#C5D6C8] bg-[#EBF1EC] px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#31563C]">
          Added
        </span>
      );
    case "removed":
      return (
        <span className="inline-flex rounded-[4px] border border-[#E2C3BE] bg-[#F7EAE8] px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#843B32]">
          Removed
        </span>
      );
    case "unchanged":
      return (
        <span className="inline-flex rounded-[4px] border border-[#D9DBD5] bg-[#EFEEEA] px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#565D58]">
          Unchanged
        </span>
      );
    case "modified":
    default:
      return (
        <span className="inline-flex rounded-[4px] border border-[#E5D4B3] bg-[#F8F2E6] px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#7F5B20]">
          Modified
        </span>
      );
  }
}

interface ChangeEvidenceCardProps {
  change: DetectedChange;
  expanded: boolean;
  onToggle: () => void;
}

function ChangeEvidenceCard({
  change,
  expanded,
  onToggle,
}: ChangeEvidenceCardProps) {
  const confidencePercent =
    typeof change.confidenceScore === "number"
      ? `${Math.round(change.confidenceScore * 100)}%`
      : null;

  return (
    <article className="overflow-hidden rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
      {/* Header Row */}
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F9F9F6] sm:flex-row sm:items-start sm:justify-between cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#777D77]">
            <ChangeTypeBadge changeType={change.changeType} />
            <span className="font-mono text-[11.5px] font-medium text-[#252D2B]">
              {change.originalEvidence.sectionRef}
            </span>
            <span className="text-[#C9CCC6]">·</span>
            <span>{change.category ?? change.attribute}</span>
            <span className="text-[#C9CCC6]">·</span>
            <span className="font-mono text-[11px]">
              {change.fromVersionNumber} → {change.toVersionNumber}
            </span>
          </div>
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[#252D2B]">
            {change.summary}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] tabular-nums">
            <span
              className={
                change.previousValue
                  ? "line-through text-[#949993]"
                  : "italic text-[#949993]"
              }
            >
              {change.previousValue || "None (not present)"}
            </span>
            <span className="text-[#949993]">→</span>
            <span
              className={
                change.newValue
                  ? "font-medium text-[#252D2B]"
                  : "italic text-[#843B32]"
              }
            >
              {change.newValue || "Removed"}
            </span>
            {change.changeDelta && (
              <span className="rounded-[4px] bg-[#ECEBE6] px-1.5 py-0.5 text-[11.5px] font-medium text-[#5E6560]">
                {change.changeDelta}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <StatusBadge status={change.status} />
          <span className="text-[#777D77]">
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </div>
      </button>

      {/* Expandable Evidence & Impact Body */}
      {expanded && (
        <div className="border-t border-[#DFE1DC] bg-[#F9F9F6]/60 px-5 py-5 space-y-5">
          {/* Source Document Quotes Side-by-Side */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-[8px] border border-[#DFE1DC] bg-white p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                <span>Original · {change.fromVersionNumber}</span>
                <span className="font-mono">
                  {change.originalEvidence.sectionRef}
                </span>
              </div>
              <p className="rounded-[5px] bg-[#F7EAE8]/70 px-2.5 py-1.5 font-mono text-[12.5px] text-[#5C2B24]">
                {change.originalEvidence.quote
                  ? `“${change.originalEvidence.quote}”`
                  : "No matching clause in previous version."}
              </p>
            </div>

            <div className="rounded-[8px] border border-[#DFE1DC] bg-white p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                <span>Revised · {change.toVersionNumber}</span>
                <span className="font-mono">
                  {change.revisedEvidence.sectionRef}
                </span>
              </div>
              <p className="rounded-[5px] bg-[#EBF1EC] px-2.5 py-1.5 font-mono text-[12.5px] text-[#24432E]">
                {change.revisedEvidence.quote
                  ? `“${change.revisedEvidence.quote}”`
                  : "Clause removed or absent in revised version."}
              </p>
            </div>
          </div>

          {/* Explicit Document Fact vs Confidence & Uncertainty */}
          <div className="flex flex-col gap-2 rounded-[8px] border border-[#DFE1DC] bg-white px-4 py-3 text-[13px] sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                Explicit document change
              </p>
              <p className="text-[#252D2B]">{change.explicitFact}</p>
              {change.uncertainty && (
                <p className="inline-flex items-start gap-1.5 text-[12px] text-[#7F5B20]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>Uncertainty: {change.uncertainty}</span>
                </p>
              )}
            </div>
            <div className="shrink-0 sm:text-right">
              <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#C5D6C8] bg-[#EBF1EC] px-2 py-0.5 text-[11.5px] font-medium text-[#31563C]">
                {confidencePercent
                  ? `${confidencePercent} confidence`
                  : `${change.confidence} confidence`}
              </span>
              <p className="mt-1 text-[11.5px] text-[#777D77] max-w-[260px]">
                {change.confidenceNote}
              </p>
            </div>
          </div>

          {/* Departmental Impact */}
          {change.impacts.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                <AlertCircle className="h-3.5 w-3.5 text-[#7F5B20]" />
                <span>Departmental impact & suggested actions</span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {change.impacts.map((impact) => (
                  <div
                    key={impact.department}
                    className="rounded-[8px] border border-[#DFE1DC] bg-white p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <DeptBadge department={impact.department} />
                      <span
                        className={`text-[10.5px] font-medium ${
                          impact.isInferred
                            ? "text-[#7F5B20]"
                            : "text-[#31563C]"
                        }`}
                      >
                        {impact.isInferred ? "Inferred" : "Direct"}
                      </span>
                    </div>
                    <p className="text-[12.5px] leading-relaxed text-[#5E6560]">
                      {impact.explanation}
                    </p>
                    <p className="border-t border-[#DFE1DC] pt-2 text-[12px] leading-relaxed text-[#252D2B]">
                      <span className="font-medium">Suggested:</span>{" "}
                      {impact.suggestedAction}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function buildSpecRows(versions: { versionIndex: number; clauses: { sectionRef: string; label: string; value: string }[] }[]) {
  if (versions.length === 0) return [];
  const baseline = versions[versions.length - 1];
  const latest = versions[0];

  return baseline.clauses.map((clause) => {
    const match = latest.clauses.find((c) => c.label === clause.label);
    const latestValue = match ? match.value : clause.value;
    const isChanged =
      latest.versionIndex !== baseline.versionIndex &&
      !latestValue.toLowerCase().startsWith("unchanged") &&
      latestValue !== clause.value;

    return {
      sectionRef: clause.sectionRef,
      label: clause.label,
      baseline: clause.value,
      latest: latestValue,
      changed: isChanged,
    };
  });
}
