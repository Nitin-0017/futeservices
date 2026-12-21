import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface PhaseNoticeProps {
  label?: string;
  message: string;
  className?: string;
}

export function PhaseNotice({
  label = "Phase 1 preview",
  message,
  className,
}: PhaseNoticeProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-[8px] border border-[#DFE1DC] bg-[#F9F9F6] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#5E6560]",
        className,
      )}
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#789581]" aria-hidden="true" />
      <p>
        <span className="font-medium text-[#252D2B]">{label}:</span> {message}
      </p>
    </div>
  );
}
