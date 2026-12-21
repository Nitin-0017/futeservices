import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[7px] text-[13.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#789581] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#252D2B] text-white hover:bg-[#333D3A]",
        accent: "bg-[#789581] text-white hover:bg-[#64806D]",
        outline:
          "border border-[#DFE1DC] bg-white text-[#252D2B] hover:bg-[#F9F9F6] hover:border-[#C9CCC6]",
        subtle:
          "bg-[#ECEBE6] text-[#252D2B] hover:bg-[#E3E2DC]",
        ghost:
          "text-[#5E6560] hover:bg-[#ECEBE6]/80 hover:text-[#252D2B]",
        destructive:
          "border border-[#E2C3BE] bg-[#F7EAE8] text-[#843B32] hover:bg-[#F0DCD9]",
        link: "text-[#385141] underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        default: "h-9 px-3.5 py-2",
        sm: "h-8 px-3 text-[12.5px] rounded-[6px]",
        lg: "h-10 px-5 text-[14px]",
        icon: "h-8 w-8 rounded-[6px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
