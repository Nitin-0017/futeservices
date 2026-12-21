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
        "inline-flex items-center rounded-[5px] border border-[#D5D8D2] bg-[#F0F0EB] px-2 py-0.5 text-[11.5px] font-medium text-[#3B4440] whitespace-nowrap",
        className,
      )}
    >
      {department}
    </span>
  );
}
