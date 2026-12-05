"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/75 backdrop-blur-sm transition-opacity",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/**
 * Responsive forensic inspector sheet:
 * - Mobile (< md): bottom sheet with rounded top corners & drag handle indicator
 * - Desktop (>= md): right-side forensic drawer up to 760px wide
 * Radix Dialog handles focus trapping, Escape key, and focus restoration on close.
 */
export const ForensicSheetContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed z-50 flex flex-col border-[var(--line-strong)] bg-[var(--ink-900)] text-[var(--paper)] shadow-2xl focus:outline-none",
        // Mobile bottom sheet
        "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-xl border-t",
        // Desktop right-side forensic drawer
        "md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:h-full md:w-full md:max-w-[780px] md:rounded-none md:border-t-0 md:border-l",
        className
      )}
      {...props}
    >
      {/* Mobile drag handle visual cue */}
      <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-white/20" />
      </div>
      {children}
      <DialogPrimitive.Close
        aria-label="Close evidence inspector"
        className="absolute right-4 top-3.5 inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[var(--line)] bg-[var(--ink-800)] text-[var(--paper-muted)] transition-colors hover:border-[var(--accent)]/50 hover:text-[var(--paper)] cursor-pointer"
      >
        <X className="h-4 w-4" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
ForensicSheetContent.displayName = "ForensicSheetContent";

export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;
