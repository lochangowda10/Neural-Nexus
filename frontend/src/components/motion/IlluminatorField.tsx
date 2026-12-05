"use client";

import React, { useEffect, useRef } from "react";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import type { ThemeMode } from "@/lib/hooks/useTheme";

/**
 * Optical cursor-following illumination circle.
 * Brightens surfaces, engineering grid lines, and contrast inside a soft-feathered
 * circular beam at 60fps via CSS variables (zero React re-renders on pointer move).
 */
export function IlluminatorField({
  children,
  theme = "dark",
}: {
  children: React.ReactNode;
  theme?: ThemeMode;
}) {
  const reduced = useReducedMotionSafe();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || reduced) return;

    let targetX = window.innerWidth * 0.65;
    let targetY = window.innerHeight * 0.35;
    let currentX = targetX;
    let currentY = targetY;
    let visible = 0;
    let targetVisible = 0;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      targetX = e.clientX;
      targetY = e.clientY;
      targetVisible = 1;
    };

    const onPointerLeave = () => {
      targetVisible = 0;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.18;
      currentY += (targetY - currentY) * 0.18;
      visible += (targetVisible - visible) * 0.12;

      el.style.setProperty("--illum-x", `${currentX.toFixed(1)}px`);
      el.style.setProperty("--illum-y", `${currentY.toFixed(1)}px`);
      el.style.setProperty("--illum-alpha", visible.toFixed(3));

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
    };
  }, [reduced]);

  return (
    <div ref={rootRef} className="relative min-h-dvh">
      {/* Content */}
      <div className="relative z-10">{children}</div>

      {/* 1. Masked bright engineering grid + micro-dots revealed inside the circle */}
      {!reduced && (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 z-20 forensic-grid-bright"
          style={{
            opacity: "var(--illum-alpha, 0)",
            WebkitMaskImage:
              "radial-gradient(circle 250px at var(--illum-x, 50%) var(--illum-y, 35%), #000 0%, rgba(0,0,0,0.55) 55%, transparent 100%)",
            maskImage:
              "radial-gradient(circle 250px at var(--illum-x, 50%) var(--illum-y, 35%), #000 0%, rgba(0,0,0,0.55) 55%, transparent 100%)",
          }}
        />
      )}

      {/* 2. Optical circular brightening lens */}
      {!reduced && (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 z-30"
          style={{
            opacity: "var(--illum-alpha, 0)",
            background:
              "radial-gradient(circle 260px at var(--illum-x, 50%) var(--illum-y, 35%), var(--illum-glow) 0%, var(--illum-mid) 48%, transparent 100%)",
            mixBlendMode: theme === "light" ? "soft-light" : "screen",
          }}
        />
      )}

      {/* 3. Subtle optical lens rim following cursor */}
      {!reduced && (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed left-0 top-0 z-30 h-[440px] w-[440px] rounded-full border"
          style={{
            borderColor: "var(--illum-rim)",
            opacity: "var(--illum-alpha, 0)",
            transform:
              "translate3d(calc(var(--illum-x, -999px) - 220px), calc(var(--illum-y, -999px) - 220px), 0)",
          }}
        />
      )}
    </div>
  );
}
