import { ArrowUpRight, Building2, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { formatShortDate } from "@/lib/utils";

export function ProjectsListPage() {
  const { organisation, projects, detectedChanges, documentVersions } = useAuth();

  if (!organisation) return null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={organisation.name}
        title="Projects"
        description={`Every project dossier assigned to ${organisation.name}. Other organisations' projects are strictly isolated and never accessible here.`}
      />

      {projects.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No projects registered"
          description="Projects created for your organisation will appear here as structured living dossiers."
        />
      ) : (
        <div className="space-y-4">
          {projects.map((project) => {
            const pendingCount = detectedChanges.filter(
              (c) => c.projectId === project.id && c.status === "pending",
            ).length;
            const versionCount = documentVersions.filter(
              (v) => v.projectId === project.id,
            ).length;

            return (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="group block overflow-hidden rounded-[10px] border border-[#D5D8D2] bg-white shadow-sheet transition-colors hover:border-[#252D2B]/45"
              >
                <div className="p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="max-w-2xl space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#666C66]">
                        <span className="rounded-[4px] bg-[#1D2422] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#F4F3EF]">
                          {project.code}
                        </span>
                        <span className="text-[#C9CCC6]">·</span>
                        <span className="font-medium text-[#3B4440]">
                          {project.assetType}
                        </span>
                        <span className="text-[#C9CCC6]">·</span>
                        <span>{project.location}</span>
                      </div>

                      <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1D2422] group-hover:text-[#385141]">
                        {project.name}
                      </h2>

                      <p className="text-[14px] leading-relaxed text-[#565D58]">
                        {project.summary}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                      {pendingCount > 0 ? (
                        <StatusBadge status="pending" />
                      ) : (
                        <span className="inline-flex items-center rounded-[6px] border border-[#D5D8D2] bg-[#F0F0EB] px-2.5 py-0.5 text-[12px] font-medium text-[#3B4440]">
                          {project.stage}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#5E6560] group-hover:text-[#1D2422]">
                        <span>Open dossier</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </div>

                {/* Structured Specification Strip */}
                <dl className="grid grid-cols-1 gap-4 border-t border-[#E3E5DF] bg-[#FAF9F6] px-6 py-4 text-[13px] sm:grid-cols-4">
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#777D77]">
                      Versions stored
                    </dt>
                    <dd className="mt-1 inline-flex items-center gap-1.5 font-medium tabular-nums text-[#1D2422]">
                      <FileText className="h-3.5 w-3.5 text-[#5E7C68]" />
                      <span>
                        {versionCount} ({project.baselineVersionNumber} → {project.latestVersionNumber})
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#777D77]">
                      Entrance facade
                    </dt>
                    <dd className="mt-1 font-medium text-[#1D2422]">
                      {project.specs.entranceFacade.split(" (")[0]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#777D77]">
                      Clubhouse area
                    </dt>
                    <dd className="mt-1 font-medium tabular-nums text-[#1D2422]">
                      {project.specs.clubhouseArea.split(" (")[0]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#777D77]">
                      Last updated
                    </dt>
                    <dd className="mt-1 font-medium tabular-nums text-[#1D2422]">
                      {formatShortDate(project.updatedAt)}
                    </dd>
                  </div>
                </dl>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
