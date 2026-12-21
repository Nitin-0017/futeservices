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
        "overflow-hidden rounded-[10px] border border-[#D5D8D2] bg-white shadow-sheet",
        className,
      )}
    >
      <div className="grid grid-cols-1 divide-y divide-[#D5D8D2] md:grid-cols-2 md:divide-x md:divide-y-0">
        {/* Previous Version Pane */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 border-b border-[#D5D8D2] bg-[#F0F0EB] px-3.5 py-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#843B32]" />
              <span className="truncate font-mono text-[11.5px] font-semibold text-[#1D2422]">
                {beforeLabel}
              </span>
            </div>
            <span className="shrink-0 rounded-[4px] bg-[#F7EAE8] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#843B32]">
              {sectionRef || "Before"}
            </span>
          </div>

          <div className="p-3 font-mono text-[12px] leading-[1.65] overflow-x-auto bg-[#FFFEFD]">
            {hasBefore ? (
              <div className="space-y-1">
                {beforeLines.map((line, index) => (
                  <div
                    key={index}
                    className={cn(
                      "flex items-start gap-2.5 rounded-[5px] px-2.5 py-1.5",
                      changeType === "unchanged"
                        ? "bg-[#F4F3EF] text-[#565D58]"
                        : "border-l-2 border-[#C27A71] bg-[#F7EAE8]/90 text-[#662922]",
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
          <div className="flex items-center justify-between gap-2 border-b border-[#D5D8D2] bg-[#F0F0EB] px-3.5 py-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#31563C]" />
              <span className="truncate font-mono text-[11.5px] font-semibold text-[#1D2422]">
                {afterLabel}
              </span>
            </div>
            <span className="shrink-0 rounded-[4px] bg-[#EBF1EC] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#31563C]">
              {sectionRef || "After"}
            </span>
          </div>

          <div className="p-3 font-mono text-[12px] leading-[1.65] overflow-x-auto bg-[#FEFFFE]">
            {hasAfter ? (
              <div className="space-y-1">
                {afterLines.map((line, index) => (
                  <div
                    key={index}
                    className={cn(
                      "flex items-start gap-2.5 rounded-[5px] px-2.5 py-1.5",
                      changeType === "unchanged"
                        ? "bg-[#F4F3EF] text-[#565D58]"
                        : "border-l-2 border-[#789581] bg-[#EBF1EC] text-[#21402B]",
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
