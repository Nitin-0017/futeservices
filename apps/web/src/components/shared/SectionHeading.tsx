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
        "flex items-end justify-between gap-4 pb-3 border-b border-[#DFE1DC]",
        className,
      )}
    >
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#252D2B]">
            {title}
          </h2>
          {typeof count === "number" && (
            <span className="tabular-nums rounded-[5px] bg-[#ECEBE6] px-1.5 py-0.5 text-[11.5px] font-medium text-[#5E6560]">
              {count}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-0.5 text-[13px] text-[#777D77]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
