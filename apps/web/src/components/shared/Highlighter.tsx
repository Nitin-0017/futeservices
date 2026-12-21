import { cn } from "@/lib/utils";

interface HighlighterProps {
  children: React.ReactNode;
  action?: "highlight" | "underline";
  tone?: "sage" | "amber" | "red";
  className?: string;
}

const TONE_CLASSES = {
  sage: {
    highlight: "bg-[#EBF1EC] text-[#25452F] px-1.5 py-0.5 rounded-[4px]",
    underline: "underline decoration-[#789581] decoration-2 underline-offset-4",
  },
  amber: {
    highlight: "bg-[#F8F2E6] text-[#735118] px-1.5 py-0.5 rounded-[4px]",
    underline: "underline decoration-[#C79A4B] decoration-2 underline-offset-4",
  },
  red: {
    highlight: "bg-[#F7EAE8] text-[#7A322A] px-1.5 py-0.5 rounded-[4px]",
    underline: "underline decoration-[#C27A71] decoration-2 underline-offset-4",
  },
} as const;

/**
 * Adapted from the supplied Magic UI Highlighter component using Project Change
 * Desk's restrained sage, amber, and muted terracotta palette.
 */
export function Highlighter({
  children,
  action = "highlight",
  tone = "sage",
  className,
}: HighlighterProps) {
  return (
    <mark
      className={cn(
        "bg-transparent font-medium",
        TONE_CLASSES[tone][action],
        className,
      )}
    >
      {children}
    </mark>
  );
}
