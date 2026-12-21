import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileDiff,
  FileText,
  Upload,
} from "lucide-react";
import { Link } from "react-router-dom";
import { DeptBadge } from "@/components/shared/DeptBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  DepartmentImpactsBarChart,
  ReviewStatusDonutChart,
} from "@/components/shared/GovernanceCharts";
import { PageHeader } from "@/components/shared/PageHeader";
import { PhaseNotice } from "@/components/shared/PhaseNotice";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Frame, FramePanel } from "@/components/ui/frame";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { formatRoleLabel, formatShortDate, getGreeting } from "@/lib/utils";

export function ProjectOfficePage() {
  const {
    user,
    organisation,
    projects,
    documents,
    documentVersions,
    detectedChanges,
    reviewDecisions,
    auditLogs,
  } = useAuth();

  if (!user || !organisation) return null;

  const isReviewer = user.role === "reviewer";
  const isDesigner = user.role === "designer";
  const isDepartmentConsumer =
    user.role === "marketing" || user.role === "sales";

  const pendingChanges = detectedChanges.filter((c) => c.status === "pending");
  const approvedForDept = detectedChanges.filter(
    (c) =>
      c.status === "approved" &&
      c.impacts.some(
        (impact) => impact.department.toLowerCase() === user.role,
      ),
  );

  const primaryProject = projects[0];
  const recentVersions = [...documentVersions].sort(
    (a, b) =>
      new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
  );
  const recentAudit = [...auditLogs].sort(
    (a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  const firstName = user.name.split(" ")[0];

  const getRoleBrief = () => {
    if (isReviewer) {
      return pendingChanges.length > 0
        ? `You have ${pendingChanges.length} detected brief changes awaiting formal review in ${organisation.name}.`
        : `All detected brief changes in ${organisation.name} are up to date. No decisions are pending.`;
    }
    if (isDesigner) {
      return `Track brief revisions, inspect detected changes, and coordinate updates across ${organisation.name} projects.`;
    }
    return `Review approved project changes relevant to ${user.department}. Pending drafts remain hidden until reviewer approval.`;
  };

  const renderPrimaryAction = () => {
    if (isReviewer && pendingChanges.length > 0) {
      return (
        <Button asChild>
          <Link to="/review-desk">
            <ClipboardCheck className="h-4 w-4" />
            <span>Open Review Desk</span>
          </Link>
        </Button>
      );
    }
    if (isDesigner && primaryProject) {
      return (
        <Button asChild>
          <Link to={`/projects/${primaryProject.id}?tab=changes`}>
            <FileDiff className="h-4 w-4" />
            <span>Inspect latest comparison</span>
          </Link>
        </Button>
      );
    }
    if (primaryProject) {
      return (
        <Button asChild>
          <Link to={`/projects/${primaryProject.id}`}>
            <Building2 className="h-4 w-4" />
            <span>Open {primaryProject.name}</span>
          </Link>
        </Button>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${organisation.name} · ${formatRoleLabel(user.role)} Office`}
        title={`${getGreeting()}, ${firstName}`}
        description={getRoleBrief()}
        action={renderPrimaryAction()}
      />

      <PhaseNotice
        label="Workspace governance"
        message={
          isDepartmentConsumer
            ? `Showing only Reviewer-approved updates affecting ${user.department}. Pending and rejected changes remain hidden until formally released.`
            : "Authenticated against Express + PostgreSQL with tenant isolation, immutable TXT/PDF uploads, Groq comparison, and Reviewer approval controls."
        }
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px]">
        {/* Primary Working Column */}
        <div className="space-y-9 min-w-0">
          {/* Role-Prioritised Queue */}
          <section className="space-y-4">
            {isDepartmentConsumer ? (
              <>
                <SectionHeading
                  title={`Approved changes for ${user.department}`}
                  count={approvedForDept.length}
                  description="Only reviewer-approved changes appear in your department feed."
                />
                {approvedForDept.length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    title={`No approved ${user.department} changes released yet`}
                    description={`Continue using the issued baseline brief for ${primaryProject?.name ?? "your projects"} until a Reviewer approves updates affecting ${user.department}.`}
                    action={
                      primaryProject && (
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/projects/${primaryProject.id}?tab=documents`}>
                            <FileText className="h-3.5 w-3.5" />
                            <span>View issued baseline brief</span>
                          </Link>
                        </Button>
                      )
                    }
                  />
                ) : (
                  <div className="divide-y divide-[#E3E5DF] overflow-hidden rounded-[10px] border border-[#D5D8D2] border-l-[3px] border-l-[#789581] bg-white shadow-sheet">
                    {approvedForDept.map((change) => {
                      const project = projects.find(
                        (p) => p.id === change.projectId,
                      );
                      const doc = documents.find(
                        (d) => d.id === change.documentId,
                      );
                      const deptImpact = change.impacts.find(
                        (imp) => imp.department.toLowerCase() === user.role,
                      );
                      const decision = reviewDecisions.find(
                        (d) =>
                          d.changeId === change.id && d.decision === "approved",
                      );
                      return (
                        <Link
                          key={change.id}
                          to={`/projects/${change.projectId}?tab=changes&change=${change.id}`}
                          className="block p-5 transition-colors hover:bg-[#F9F9F6] space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <p className="text-[12px] text-[#777D77]">
                                <span className="font-medium text-[#252D2B]">
                                  {project?.name}
                                </span>
                                <span className="mx-1.5 text-[#C9CCC6]">·</span>
                                <span>{doc?.title ?? "Project brief"}</span>
                                <span className="mx-1.5 text-[#C9CCC6]">·</span>
                                <span className="font-mono text-[11px]">
                                  {change.fromVersionNumber} → {change.toVersionNumber}
                                </span>
                              </p>
                              <p className="text-[15px] font-medium text-[#252D2B]">
                                {change.summary}
                              </p>
                            </div>
                            <StatusBadge status="approved" />
                          </div>
                          <p className="text-[13px] tabular-nums text-[#5E6560]">
                            <span className="line-through text-[#949993]">
                              {change.previousValue || "Not present"}
                            </span>
                            <span className="mx-2 text-[#949993]">→</span>
                            <span className="font-medium text-[#252D2B]">
                              {change.newValue || "Removed"}
                            </span>
                          </p>
                          {deptImpact && (
                            <div className="rounded-[7px] border border-[#DFE1DC] bg-[#F9F9F6] px-3.5 py-2.5 text-[12.5px] space-y-1">
                              <p className="text-[#5E6560]">
                                <span className="font-medium text-[#252D2B]">
                                  Suggested action:
                                </span>{" "}
                                {deptImpact.suggestedAction}
                              </p>
                              {decision && (
                                <p className="text-[11.5px] text-[#777D77]">
                                  Approved by {decision.reviewerName} ·{" "}
                                  {formatShortDate(decision.decidedAt)}
                                  {decision.comment ? ` — “${decision.comment}”` : ""}
                                </p>
                              )}
                            </div>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <SectionHeading
                  title={
                    isReviewer
                      ? "Pending changes requiring decision"
                      : "Detected changes awaiting review"
                  }
                  count={pendingChanges.length}
                  description={
                    isReviewer
                      ? "Inspect source quotes from both versions before recording an approval or rejection."
                      : "Submitted to the Review Desk. Marketing and Sales will not be notified until approved."
                  }
                  action={
                    pendingChanges.length > 0 && (
                      <Link
                        to={`/projects/${pendingChanges[0].projectId}?tab=changes`}
                        className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#385141] hover:underline"
                      >
                        <span>Open comparison</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )
                  }
                />

                {pendingChanges.length === 0 ? (
                  <EmptyState
                    icon={ClipboardCheck}
                    title="No pending changes in queue"
                    description={`All project briefs in ${organisation.name} are currently aligned with their issued baselines.`}
                    action={
                      primaryProject && (
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/projects/${primaryProject.id}`}>
                            <span>Inspect {primaryProject.name} dossier</span>
                          </Link>
                        </Button>
                      )
                    }
                  />
                ) : (
                  <div className="divide-y divide-[#E3E5DF] overflow-hidden rounded-[10px] border border-[#D5D8D2] border-l-[3px] border-l-[#B58B43] bg-white shadow-sheet">
                    {pendingChanges.map((change) => {
                      const project = projects.find(
                        (p) => p.id === change.projectId,
                      );
                      return (
                        <Link
                          key={change.id}
                          to={`/projects/${change.projectId}?tab=changes&change=${change.id}`}
                          className="group flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F9F9F6] sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#777D77]">
                              <span className="font-medium text-[#252D2B]">
                                {project?.name ?? "Project"}
                              </span>
                              <span className="text-[#C9CCC6]">·</span>
                              <span className="font-mono text-[11px]">
                                {change.fromVersionNumber} → {change.toVersionNumber}
                              </span>
                              <span className="text-[#C9CCC6]">·</span>
                              <span>{change.originalEvidence.sectionRef}</span>
                            </div>

                            <p className="text-[14.5px] font-medium leading-snug text-[#252D2B] group-hover:text-[#385141]">
                              {change.summary}
                            </p>

                            <p className="text-[13px] tabular-nums text-[#5E6560]">
                              <span className="line-through text-[#949993]">
                                {change.previousValue}
                              </span>
                              <span className="mx-2 text-[#949993]">→</span>
                              <span className="font-medium text-[#252D2B]">
                                {change.newValue}
                              </span>
                              {change.changeDelta && (
                                <span className="ml-2 text-[12px] text-[#777D77]">
                                  ({change.changeDelta})
                                </span>
                              )}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {change.impacts.map((impact) => (
                                <DeptBadge
                                  key={impact.department}
                                  department={impact.department}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                            <StatusBadge status={change.status} />
                            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#777D77] group-hover:text-[#252D2B]">
                              <span>Inspect</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>

          {/* Compact Governance Overview Charts (Reviewer/Designer only, real non-zero data) */}
          {!isDepartmentConsumer &&
            detectedChanges.some((c) => c.status !== "unchanged") && (
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <ReviewStatusDonutChart changes={detectedChanges} />
                <DepartmentImpactsBarChart changes={detectedChanges} />
              </section>
            )}

          {/* Recent Document Revisions */}
          <section className="space-y-4">
            <SectionHeading
              title="Recent project revisions"
              count={recentVersions.length}
              description="Immutable record of uploaded briefs and baselines in your organisation."
              action={
                <Link
                  to="/documents"
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#385141] hover:underline"
                >
                  <span>All documents</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />

            <Frame spacing="xs">
              <FramePanel>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-[#F9F9F6]">
                      <TableHead>Project & file</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Uploaded by</TableHead>
                      <TableHead className="text-right">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentVersions.map((ver) => {
                      const project = projects.find(
                        (p) => p.id === ver.projectId,
                      );
                      return (
                        <TableRow key={ver.id}>
                          <TableCell>
                            <Link
                              to={`/projects/${ver.projectId}?tab=versions`}
                              className="group block"
                            >
                              <p className="font-medium text-[#252D2B] group-hover:text-[#385141]">
                                {project?.name ?? "Project"}
                              </p>
                              <p className="truncate font-mono text-[11.5px] text-[#777D77]">
                                {ver.fileName}
                              </p>
                            </Link>
                          </TableCell>
                          <TableCell>
                            <span className="inline-flex items-center rounded-[5px] border border-[#DFE1DC] bg-[#F9F9F6] px-2 py-0.5 font-mono text-[11.5px] font-medium text-[#252D2B]">
                              {ver.versionNumber}
                            </span>
                          </TableCell>
                          <TableCell className="text-[#5E6560]">
                            {ver.uploadedByName}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-[#777D77] whitespace-nowrap">
                            {formatShortDate(ver.uploadedAt)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </FramePanel>
            </Frame>
          </section>
        </div>

        {/* Right Context Column */}
        <aside className="space-y-8">
          {/* Active Project Dossiers */}
          <section className="space-y-3">
            <SectionHeading
              title="Project dossiers"
              count={projects.length}
            />
            <div className="space-y-2.5">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="group block rounded-[10px] border border-[#D5D8D2] bg-white p-4 shadow-sheet transition-colors hover:border-[#252D2B]/45"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#5E6560]">
                        <span className="rounded-[4px] bg-[#EFEFE9] px-1.5 py-0.5 font-medium text-[#1D2422]">
                          {project.code}
                        </span>
                        <span>{project.stage}</span>
                      </p>
                      <h3 className="mt-1.5 text-[15.5px] font-semibold tracking-[-0.015em] text-[#1D2422] group-hover:text-[#385141]">
                        {project.name}
                      </h3>
                    </div>
                    <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#8C938D] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#1D2422]" />
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#666C66]">
                    {project.location}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-[#E3E5DF] pt-2.5 text-[12px] text-[#5E6560]">
                    <span>
                      Baseline{" "}
                      <span className="font-mono font-medium text-[#1D2422]">
                        {project.baselineVersionNumber}
                      </span>
                    </span>
                    <span>
                      Latest{" "}
                      <span className="font-mono font-semibold text-[#1D2422]">
                        {project.latestVersionNumber}
                      </span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Designer Quick Action Note */}
          {isDesigner && (
            <section className="rounded-[10px] border border-[#DFE1DC] bg-[#F9F9F6] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#252D2B]">
                <Upload className="h-3.5 w-3.5 text-[#789581]" />
                <span>Upload brief revisions</span>
              </div>
              <p className="text-[12.5px] leading-relaxed text-[#5E6560]">
                Upload UTF-8 TXT or text-based PDF documents with immutable version history and SHA-256 checksums.
              </p>
              <Button variant="outline" size="sm" asChild className="w-full">
                <Link to="/documents">Open document archive</Link>
              </Button>
            </section>
          )}

          {/* Recent Activity Log */}
          <section className="space-y-3">
            <SectionHeading title="Recent activity" />
            <ol className="relative space-y-4 border-l border-[#C9CCC6] pl-4 ml-1">
              {recentAudit.map((entry) => (
                <li key={entry.id} className="relative space-y-0.5">
                  <span
                    className="absolute -left-[20.5px] top-1.5 h-2 w-2 rounded-full border-2 border-[#789581] bg-[#F4F3EF]"
                    aria-hidden="true"
                  />
                  <p className="text-[13px] font-semibold leading-snug text-[#1D2422]">
                    {entry.action}
                  </p>
                  <p className="text-[12px] leading-relaxed text-[#5E6560]">
                    {entry.detail}
                  </p>
                  <p className="pt-0.5 text-[11px] tabular-nums text-[#777D77]">
                    {entry.actorName} · {formatShortDate(entry.timestamp)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
