import * as React from "react";
import { cn } from "@/lib/utils";

const Frame = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { spacing?: "none" | "xs" | "sm" }
>(({ className, spacing = "none", ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-[11px] border border-[#DFE1DC] bg-[#F9F9F6]",
      spacing === "xs" && "p-1",
      spacing === "sm" && "p-1.5",
      className,
    )}
    {...props}
  />
));
Frame.displayName = "Frame";

const FramePanel = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "overflow-hidden rounded-[8px] border border-[#DFE1DC] bg-white shadow-sheet",
      className,
    )}
    {...props}
  />
));
FramePanel.displayName = "FramePanel";

export { Frame, FramePanel };
