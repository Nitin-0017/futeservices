import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-[7px] border border-[#DFE1DC] bg-white px-3 py-1.5 text-[13.5px] text-[#252D2B] placeholder:text-[#949993] transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium hover:border-[#C9CCC6] focus-visible:border-[#789581] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789581]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
