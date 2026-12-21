import { useState } from "react";
import {
  ArrowRight,
  Bell,
  CheckCheck,
  Download,
  FileDiff,
  FileText,
  Lock,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatedList } from "@/components/shared/AnimatedList";
import { DeptBadge } from "@/components/shared/DeptBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { FileTree, type TreeViewElement } from "@/components/shared/FileTree";
import { PageHeader } from "@/components/shared/PageHeader";
import { PhaseNotice } from "@/components/shared/PhaseNotice";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { UploadDocumentDialog } from "@/components/shared/UploadDocumentDialog";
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
import { api } from "@/lib/api";
import {
  formatDateTime,
  formatFileSize,
  formatRoleLabel,
  formatShortDate,
} from "@/lib/utils";
import type { ProjectDocument } from "@/types/domain";

export function DocumentsPage() {
  const navigate = useNavigate();
  const {
    user,
    organisation,
    projects,
    documents,
    documentVersions,
    refreshWorkspace,
  } = useAuth();
  const [uploadNewOpen, setUploadNewOpen] = useState(false);
  const [revisionTargetDoc, setRevisionTargetDoc] =
    useState<ProjectDocument | null>(null);

  if (!user || !organisation) return null;

  const isDesigner = user.role === "designer";

  const rows = documents.map((doc) => {
    const project = projects.find((p) => p.id === doc.projectId);
    const versions = documentVersions
      .filter((v) => v.documentId === doc.id)
      .sort((a, b) => b.versionIndex - a.versionIndex);
    const latest = versions[0];
    return { doc, project, versions, latest };
  });

  const versionRouteMap = new Map<string, string>();
  const initialExpandedIds: string[] = [`org:${organisation.id}`];

  const treeElements: TreeViewElement[] = [
    {
      id: `org:${organisation.id}`,
      name: organisation.name,
      type: "folder",
      isSelectable: false,
      children: projects.map((project) => {
        const projKey = `proj:${project.id}`;
        initialExpandedIds.push(projKey);
        const projDocs = documents.filter((d) => d.projectId === project.id);
        return {
          id: projKey,
          name: project.name,
          meta: project.code,
          type: "folder" as const,
          isSelectable: false,
          children: projDocs.map((doc) => {
            const docKey = `doc:${doc.id}`;
            initialExpandedIds.push(docKey);
            const docVersions = documentVersions
              .filter((v) => v.documentId === doc.id)
              .sort((a, b) => b.versionIndex - a.versionIndex);
            return {
              id: docKey,
              name: doc.title,
              meta: `${docVersions.length}v`,
              type: "folder" as const,
              isSelectable: false,
              children: docVersions.map((ver) => {
                const verKey = `ver:${ver.id}`;
                versionRouteMap.set(
                  verKey,
                  `/projects/${project.id}?tab=documents&version=${ver.id}`,
                );
                return {
                  id: verKey,
                  name: ver.fileName,
                  meta: ver.versionNumber,
                  type: "file" as const,
                };
              }),
            };
          }),
        };
      }),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={organisation.name}
        title="Documents & Versions"
        description="Immutable version ledger for project briefs stored in your organisation. Original baselines are never overwritten."
        action={
          isDesigner && projects.length > 0 ? (
            <Button onClick={() => setUploadNewOpen(true)}>
              <Upload className="h-4 w-4" />
              <span>Upload document</span>
            </Button>
          ) : undefined
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents uploaded yet"
          description={
            isDesigner
              ? "Upload a UTF-8 TXT or text-based PDF brief to establish Version 1."
              : "Project documents uploaded by your Design team will appear here."
          }
          action={
            isDesigner && projects.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUploadNewOpen(true)}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload first document</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[248px_1fr]">
          <aside className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#565D58]">
                Repository tree
              </p>
              <span className="font-mono text-[10.5px] text-[#777D77]">
                {documents.length} docs
              </span>
            </div>
            <FileTree
              elements={treeElements}
              initialExpandedIds={initialExpandedIds}
              onSelect={(element) => {
                const href = versionRouteMap.get(element.id);
                if (href) navigate(href);
              }}
            />
          </aside>

          <Frame spacing="xs" className="h-fit min-w-0">
            <FramePanel>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-[#F0F0EB]">
                    <TableHead>Document</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead className="hidden 2xl:table-cell">Uploaded by</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ doc, project, latest, versions }) => (
                    <TableRow key={doc.id}>
                      <TableCell className="min-w-[180px]">
                        <Link
                          to={`/projects/${doc.projectId}?tab=documents`}
                          className="group block"
                        >
                          <p className="font-semibold text-[#1D2422] group-hover:text-[#385141]">
                            {doc.title}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-[#666C66]">
                            {doc.category} · {latest ? latest.fileType.toUpperCase() : "—"} ·{" "}
                            {versions.length} {versions.length === 1 ? "version" : "versions"}
                          </p>
                        </Link>
                      </TableCell>
                      <TableCell className="text-[#565D58] whitespace-nowrap">
                        {project?.name ?? "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {latest ? (
                          <div>
                            <span className="inline-flex rounded-[5px] border border-[#D5D8D2] bg-[#F0F0EB] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#1D2422]">
                              {latest.versionNumber}
                            </span>
                            <p className="mt-0.5 text-[11px] tabular-nums text-[#777D77]">
                              {formatFileSize(latest.fileSizeBytes)}
                            </p>
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="hidden 2xl:table-cell text-[#565D58]">
                        <p className="text-[12.5px] font-medium text-[#1D2422]">
                          {latest?.uploadedByName ?? "—"}
                        </p>
                        <p className="text-[11px] tabular-nums text-[#777D77]">
                          {latest ? formatDateTime(latest.uploadedAt) : ""}
                        </p>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                          {isDesigner && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setRevisionTargetDoc(doc)}
                              className="h-8 px-2.5 text-[12px]"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              <span>New version</span>
                            </Button>
                          )}
                          {latest?.hasStoredFile && (
                            <Button
                              variant="ghost"
                              size="sm"
                              asChild
                              className="h-8 px-2 text-[12px]"
                            >
                              <a
                                href={api.getVersionDownloadUrl(doc.id, latest.id)}
                                download
                                title="Download latest original file"
                                aria-label={`Download ${doc.title}`}
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span className="sr-only sm:not-sr-only">Download</span>
                              </a>
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            asChild
                            className="h-8 px-2.5 text-[12px]"
                          >
                            <Link to={`/projects/${doc.projectId}?tab=documents`}>
                              Open
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </FramePanel>
          </Frame>
        </div>
      )}

      {isDesigner && (
        <>
          <UploadDocumentDialog
            open={uploadNewOpen}
            onOpenChange={setUploadNewOpen}
            mode="new_document"
            projects={projects}
            defaultProjectId={projects[0]?.id}
            onUploaded={async () => {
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
            onUploaded={async () => {
              await refreshWorkspace();
            }}
          />
        </>
      )}
    </div>
  );
}

export function ChangeIntelligencePage() {
  const { user, organisation, projects, detectedChanges } = useAuth();
  if (!user || !organisation) return null;

  const isDeptConsumer = user.role === "marketing" || user.role === "sales";
  const visibleChanges = isDeptConsumer
    ? detectedChanges.filter((c) => c.status === "approved")
    : detectedChanges.filter((c) => c.status !== "unchanged");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={organisation.name}
        title="Change Intelligence"
        description={
          isDeptConsumer
            ? `Approved specification changes and departmental actions released for ${user.department}.`
            : "Cross-project index of detected specification changes, source evidence, and inferred departmental impact."
        }
      />

      <PhaseNotice
        label="Governance boundary"
        message="AI comparisons run exclusively on the backend and remain pending review until a Reviewer approves them. Marketing and Sales only see approved department-relevant changes."
      />

      {visibleChanges.length === 0 ? (
        <EmptyState
          icon={isDeptConsumer ? Lock : FileDiff}
          title={
            isDeptConsumer
              ? `No approved changes released for ${user.department}`
              : "No changes detected yet"
          }
          description={
            isDeptConsumer
              ? "Pending brief revisions remain restricted until a reviewer formally approves them."
              : "Upload a revised version alongside an existing project baseline to run change detection."
          }
        />
      ) : (
        <div className="divide-y divide-[#E3E5DF] overflow-hidden rounded-[10px] border border-[#D5D8D2] bg-white shadow-sheet">
          {visibleChanges.map((change) => {
            const project = projects.find((p) => p.id === change.projectId);
            return (
              <Link
                key={change.id}
                to={`/projects/${change.projectId}?tab=changes&change=${change.id}`}
                className="group flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F5F5F0] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#666C66]">
                    <span className="font-semibold text-[#1D2422]">
                      {project?.name}
                    </span>
                    <span className="text-[#C9CCC6]">·</span>
                    <span className="rounded-[4px] bg-[#EFEFE9] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#3B4440]">
                      {change.fromVersionNumber} → {change.toVersionNumber}
                    </span>
                    <span className="text-[#C9CCC6]">·</span>
                    <span className="font-mono text-[11px]">
                      {change.originalEvidence.sectionRef}
                    </span>
                  </div>
                  <p className="text-[15px] font-semibold text-[#1D2422] group-hover:text-[#385141]">
                    {change.summary}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] tabular-nums">
                    <span className="rounded-[4px] bg-[#F7EAE8] px-1.5 py-0.5 line-through text-[#843B32]">
                      {change.previousValue || "Not present"}
                    </span>
                    <span className="text-[#949993]">→</span>
                    <span className="rounded-[4px] bg-[#EBF1EC] px-1.5 py-0.5 font-medium text-[#24432E]">
                      {change.newValue || "Removed"}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {change.impacts.map((imp) => (
                      <DeptBadge
                        key={imp.department}
                        department={imp.department}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                  <StatusBadge status={change.status} />
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#777D77] group-hover:text-[#252D2B]">
                    <span>Inspect evidence</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const {
    user,
    organisation,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();

  if (!user || !organisation) return null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${organisation.name} · ${formatRoleLabel(user.role)}`}
        title="Notifications"
        description="In-app updates scoped strictly to your organisation and role permissions."
        action={
          unreadNotificationCount > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={markAllNotificationsRead}
            >
              <CheckCheck className="h-4 w-4" />
              <span>Mark all read</span>
            </Button>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="You will be notified here when relevant brief revisions or approved changes are released."
        />
      ) : (
        <AnimatedList>
          {notifications.map((item) => (
            <Link
              key={item.id}
              to={item.href}
              onClick={() => markNotificationRead(item.id)}
              className={`flex items-start gap-3 rounded-[10px] border px-5 py-4 shadow-sheet transition-colors ${
                item.read
                  ? "border-[#DFE1DC] bg-[#FAF9F6] hover:bg-white"
                  : "border-[#D5D8D2] border-l-[3px] border-l-[#789581] bg-white hover:bg-[#F5F5F0]"
              }`}
            >
              <span
                className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
                  item.read ? "bg-[#D5D8D2]" : "bg-[#789581]"
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p
                    className={`text-[14px] ${
                      item.read
                        ? "font-medium text-[#565D58]"
                        : "font-semibold text-[#1D2422]"
                    }`}
                  >
                    {item.title}
                  </p>
                  <span className="tabular-nums text-[12px] text-[#777D77]">
                    {formatShortDate(item.createdAt)}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-[#5E6560]">
                  {item.body}
                </p>
              </div>
            </Link>
          ))}
        </AnimatedList>
      )}
    </div>
  );
}

export function OrganisationSettingsPage() {
  const { organisation, organisationMembers, user } = useAuth();
  if (!organisation || !user) return null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Tenant configuration"
        title="Organisation Settings"
        description={`Workspace boundary and assigned member roles for ${organisation.name}.`}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        <section className="space-y-4">
          <SectionHeading
            title="Organisation members"
            count={organisationMembers.length}
            description="Users from other organisations are never listed or permitted access."
          />

          <div className="divide-y divide-[#E3E5DF] overflow-hidden rounded-[10px] border border-[#D5D8D2] bg-white shadow-sheet">
            {organisationMembers.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#F5F5F0]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[12px] font-semibold ${
                      member.id === user.id
                        ? "bg-[#1D2422] text-[#F4F3EF]"
                        : "border border-[#D5D8D2] bg-[#EBF0EC] text-[#31563C]"
                    }`}
                  >
                    {member.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-[#1D2422]">
                      {member.name}
                      {member.id === user.id && (
                        <span className="ml-2 rounded-[4px] bg-[#EBF0EC] px-1.5 py-0.5 text-[10.5px] font-medium text-[#31563C]">
                          You
                        </span>
                      )}
                    </p>
                    <p className="truncate font-mono text-[11.5px] text-[#666C66]">
                      {member.email}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <DeptBadge department={member.department} />
                  <span className="rounded-[5px] border border-[#D5D8D2] bg-[#F0F0EB] px-2 py-0.5 text-[11.5px] font-semibold text-[#1D2422]">
                    {formatRoleLabel(member.role)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="overflow-hidden rounded-[10px] border border-[#D5D8D2] bg-white shadow-sheet">
            <div className="flex items-center gap-2 border-b border-[#2B3531] bg-[#1D2422] px-5 py-3 text-[13px] font-semibold text-[#F4F3EF]">
              <ShieldCheck className="h-4 w-4 text-[#9AB6A3]" />
              <span>Tenant profile</span>
            </div>
            <dl className="space-y-2.5 p-5 text-[13px]">
              <div className="border-b border-[#E3E5DF] pb-2">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#777D77]">
                  Name
                </dt>
                <dd className="mt-0.5 font-semibold text-[#1D2422]">
                  {organisation.name}
                </dd>
              </div>
              <div className="border-b border-[#E3E5DF] pb-2">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#777D77]">
                  Tenant code
                </dt>
                <dd className="mt-0.5 font-mono font-medium text-[#1D2422]">
                  {organisation.code}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#777D77]">
                  Portfolio
                </dt>
                <dd className="mt-0.5 text-[#565D58]">{organisation.region}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[10px] border border-[#D5D8D2] border-l-[3px] border-l-[#789581] bg-[#ECECE6]/65 p-4 text-[12.5px] leading-relaxed text-[#4F5651]">
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#1D2422]">
              <Users className="h-3.5 w-3.5 text-[#5E7C68]" />
              <span>Server-side enforcement</span>
            </div>
            Organisation membership and RBAC checks are enforced on the Express API and backed by composite PostgreSQL foreign keys.
          </div>
        </aside>
      </div>
    </div>
  );
}
