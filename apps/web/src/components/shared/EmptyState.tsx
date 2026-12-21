import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[10px] border border-dashed border-[#C9CCC6] bg-[#F9F9F6] px-6 py-12 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#DFE1DC] bg-white text-[#777D77]">
        <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
      </div>
      <h3 className="text-[14.5px] font-medium text-[#252D2B]">{title}</h3>
      <p className="mt-1 max-w-md text-[13.5px] leading-relaxed text-[#777D77]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
