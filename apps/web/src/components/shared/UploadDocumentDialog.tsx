import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Upload, X } from "lucide-react";
import { AnimatedCircularProgressBar } from "@/components/shared/AnimatedCircularProgressBar";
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
import { api, type UploadDocumentResult } from "@/lib/api";
import { cn, formatFileSize } from "@/lib/utils";
import type { Project, ProjectDocument } from "@/types/domain";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const EMPTY_PROJECTS: Project[] = [];

type CategoryValue =
  | "PROJECT_BRIEF"
  | "DESIGN_ADDENDUM"
  | "LAUNCH_SPECIFICATION";

interface UploadDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "new_document" | "new_version";
  projects?: Project[];
  defaultProjectId?: string;
  targetDocument?: ProjectDocument;
  onUploaded?: (result: UploadDocumentResult) => void;
}

export function UploadDocumentDialog({
  open,
  onOpenChange,
  mode,
  projects = EMPTY_PROJECTS,
  defaultProjectId,
  targetDocument,
  onUploaded,
}: UploadDocumentDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState(
    defaultProjectId ?? projects[0]?.id ?? "",
  );
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryValue>("PROJECT_BRIEF");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successVersion, setSuccessVersion] = useState<string | null>(null);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setSelectedProjectId(defaultProjectId ?? projects[0]?.id ?? "");
      setTitle("");
      setCategory("PROJECT_BRIEF");
      setNote("");
      setFile(null);
      setProgress(0);
      setError(null);
      setSuccessVersion(null);
      setIsDragging(false);
    }
    wasOpenRef.current = open;
  }, [open, defaultProjectId, projects]);

  const validateAndSelectFile = (candidate: File | null) => {
    setError(null);
    setSuccessVersion(null);

    if (!candidate) {
      setFile(null);
      return;
    }

    const lower = candidate.name.toLowerCase();
    if (!lower.endsWith(".txt") && !lower.endsWith(".pdf")) {
      setError("Only .txt and text-based .pdf files are supported.");
      return;
    }

    if (candidate.size === 0) {
      setError("The selected file is empty.");
      return;
    }

    if (candidate.size > MAX_BYTES) {
      setError("File exceeds the 10 MB maximum upload size.");
      return;
    }

    setFile(candidate);
    if (mode === "new_document" && !title.trim()) {
      const stem = candidate.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      if (stem) setTitle(stem);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!file) {
      setError("Select a .txt or text-based .pdf file to upload.");
      return;
    }

    if (mode === "new_document") {
      if (!selectedProjectId) {
        setError("Select a project for this document.");
        return;
      }
      if (title.trim().length < 2) {
        setError("Enter a document name of at least 2 characters.");
        return;
      }
    }

    if (mode === "new_version" && !targetDocument) {
      setError("Target document could not be identified.");
      return;
    }

    setSubmitting(true);
    setProgress(5);

    try {
      const result =
        mode === "new_document"
          ? await api.uploadDocument(selectedProjectId, {
              title: title.trim(),
              category,
              note,
              file,
              onProgress: (pct) => setProgress(pct),
            })
          : await api.uploadDocumentVersion(targetDocument!.id, {
              note,
              file,
              onProgress: (pct) => setProgress(pct),
            });

      setProgress(100);
      setSuccessVersion(result.version.versionNumber);
      onUploaded?.(result);

      setTimeout(() => {
        onOpenChange(false);
      }, 650);
    } catch (err) {
      setProgress(0);
      setError(
        err instanceof Error
          ? err.message
          : "Upload failed. Please check the file and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "new_document"
              ? "Upload project document"
              : "Upload revised version"}
          </DialogTitle>
          <DialogDescription>
            {mode === "new_document"
              ? "Create a new immutable Version 1 baseline from a UTF-8 TXT or text-based PDF file."
              : `Append a new immutable version to “${targetDocument?.title ?? "document"}”. Previous versions remain preserved.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === "new_document" && (
            <>
              {projects.length > 1 && (
                <div className="space-y-1.5">
                  <Label htmlFor="upload-project">Project</Label>
                  <select
                    id="upload-project"
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    disabled={submitting}
                    className="flex h-9 w-full rounded-[7px] border border-[#DFE1DC] bg-white px-3 text-[13.5px] text-[#252D2B] focus-visible:border-[#789581] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789581]/20"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
                <div className="space-y-1.5">
                  <Label htmlFor="upload-title">Document name</Label>
                  <Input
                    id="upload-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Cedar Heights — Facade Addendum"
                    disabled={submitting}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="upload-category">Category</Label>
                  <select
                    id="upload-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CategoryValue)}
                    disabled={submitting}
                    className="flex h-9 w-full rounded-[7px] border border-[#DFE1DC] bg-white px-2.5 text-[13px] text-[#252D2B] focus-visible:border-[#789581] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789581]/20"
                  >
                    <option value="PROJECT_BRIEF">Project Brief</option>
                    <option value="DESIGN_ADDENDUM">Design Addendum</option>
                    <option value="LAUNCH_SPECIFICATION">Launch Spec</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Drag-and-drop file selector */}
          <div className="space-y-1.5">
            <Label>Source file</Label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!submitting) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (!submitting) {
                  validateAndSelectFile(e.dataTransfer.files?.[0] ?? null);
                }
              }}
              className={cn(
                "relative flex flex-col items-center justify-center rounded-[9px] border border-dashed px-5 py-6 text-center transition-colors",
                isDragging
                  ? "border-[#789581] bg-[#EBF0EC]/60"
                  : file
                    ? "border-[#789581] bg-[#F9F9F6]"
                    : "border-[#C9CCC6] bg-[#F9F9F6] hover:border-[#789581]",
              )}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".txt,.pdf,text/plain,application/pdf"
                disabled={submitting}
                className="sr-only"
                onChange={(e) => {
                  validateAndSelectFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />

              {file ? (
                <div className="flex w-full items-center justify-between gap-3 text-left">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border border-[#DFE1DC] bg-white text-[#789581]">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[12.5px] font-medium text-[#252D2B]">
                        {file.name}
                      </p>
                      <p className="text-[11.5px] tabular-nums text-[#777D77]">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                  </div>
                  {!submitting && (
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      aria-label="Remove selected file"
                      className="rounded-[5px] p-1 text-[#777D77] hover:bg-[#ECEBE6] hover:text-[#252D2B] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <Upload className="mb-2 h-5 w-5 text-[#789581]" strokeWidth={1.75} />
                  <p className="text-[13.5px] font-medium text-[#252D2B]">
                    Drop a file here or{" "}
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="text-[#385141] underline underline-offset-2 hover:text-[#252D2B] cursor-pointer"
                    >
                      browse files
                    </button>
                  </p>
                  <p className="mt-1 text-[12px] text-[#777D77]">
                    UTF-8 TXT or text-based PDF · Maximum 10 MB
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="upload-note">
              Version note <span className="font-normal text-[#949993]">(optional)</span>
            </Label>
            <Input
              id="upload-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === "new_document"
                  ? "Initial baseline issued by design team"
                  : "Describe what changed in this revision"
              }
              disabled={submitting}
            />
          </div>

          {/* Real XHR Upload Progress Indicator */}
          {submitting && (
            <div className="flex items-center gap-3.5 rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] px-4 py-3">
              <AnimatedCircularProgressBar value={progress} size={52} strokeWidth={5} />
              <div className="min-w-0 space-y-0.5">
                <p className="text-[13px] font-medium text-[#252D2B]">
                  {progress < 100
                    ? "Uploading source document…"
                    : "Extracting text and storing version…"}
                </p>
                <p className="text-[12px] text-[#777D77]">
                  Calculating SHA-256 checksum and preserving immutable copy.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[7px] border border-[#E2C3BE] bg-[#F7EAE8] px-3 py-2.5 text-[12.5px] text-[#843B32]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successVersion && (
            <div className="flex items-center gap-2 rounded-[7px] border border-[#C5D6C8] bg-[#EBF1EC] px-3 py-2.5 text-[12.5px] font-medium text-[#31563C]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Stored successfully as immutable version {successVersion}.</span>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !file}>
              <Upload className="h-4 w-4" />
              <span>
                {submitting
                  ? "Uploading…"
                  : mode === "new_document"
                    ? "Upload document"
                    : "Upload version"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
