import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  title: string;
  count?: number;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeading({
  title,
  count,
  description,
  action,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex items-end justify-between gap-4 pb-2.5 border-b border-[#D5D8D2]",
        className,
      )}
    >
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-[14.5px] font-semibold tracking-[-0.012em] text-[#1D2422]">
            {title}
          </h2>
          {typeof count === "number" && (
            <span className="tabular-nums rounded-[5px] bg-[#252D2B]/[0.07] px-1.5 py-0.5 text-[11px] font-semibold text-[#3B4440]">
              {count}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-0.5 text-[13px] text-[#666C66]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
