import { cn } from "@/lib/utils";
import type { Department } from "@/types/domain";

interface DeptBadgeProps {
  department: Department;
  className?: string;
}

export function DeptBadge({ department, className }: DeptBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[5px] border border-[#DFE1DC] bg-[#F9F9F6] px-2 py-0.5 text-[11.5px] font-medium text-[#5E6560] whitespace-nowrap",
        className,
      )}
    >
      {department}
    </span>
  );
}
