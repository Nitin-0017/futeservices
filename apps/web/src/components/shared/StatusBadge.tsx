import { CheckCircle2, Clock3, MinusCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChangeStatus } from "@/types/domain";

interface StatusBadgeProps {
  status: ChangeStatus;
  className?: string;
}

const STATUS_CONFIG: Record<
  ChangeStatus,
  { label: string; icon: typeof Clock3; styles: string }
> = {
  pending: {
    label: "Pending review",
    icon: Clock3,
    styles:
      "bg-[#F8F2E6] text-[#7F5B20] border-[#E5D4B3]",
  },
  approved: {
    label: "Approved",
    icon: CheckCircle2,
    styles:
      "bg-[#EBF1EC] text-[#31563C] border-[#C5D6C8]",
  },
  rejected: {
    label: "Rejected",
    icon: XCircle,
    styles:
      "bg-[#F7EAE8] text-[#843B32] border-[#E2C3BE]",
  },
  unchanged: {
    label: "Unchanged",
    icon: MinusCircle,
    styles:
      "bg-[#EFEEEA] text-[#565D58] border-[#D9DBD5]",
  },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[12px] font-medium leading-tight whitespace-nowrap",
        config.styles,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
