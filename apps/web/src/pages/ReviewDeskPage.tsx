import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  Lock,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { DeptBadge } from "@/components/shared/DeptBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatDateTime, formatRoleLabel, formatShortDate } from "@/lib/utils";
import type {
  ChangeStatus,
  Department,
  ReviewHistoryEntry,
  ReviewQueueChange,
} from "@/types/domain";

const DEPARTMENTS: Department[] = ["Design", "Marketing", "Sales", "Commercial"];

export function ReviewDeskPage() {
  const { user, organisation, projects, refreshWorkspace } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get("tab") === "history" ? "history" : "queue";
  const initialStatus = (searchParams.get("status") as ChangeStatus | "all") || "pending";
  const initialChangeId = searchParams.get("change");

  const [mainTab, setMainTab] = useState<"queue" | "history">(initialTab);
  const [statusFilter, setStatusFilter] = useState<ChangeStatus | "all">(initialStatus);
  const [projectFilter, setProjectFilter] = useState<string>("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [changes, setChanges] = useState<ReviewQueueChange[]>([]);
  const [history, setHistory] = useState<ReviewHistoryEntry[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedChangeId, setSelectedChangeId] = useState<string | null>(
    initialChangeId,
  );
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Decision dialog state
  const [dialogMode, setDialogMode] = useState<"approved" | "rejected" | null>(
    null,
  );
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const isReviewer = user?.role === "reviewer";
  const isDesigner = user?.role === "designer";
  const canAccessDesk = isReviewer || isDesigner;

  const fetchQueue = useCallback(async () => {
    if (!canAccessDesk) return;
    setLoadingQueue(true);
    setLoadError(null);
    try {
      const res = await api.listChanges({
        status: statusFilter,
        projectId: projectFilter || undefined,
        department: (departmentFilter || undefined) as Department | undefined,
        category: categoryFilter || undefined,
        search: searchQuery || undefined,
      });
      setChanges(res.changes);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Unable to load review queue from the server.",
      );
    } finally {
      setLoadingQueue(false);
    }
  }, [
    canAccessDesk,
    statusFilter,
    projectFilter,
    departmentFilter,
    categoryFilter,
    searchQuery,
  ]);

  const fetchHistory = useCallback(async () => {
    if (!canAccessDesk) return;
    setLoadingHistory(true);
    try {
      const res = await api.listReviewHistory();
      setHistory(res.history);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Unable to load review decision history.",
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [canAccessDesk]);

  useEffect(() => {
    void fetchQueue();
  }, [fetchQueue]);

  useEffect(() => {
    if (mainTab === "history") {
      void fetchHistory();
    }
  }, [mainTab, fetchHistory]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const c of changes) {
      if (c.category) set.add(c.category);
    }
    return Array.from(set).sort();
  }, [changes]);

  const selectedChange = useMemo(() => {
    if (!selectedChangeId) return changes[0] ?? null;
    return changes.find((c) => c.id === selectedChangeId) ?? null;
  }, [changes, selectedChangeId]);

  if (!user || !organisation) return null;

  if (!canAccessDesk) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={organisation.name}
          title="Review Desk"
          description="Restricted governance workflow for reviewers and design submitters."
        />
        <EmptyState
          icon={Lock}
          title="Reviewer access required"
          description={`Your current role (${formatRoleLabel(user.role)}) cannot access pending reviews or approve/reject project changes. Only approved changes appear in your Project Office.`}
          action={
            <Button variant="outline" size="sm" asChild>
              <Link to="/">Return to Project Office</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const openDecisionDialog = (mode: "approved" | "rejected") => {
    setComment("");
    setDecisionError(null);
    setDialogMode(mode);
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChange || !dialogMode) return;

    const trimmed = comment.trim();
    if (dialogMode === "rejected" && trimmed.length < 3) {
      setDecisionError(
        "Please provide a meaningful rejection reason (at least 3 characters).",
      );
      return;
    }

    setSubmitting(true);
    setDecisionError(null);

    try {
      await api.decideChange(selectedChange.id, {
        decision: dialogMode,
        comment: trimmed,
      });

      setActionSuccess(
        dialogMode === "approved"
          ? `Approved “${selectedChange.attribute}”. Relevant departments have been notified.`
          : `Rejected “${selectedChange.attribute}”. The Design team has been notified with your reason.`,
      );

      setDialogMode(null);
      setComment("");
      setSelectedChangeId(null);

      await Promise.all([fetchQueue(), fetchHistory(), refreshWorkspace()]);
    } catch (err) {
      setDecisionError(
        err instanceof Error
          ? err.message
          : "Unable to record decision. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const clearFilters = () => {
    setProjectFilter("");
    setDepartmentFilter("");
    setCategoryFilter("");
    setSearchQuery("");
  };

  const hasFilters = Boolean(
    projectFilter || departmentFilter || categoryFilter || searchQuery.trim(),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${organisation.name} · ${isReviewer ? "Decision authority" : "Read-only submission status"}`}
        title="Review Desk"
        description={
          isReviewer
            ? "Inspect source evidence and departmental impacts before approving or rejecting detected changes."
            : "Monitor review outcomes for changes submitted from your design revisions. Only Reviewers can approve or reject."
        }
      />

      {actionSuccess && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[8px] border border-[#C5D6C8] bg-[#EBF1EC] px-4 py-3 text-[13px] text-[#31563C]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            aria-label="Dismiss notice"
            className="rounded-[5px] p-1 hover:bg-[#DDE7DE] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[8px] border border-[#E2C3BE] bg-[#F7EAE8] px-4 py-3 text-[13px] text-[#843B32]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      <Tabs
        value={mainTab}
        onValueChange={(next) => {
          const val = next === "history" ? "history" : "queue";
          setMainTab(val);
          const params = new URLSearchParams(searchParams);
          params.set("tab", val);
          setSearchParams(params, { replace: true });
        }}
      >
        <TabsList>
          <TabsTrigger value="queue">Review Queue</TabsTrigger>
          <TabsTrigger value="history">
            <History className="h-3.5 w-3.5 mr-1" />
            <span>Review History</span>
          </TabsTrigger>
        </TabsList>

        {/* REVIEW QUEUE */}
        <TabsContent value="queue" className="space-y-5">
          {/* Status Pills + Filters */}
          <div className="flex flex-col gap-3 rounded-[10px] border border-[#DFE1DC] bg-white p-4 shadow-sheet">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { value: "pending", label: "Pending review" },
                    { value: "approved", label: "Approved" },
                    { value: "rejected", label: "Rejected" },
                    { value: "all", label: "All statuses" },
                  ] as const
                ).map((item) => {
                  const active = statusFilter === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        setStatusFilter(item.value);
                        setSelectedChangeId(null);
                      }}
                      className={`rounded-[6px] border px-2.5 py-1 text-[12.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[#252D2B] bg-[#252D2B] text-white"
                          : "border-[#DFE1DC] bg-[#F9F9F6] text-[#5E6560] hover:border-[#C9CCC6] hover:text-[#252D2B]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-[12px] font-medium text-[#385141] hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_180px_160px_160px]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#949993]" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search description, project, or document…"
                  className="pl-8 h-9 text-[13px]"
                />
              </div>

              <select
                aria-label="Filter by project"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="h-9 rounded-[7px] border border-[#DFE1DC] bg-white px-2.5 text-[13px] text-[#252D2B] focus-visible:border-[#789581] focus-visible:outline-none"
              >
                <option value="">All projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by department"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="h-9 rounded-[7px] border border-[#DFE1DC] bg-white px-2.5 text-[13px] text-[#252D2B] focus-visible:border-[#789581] focus-visible:outline-none"
              >
                <option value="">All departments</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-[7px] border border-[#DFE1DC] bg-white px-2.5 text-[13px] text-[#252D2B] focus-visible:border-[#789581] focus-visible:outline-none"
              >
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loadingQueue ? (
            <div className="space-y-3 rounded-[10px] border border-[#DFE1DC] bg-white p-5">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-2/3" />
            </div>
          ) : changes.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title={
                statusFilter === "pending"
                  ? "No pending changes awaiting review"
                  : "No matching changes found"
              }
              description={
                hasFilters
                  ? "Try clearing your search or filters to view other changes."
                  : `There are currently no ${statusFilter === "all" ? "" : statusFilter + " "}changes in ${organisation.name}.`
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.05fr_0.95fr]">
              {/* Queue Data Table */}
              <div className="overflow-hidden rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet h-fit">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#DFE1DC] bg-[#F9F9F6] text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                        <th className="px-4 py-2.5">Change</th>
                        <th className="px-3 py-2.5">Departments</th>
                        <th className="px-3 py-2.5 text-right">Confidence</th>
                        <th className="px-4 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE1DC]">
                      {changes.map((item) => {
                        const isSelected = selectedChange?.id === item.id;
                        const confPct =
                          typeof item.confidenceScore === "number"
                            ? `${Math.round(item.confidenceScore * 100)}%`
                            : item.confidence;
                        return (
                          <tr
                            key={item.id}
                            onClick={() => setSelectedChangeId(item.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-[#EBF0EC]/65"
                                : "hover:bg-[#F9F9F6]"
                            }`}
                          >
                            <td className="px-4 py-3 align-top">
                              <p className="font-medium leading-snug text-[#252D2B]">
                                {item.summary}
                              </p>
                              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-[#777D77]">
                                <span>{item.projectName}</span>
                                <span>·</span>
                                <span className="truncate max-w-[160px]">
                                  {item.documentTitle}
                                </span>
                                <span>·</span>
                                <span className="font-mono">
                                  {item.fromVersionNumber}→{item.toVersionNumber}
                                </span>
                              </p>
                              <p className="mt-0.5 text-[11px] tabular-nums text-[#949993]">
                                {item.category ?? item.attribute} ·{" "}
                                {formatShortDate(item.detectedAt)}
                              </p>
                            </td>
                            <td className="px-3 py-3 align-top">
                              <div className="flex flex-wrap gap-1">
                                {item.impacts.length > 0 ? (
                                  item.impacts.map((imp) => (
                                    <DeptBadge
                                      key={imp.department}
                                      department={imp.department}
                                    />
                                  ))
                                ) : (
                                  <span className="text-[11.5px] text-[#949993]">
                                    —
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 align-top text-right tabular-nums text-[12px] text-[#5E6560] whitespace-nowrap">
                              {confPct}
                            </td>
                            <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                              <StatusBadge status={item.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detail & Side-by-Side Evidence Panel */}
              {selectedChange && (
                <aside className="rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet p-5 space-y-5 h-fit">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFE1DC] pb-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#777D77]">
                        <span className="rounded-[4px] border border-[#DFE1DC] bg-[#F9F9F6] px-1.5 py-0.5 font-medium uppercase tracking-[0.04em] text-[#252D2B]">
                          {selectedChange.changeType ?? "modified"}
                        </span>
                        <span>{selectedChange.category ?? selectedChange.attribute}</span>
                        <span>·</span>
                        <span className="font-mono">
                          {selectedChange.originalEvidence.sectionRef}
                        </span>
                      </div>
                      <h2 className="text-[16.5px] font-semibold leading-snug tracking-[-0.015em] text-[#252D2B]">
                        {selectedChange.summary}
                      </h2>
                      <p className="text-[12px] text-[#777D77]">
                        {selectedChange.projectName} · {selectedChange.documentTitle} ·{" "}
                        <span className="font-mono">
                          {selectedChange.fromVersionNumber} → {selectedChange.toVersionNumber}
                        </span>
                      </p>
                    </div>
                    <StatusBadge status={selectedChange.status} />
                  </div>

                  {/* Reviewer Actions */}
                  {isReviewer && selectedChange.status === "pending" && (
                    <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] p-3">
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => openDecisionDialog("approved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve change</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => openDecisionDialog("rejected")}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject change</span>
                      </Button>
                      <span className="ml-auto text-[11.5px] text-[#777D77]">
                        Decision is recorded permanently
                      </span>
                    </div>
                  )}

                  {/* Recorded Decision Banner */}
                  {selectedChange.latestDecision && (
                    <div
                      className={`rounded-[8px] border p-3.5 text-[12.5px] space-y-1 ${
                        selectedChange.latestDecision.decision === "approved"
                          ? "border-[#C5D6C8] bg-[#EBF1EC] text-[#31563C]"
                          : "border-[#E2C3BE] bg-[#F7EAE8] text-[#843B32]"
                      }`}
                    >
                      <p className="font-semibold">
                        {selectedChange.latestDecision.decision === "approved"
                          ? "Approved"
                          : "Rejected"}{" "}
                        by {selectedChange.latestDecision.reviewerName} ·{" "}
                        <span className="font-normal tabular-nums">
                          {formatDateTime(selectedChange.latestDecision.decidedAt)}
                        </span>
                      </p>
                      {selectedChange.latestDecision.comment && (
                        <p className="leading-relaxed">
                          Comment: {selectedChange.latestDecision.comment}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Old vs New Side-by-Side Comparison */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                      Old vs new comparison
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-[8px] border border-[#E2C3BE] bg-[#F7EAE8]/55 p-3 space-y-1.5">
                        <p className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#843B32]">
                          Previous · {selectedChange.fromVersionNumber}
                        </p>
                        <p className="text-[13.5px] font-medium text-[#252D2B]">
                          {selectedChange.previousValue || (
                            <span className="italic text-[#777D77]">
                              Not present
                            </span>
                          )}
                        </p>
                        <p className="rounded-[5px] bg-white/80 px-2 py-1.5 font-mono text-[11.5px] text-[#5C2B24]">
                          {selectedChange.originalEvidence.quote
                            ? `“${selectedChange.originalEvidence.quote}”`
                            : "Exact evidence unavailable in previous document."}
                        </p>
                      </div>

                      <div className="rounded-[8px] border border-[#C5D6C8] bg-[#EBF1EC]/65 p-3 space-y-1.5">
                        <p className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#31563C]">
                          Revised · {selectedChange.toVersionNumber}
                        </p>
                        <p className="text-[13.5px] font-medium text-[#252D2B]">
                          {selectedChange.newValue || (
                            <span className="italic text-[#843B32]">
                              Removed
                            </span>
                          )}
                        </p>
                        <p className="rounded-[5px] bg-white/80 px-2 py-1.5 font-mono text-[11.5px] text-[#24432E]">
                          {selectedChange.revisedEvidence.quote
                            ? `“${selectedChange.revisedEvidence.quote}”`
                            : "Exact evidence unavailable in revised document."}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Explanation, Confidence & Uncertainty */}
                  <div className="rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] p-3.5 space-y-2 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#252D2B]">
                        Explicit change note
                      </span>
                      <span className="rounded-[4px] border border-[#DFE1DC] bg-white px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[#5E6560]">
                        {typeof selectedChange.confidenceScore === "number"
                          ? `${Math.round(selectedChange.confidenceScore * 100)}% confidence`
                          : `${selectedChange.confidence} confidence`}
                      </span>
                    </div>
                    <p className="leading-relaxed text-[#5E6560]">
                      {selectedChange.explicitFact}
                    </p>
                    {selectedChange.uncertainty && (
                      <p className="flex items-start gap-1.5 text-[#7F5B20]">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>Uncertainty: {selectedChange.uncertainty}</span>
                      </p>
                    )}
                  </div>

                  {/* Department Impacts */}
                  {selectedChange.impacts.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                        Department impacts & suggested actions
                      </p>
                      <div className="space-y-2">
                        {selectedChange.impacts.map((imp) => (
                          <div
                            key={imp.department}
                            className="rounded-[8px] border border-[#DFE1DC] bg-white p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <DeptBadge department={imp.department} />
                              <span
                                className={`text-[10.5px] font-medium ${
                                  imp.isInferred
                                    ? "text-[#7F5B20]"
                                    : "text-[#31563C]"
                                }`}
                              >
                                {imp.isInferred
                                  ? "Inferred impact"
                                  : "Direct impact"}
                              </span>
                            </div>
                            <p className="text-[12.5px] leading-relaxed text-[#5E6560]">
                              {imp.explanation}
                            </p>
                            <p className="text-[12px] text-[#252D2B]">
                              <span className="font-medium">Suggested:</span>{" "}
                              {imp.suggestedAction}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </aside>
              )}
            </div>
          )}
        </TabsContent>

        {/* REVIEW HISTORY */}
        <TabsContent value="history" className="space-y-4">
          {loadingHistory ? (
            <div className="space-y-3 rounded-[10px] border border-[#DFE1DC] bg-white p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : history.length === 0 ? (
            <EmptyState
              icon={History}
              title="No review decisions recorded yet"
              description="Once a Reviewer approves or rejects a pending change, the permanent decision record will appear here."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#DFE1DC] bg-[#F9F9F6] text-[11px] font-medium uppercase tracking-[0.06em] text-[#777D77]">
                      <th className="px-4 py-2.5">Change & document</th>
                      <th className="px-3 py-2.5">Transition</th>
                      <th className="px-3 py-2.5">Reviewer</th>
                      <th className="px-3 py-2.5">Comment</th>
                      <th className="px-4 py-2.5 text-right">Decided</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE1DC]">
                    {history.map((entry) => (
                      <tr key={entry.id} className="hover:bg-[#F9F9F6]">
                        <td className="px-4 py-3 align-top">
                          <p className="font-medium text-[#252D2B]">
                            {entry.changeSummary}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-[#777D77]">
                            {entry.projectName} · {entry.documentTitle} ·{" "}
                            <span className="font-mono">
                              {entry.fromVersionNumber}→{entry.toVersionNumber}
                            </span>
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11.5px] text-[#949993]">
                              Pending
                            </span>
                            <span className="text-[#C9CCC6]">→</span>
                            <StatusBadge status={entry.decision} />
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <p className="font-medium text-[#252D2B]">
                            {entry.reviewerName}
                          </p>
                          <p className="font-mono text-[11px] text-[#777D77]">
                            {entry.reviewerEmail}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top text-[#5E6560] max-w-xs">
                          {entry.comment || "—"}
                        </td>
                        <td className="px-4 py-3 align-top text-right tabular-nums text-[12px] text-[#777D77] whitespace-nowrap">
                          {formatDateTime(entry.decidedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Approve / Reject Confirmation Dialog */}
      <Dialog
        open={Boolean(dialogMode)}
        onOpenChange={(open) => !submitting && !open && setDialogMode(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialogMode === "approved"
                ? "Confirm approval"
                : "Reject detected change"}
            </DialogTitle>
            <DialogDescription>
              {dialogMode === "approved"
                ? "Approving makes this change visible to affected departments (Marketing and/or Sales) and notifies them immediately. This decision cannot be undone."
                : "Rejecting keeps this change hidden from Marketing and Sales and notifies the Design team with your reason."}
            </DialogDescription>
          </DialogHeader>

          {selectedChange && (
            <form onSubmit={(e) => void handleConfirmDecision(e)} className="space-y-4">
              <div className="rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] p-3 text-[12.5px] space-y-1">
                <p className="font-medium text-[#252D2B]">
                  {selectedChange.summary}
                </p>
                <p className="tabular-nums text-[#5E6560]">
                  <span className="line-through text-[#949993]">
                    {selectedChange.previousValue || "None"}
                  </span>
                  <span className="mx-1.5">→</span>
                  <span className="font-medium text-[#252D2B]">
                    {selectedChange.newValue || "Removed"}
                  </span>
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="decision-comment">
                  {dialogMode === "approved"
                    ? "Reviewer comment (optional)"
                    : "Rejection reason (required)"}
                </Label>
                <textarea
                  id="decision-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  disabled={submitting}
                  placeholder={
                    dialogMode === "approved"
                      ? "Add context for affected departments…"
                      : "Explain why this change is rejected so Design can revise…"
                  }
                  className="w-full rounded-[7px] border border-[#DFE1DC] bg-white px-3 py-2 text-[13.5px] text-[#252D2B] placeholder:text-[#949993] focus-visible:border-[#789581] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789581]/20"
                />
              </div>

              {decisionError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[7px] border border-[#E2C3BE] bg-[#F7EAE8] px-3 py-2 text-[12.5px] text-[#843B32]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{decisionError}</span>
                </div>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => setDialogMode(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={dialogMode === "approved" ? "accent" : "destructive"}
                  disabled={submitting}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {dialogMode === "approved"
                      ? "Confirm approve"
                      : "Confirm reject"}
                  </span>
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
