import { cn } from "@/lib/utils";

interface AnimatedListProps {
  children: React.ReactNode[];
  className?: string;
}

/**
 * Adapted from the supplied Magic UI AnimatedList component with calm,
 * reduced-motion-safe entrance transitions (no hover scaling or glow effects).
 */
export function AnimatedList({ children, className }: AnimatedListProps) {
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {children.map((child, idx) => (
        <div
          key={idx}
          className="pcd-list-item"
          style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}
