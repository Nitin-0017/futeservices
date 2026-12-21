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
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[270px_1fr]">
          <aside className="space-y-2.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
              Repository navigator
            </p>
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
                  <TableRow className="hover:bg-[#F9F9F6]">
                    <TableHead>Document name</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Latest version</TableHead>
                    <TableHead>Last uploaded by</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ doc, project, latest, versions }) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <Link
                          to={`/projects/${doc.projectId}?tab=documents`}
                          className="group block"
                        >
                          <p className="font-medium text-[#252D2B] group-hover:text-[#385141]">
                            {doc.title}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#777D77]">
                            {doc.category} · {versions.length}{" "}
                            {versions.length === 1 ? "version" : "versions"}
                          </p>
                        </Link>
                      </TableCell>
                      <TableCell className="text-[#5E6560]">
                        {project?.name ?? "—"}
                      </TableCell>
                      <TableCell className="font-mono text-[12px] text-[#5E6560]">
                        {latest ? latest.fileType.toUpperCase() : "—"}
                      </TableCell>
                      <TableCell>
                        {latest ? (
                          <div>
                            <span className="inline-flex rounded-[5px] border border-[#DFE1DC] bg-[#F9F9F6] px-2 py-0.5 font-mono text-[12px] font-medium text-[#252D2B]">
                              {latest.versionNumber}
                            </span>
                            <p className="mt-0.5 text-[11.5px] tabular-nums text-[#949993]">
                              {formatFileSize(latest.fileSizeBytes)}
                            </p>
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-[#5E6560]">
                        <p className="text-[13px] text-[#252D2B]">
                          {latest?.uploadedByName ?? "—"}
                        </p>
                        <p className="text-[11.5px] tabular-nums text-[#949993]">
                          {latest ? formatDateTime(latest.uploadedAt) : ""}
                        </p>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {isDesigner && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setRevisionTargetDoc(doc)}
                            >
                              <Upload className="h-3.5 w-3.5" />
                              <span>New version</span>
                            </Button>
                          )}
                          {latest?.hasStoredFile && (
                            <Button variant="ghost" size="sm" asChild>
                              <a
                                href={api.getVersionDownloadUrl(doc.id, latest.id)}
                                download
                                title="Download latest original file"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Download</span>
                              </a>
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" asChild>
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
        <div className="divide-y divide-[#DFE1DC] rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
          {visibleChanges.map((change) => {
            const project = projects.find((p) => p.id === change.projectId);
            return (
              <Link
                key={change.id}
                to={`/projects/${change.projectId}?tab=changes&change=${change.id}`}
                className="group flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F9F9F6] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#777D77]">
                    <span className="font-medium text-[#252D2B]">
                      {project?.name}
                    </span>
                    <span className="text-[#C9CCC6]">·</span>
                    <span className="font-mono text-[11px]">
                      {change.fromVersionNumber} → {change.toVersionNumber}
                    </span>
                    <span className="text-[#C9CCC6]">·</span>
                    <span className="font-mono text-[11px]">
                      {change.originalEvidence.sectionRef}
                    </span>
                  </div>
                  <p className="text-[15px] font-medium text-[#252D2B] group-hover:text-[#385141]">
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
              className="flex items-start gap-3 rounded-[10px] border border-[#DFE1DC] bg-white px-5 py-4 shadow-sheet transition-colors hover:bg-[#F9F9F6]"
            >
              <span
                className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
                  item.read ? "bg-[#DFE1DC]" : "bg-[#789581]"
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[14px] font-medium text-[#252D2B]">
                    {item.title}
                  </p>
                  <span className="tabular-nums text-[12px] text-[#949993]">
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

          <div className="divide-y divide-[#DFE1DC] rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
            {organisationMembers.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#EBF0EC] text-[12px] font-semibold text-[#385141]">
                    {member.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[#252D2B]">
                      {member.name}
                      {member.id === user.id && (
                        <span className="ml-2 text-[11px] font-normal text-[#789581]">
                          (You)
                        </span>
                      )}
                    </p>
                    <p className="truncate font-mono text-[11.5px] text-[#777D77]">
                      {member.email}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <DeptBadge department={member.department} />
                  <span className="rounded-[5px] border border-[#DFE1DC] bg-white px-2 py-0.5 text-[11.5px] font-medium text-[#252D2B]">
                    {formatRoleLabel(member.role)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-[10px] border border-[#DFE1DC] bg-white p-5 shadow-sheet space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#252D2B]">
              <ShieldCheck className="h-4 w-4 text-[#789581]" />
              <span>Tenant profile</span>
            </div>
            <dl className="space-y-2.5 text-[13px]">
              <div className="border-b border-[#DFE1DC] pb-2">
                <dt className="text-[11.5px] text-[#777D77]">Name</dt>
                <dd className="font-medium text-[#252D2B]">
                  {organisation.name}
                </dd>
              </div>
              <div className="border-b border-[#DFE1DC] pb-2">
                <dt className="text-[11.5px] text-[#777D77]">Tenant code</dt>
                <dd className="font-mono font-medium text-[#252D2B]">
                  {organisation.code}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#777D77]">Portfolio</dt>
                <dd className="text-[#5E6560]">{organisation.region}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[10px] border border-[#DFE1DC] bg-[#F9F9F6] p-4 text-[12.5px] leading-relaxed text-[#5E6560]">
            <div className="mb-1.5 flex items-center gap-1.5 font-medium text-[#252D2B]">
              <Users className="h-3.5 w-3.5 text-[#789581]" />
              <span>Server-side enforcement</span>
            </div>
            Organisation membership and RBAC checks are enforced on the Express API and backed by composite PostgreSQL foreign keys.
          </div>
        </aside>
      </div>
    </div>
  );
}
