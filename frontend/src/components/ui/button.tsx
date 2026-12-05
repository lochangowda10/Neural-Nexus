import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-sans text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--cta-bg)] text-[var(--cta-fg)] hover:bg-[var(--cta-hover)] shadow-sm",
        paper:
          "bg-[var(--paper)] text-[var(--ink-950)] hover:opacity-90",
        outline:
          "border border-[var(--line-strong)] bg-[var(--ink-900)]/80 text-[var(--paper)] hover:border-[var(--accent)]/60 hover:bg-[var(--ink-800)]",
        ghost:
          "text-[var(--paper-muted)] hover:text-[var(--paper)] hover:bg-[var(--ghost-hover)]",
        danger:
          "border border-[var(--tamper)]/40 bg-[var(--tamper)]/15 text-[var(--tamper)] hover:bg-[var(--tamper)]/25",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-sm tracking-wide",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "outline",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
