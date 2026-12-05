import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]",
  {
    variants: {
      variant: {
        neutral:
          "border-[var(--line-strong)] bg-[var(--ink-800)] text-[var(--paper-muted)]",
        accent:
          "border-[var(--accent)]/40 bg-[var(--accent)]/12 text-[var(--accent)]",
        verified:
          "border-[var(--seal)]/40 bg-[var(--seal)]/12 text-[var(--seal)]",
        altered:
          "border-[var(--tamper)]/45 bg-[var(--tamper)]/14 text-[var(--tamper)]",
        untrusted:
          "border-[var(--untrusted)]/45 bg-[var(--untrusted)]/14 text-[var(--untrusted)]",
        unreadable:
          "border-[var(--unreadable)]/40 bg-[var(--unreadable)]/14 text-[var(--unreadable)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
