import * as React from "react";
import { cn } from "@/lib/utils";

const Frame = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { spacing?: "none" | "xs" | "sm" }
>(({ className, spacing = "none", ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-[11px] border border-[#D5D8D2] bg-[#EAEBE5]/75",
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
      "overflow-hidden rounded-[8px] border border-[#D5D8D2] bg-white shadow-sheet",
      className,
    )}
    {...props}
  />
));
FramePanel.displayName = "FramePanel";

export { Frame, FramePanel };
