import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";

interface CodeComparisonProps {
  beforeLabel: string;
  afterLabel: string;
  beforeValue: string;
  afterValue: string;
  beforeEvidence: string;
  afterEvidence: string;
  sectionRef?: string;
  changeType?: "added" | "removed" | "modified" | "unchanged";
  className?: string;
}

/**
 * Adapted from the supplied Magic UI CodeComparison component for real-estate
 * document version comparison. Displays real source excerpts side by side with
 * semantic added/removed/modified line highlighting.
 */
export function CodeComparison({
  beforeLabel,
  afterLabel,
  beforeValue,
  afterValue,
  beforeEvidence,
  afterEvidence,
  sectionRef,
  changeType = "modified",
  className,
}: CodeComparisonProps) {
  const beforeLines = (beforeEvidence || beforeValue || "").split("\n").filter(Boolean);
  const afterLines = (afterEvidence || afterValue || "").split("\n").filter(Boolean);

  const hasBefore = beforeLines.length > 0;
  const hasAfter = afterLines.length > 0;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[10px] border border-[#DFE1DC] bg-white shadow-sheet",
        className,
      )}
    >
      <div className="grid grid-cols-1 divide-y divide-[#DFE1DC] md:grid-cols-2 md:divide-x md:divide-y-0">
        {/* Previous Version Pane */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 border-b border-[#DFE1DC] bg-[#F9F9F6] px-3.5 py-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#777D77]" />
              <span className="truncate font-mono text-[11.5px] font-medium text-[#252D2B]">
                {beforeLabel}
              </span>
            </div>
            <span className="shrink-0 text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#843B32]">
              {sectionRef || "Before"}
            </span>
          </div>

          <div className="p-3 font-mono text-[12px] leading-[1.65] overflow-x-auto">
            {hasBefore ? (
              <div className="space-y-1">
                {beforeLines.map((line, index) => (
                  <div
                    key={index}
                    className={cn(
                      "flex items-start gap-2.5 rounded-[5px] px-2 py-1",
                      changeType === "unchanged"
                        ? "bg-[#F9F9F6] text-[#5E6560]"
                        : "bg-[#F7EAE8]/75 text-[#6D2E27]",
                    )}
                  >
                    <span className="select-none shrink-0 font-semibold opacity-65">
                      {changeType === "unchanged" ? " " : "−"}
                    </span>
                    <span className="break-words">{line}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-2 py-3 italic font-sans text-[12.5px] text-[#777D77]">
                Exact evidence unavailable in previous version.
              </p>
            )}
          </div>
        </div>

        {/* Revised Version Pane */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 border-b border-[#DFE1DC] bg-[#F9F9F6] px-3.5 py-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#789581]" />
              <span className="truncate font-mono text-[11.5px] font-medium text-[#252D2B]">
                {afterLabel}
              </span>
            </div>
            <span className="shrink-0 text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#31563C]">
              {sectionRef || "After"}
            </span>
          </div>

          <div className="p-3 font-mono text-[12px] leading-[1.65] overflow-x-auto">
            {hasAfter ? (
              <div className="space-y-1">
                {afterLines.map((line, index) => (
                  <div
                    key={index}
                    className={cn(
                      "flex items-start gap-2.5 rounded-[5px] px-2 py-1",
                      changeType === "unchanged"
                        ? "bg-[#F9F9F6] text-[#5E6560]"
                        : "bg-[#EBF1EC]/85 text-[#264730]",
                    )}
                  >
                    <span className="select-none shrink-0 font-semibold opacity-65">
                      {changeType === "unchanged" ? " " : "+"}
                    </span>
                    <span className="break-words">{line}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-2 py-3 italic font-sans text-[12.5px] text-[#777D77]">
                Clause absent or removed in revised version.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
