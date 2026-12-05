"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import { SATYA_EASE, SPRING_SNAPPY } from "./constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Reveal                                                                     */
/* -------------------------------------------------------------------------- */
interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  once?: boolean;
}

export function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
  once = true,
}: RevealProps) {
  const reduced = useReducedMotionSafe();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once, margin: "-40px" });

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={{ duration: 0.65, delay, ease: SATYA_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* Stagger + StaggerItem                                                      */
/* -------------------------------------------------------------------------- */
export function Stagger({
  children,
  className,
  staggerDelay = 0.07,
}: {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}) {
  const reduced = useReducedMotionSafe();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-30px" }}
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: staggerDelay },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.55, ease: SATYA_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* MagneticButton                                                             */
/* -------------------------------------------------------------------------- */
interface MagneticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
}

export function MagneticButton({
  children,
  className,
  strength = 0.22,
  ...props
}: MagneticButtonProps) {
  const reduced = useReducedMotionSafe();
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (reduced || e.pointerType === "touch" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x: dx, y: dy });
  };

  const reset = () => setOffset({ x: 0, y: 0 });

  return (
    <motion.button
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      animate={reduced ? undefined : { x: offset.x, y: offset.y }}
      whileTap={reduced ? undefined : { scale: 0.98 }}
      transition={SPRING_SNAPPY}
      className={className}
      {...(props as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}

/* -------------------------------------------------------------------------- */
/* Spotlight (pointer-reactive radial highlight on desktop)                   */
/* -------------------------------------------------------------------------- */
export function Spotlight({
  children,
  className,
  color = "rgba(200, 162, 74, 0.08)",
}: {
  children: React.ReactNode;
  className?: string;
  color?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionSafe();

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType === "touch" || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    containerRef.current.style.setProperty(
      "--spot-x",
      `${e.clientX - rect.left}px`
    );
    containerRef.current.style.setProperty(
      "--spot-y",
      `${e.clientY - rect.top}px`
    );
    containerRef.current.style.setProperty("--spot-opacity", "1");
  };

  const onPointerLeave = () => {
    if (!containerRef.current) return;
    containerRef.current.style.setProperty("--spot-opacity", "0");
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={cn("relative overflow-hidden", className)}
    >
      {!reduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: "var(--spot-opacity, 0)",
            background: `radial-gradient(560px circle at var(--spot-x, 50%) var(--spot-y, 50%), ${color}, transparent 65%)`,
          }}
        />
      )}
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* BorderBeam (subtle perimeter shimmer for key instrument panels)            */
/* -------------------------------------------------------------------------- */
export function BorderBeam({
  active = true,
  color = "var(--accent)",
  className,
}: {
  active?: boolean;
  color?: string;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  if (!active || reduced) return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden",
        className
      )}
    >
      <motion.div
        className="absolute -inset-[1px] rounded-[inherit]"
        style={{
          background: `conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent 300deg, ${color} 335deg, transparent 360deg)`,
          mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          maskComposite: "exclude",
          WebkitMaskComposite: "xor",
          padding: "1px",
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CountUp                                                                    */
/* -------------------------------------------------------------------------- */
export function CountUp({
  value,
  durationMs = 700,
  suffix = "",
  className,
}: {
  value: number;
  durationMs?: number;
  suffix?: string;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  const [display, setDisplay] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / durationMs, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, reduced]);

  const shown = reduced ? value : display;

  return (
    <span className={cn("tabular-nums", className)}>
      {shown}
      {suffix}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* TextScramble (mono cryptographic telemetry decode)                         */
/* -------------------------------------------------------------------------- */
const GLYPHS = "ABCDEF0123456789#$%*";

export function TextScramble({
  text,
  className,
  durationMs = 450,
}: {
  text: string;
  className?: string;
  durationMs?: number;
}) {
  const reduced = useReducedMotionSafe();
  const [rendered, setRendered] = useState(text);

  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    const totalFrames = Math.max(8, Math.round(durationMs / 28));
    const timer = setInterval(() => {
      frame += 1;
      const progress = frame / totalFrames;
      const next = text
        .split("")
        .map((ch, idx) => {
          if (ch === " " || ch === ":" || ch === ".") return ch;
          if (idx / text.length < progress) return ch;
          return GLYPHS[(idx + frame) % GLYPHS.length];
        })
        .join("");
      setRendered(next);
      if (frame >= totalFrames) {
        clearInterval(timer);
        setRendered(text);
      }
    }, 28);

    return () => clearInterval(timer);
  }, [text, durationMs, reduced]);

  return <span className={className}>{reduced ? text : rendered}</span>;
}

/* -------------------------------------------------------------------------- */
/* Marquee                                                                    */
/* -------------------------------------------------------------------------- */
export function Marquee({
  items,
  className,
}: {
  items: string[];
  className?: string;
}) {
  const repeated = [...items, ...items];
  return (
    <div
      className={cn(
        "relative overflow-hidden border-y border-[var(--line)] bg-[var(--ink-900)]/60 py-2.5",
        className
      )}
    >
      <div className="animate-marquee flex items-center gap-8 font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--paper-muted)]">
        {repeated.map((item, idx) => (
          <span key={`${item}-${idx}`} className="flex items-center gap-8 whitespace-nowrap">
            <span>{item}</span>
            <span className="h-1 w-1 rounded-full bg-[var(--accent)]/60" aria-hidden="true" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ScanLine (transform-only vertical forensic sweep)                          */
/* -------------------------------------------------------------------------- */
export function ScanLine({ active = true }: { active?: boolean }) {
  const reduced = useReducedMotionSafe();
  if (!active || reduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16"
      initial={{ y: "-10%" }}
      animate={{ y: "920%" }}
      transition={{
        duration: 2.1,
        repeat: Infinity,
        ease: "easeInOut",
        repeatType: "reverse",
      }}
    >
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent shadow-[0_0_20px_var(--accent)]" />
      <div className="h-14 w-full bg-gradient-to-b from-[var(--accent)]/15 to-transparent" />
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* CornerTicks (technical corner reticles for instrument panels)              */
/* -------------------------------------------------------------------------- */
export function CornerTicks({
  className,
  tone = "line",
}: {
  className?: string;
  tone?: "line" | "accent" | "seal" | "tamper";
}) {
  const colorClass =
    tone === "accent"
      ? "border-[var(--accent)]/70"
      : tone === "seal"
      ? "border-[var(--seal)]/70"
      : tone === "tamper"
      ? "border-[var(--tamper)]/70"
      : "border-[var(--tick-line)]";

  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      <span className={cn("absolute left-0 top-0 h-3 w-3 border-l border-t", colorClass)} />
      <span className={cn("absolute right-0 top-0 h-3 w-3 border-r border-t", colorClass)} />
      <span className={cn("absolute bottom-0 left-0 h-3 w-3 border-b border-l", colorClass)} />
      <span className={cn("absolute bottom-0 right-0 h-3 w-3 border-b border-r", colorClass)} />
    </div>
  );
}
