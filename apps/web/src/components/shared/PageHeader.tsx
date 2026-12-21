import { cn } from "@/lib/utils";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  meta,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 border-b border-[#D5D8D2] pb-5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="max-w-2xl space-y-1.5">
        {eyebrow && (
          <p className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[#5E6560]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#789581]" aria-hidden="true" />
            <span>{eyebrow}</span>
          </p>
        )}
        <h1 className="text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#1D2422] sm:text-[28px]">
          {title}
        </h1>
        <p className="text-[14.5px] leading-[1.55] text-[#565D58]">
          {description}
        </p>
        {meta && <div className="pt-1">{meta}</div>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </header>
  );
}
