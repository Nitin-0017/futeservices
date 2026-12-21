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
        "flex items-start gap-2.5 rounded-[8px] border border-[#D5D8D2] border-l-[3px] border-l-[#789581] bg-[#ECECE6]/65 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#4F5651]",
        className,
      )}
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5E7C68]" aria-hidden="true" />
      <p>
        <span className="font-semibold text-[#1D2422]">{label}:</span> {message}
      </p>
    </div>
  );
}
