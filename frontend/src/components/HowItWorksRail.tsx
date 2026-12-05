"use client";

import React, { useRef, useState } from "react";
import { motion, useScroll, useMotionValueEvent, AnimatePresence } from "motion/react";
import { Scan, KeyRound, Layers, Stamp } from "lucide-react";
import { CornerTicks, Reveal } from "@/components/motion/primitives";
import { SATYA_EASE } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    gate: "GATE 01",
    title: "Quality & Geometry",
    detail:
      "Detects 4 ArUco fiducial corners, gates motion blur, and warps the photographed paper onto a canonical 1240×1754 plane.",
    spec: "ARUCO DICT_4X4_50 // HOMOGRAPHY WARP",
    icon: Scan,
  },
  {
    gate: "GATE 02",
    title: "Cryptographic Trust",
    detail:
      "Decodes the SS1 QR payload, resolves the issuing authority from the trusted public-key registry, and verifies the Ed25519 signature.",
    spec: "ED25519 // SS1.<KID>.<PAYLOAD>.<SIG>",
    icon: KeyRound,
  },
  {
    gate: "GATE 03",
    title: "Dual-Layer Forensics",
    detail:
      "Re-renders the signed canonical text and cross-examines each physical field via OCR plus pixel-level foreign and missing ink masks.",
    spec: "OCR + INK-MASK RESIDUAL HEATMAP",
    icon: Layers,
  },
  {
    gate: "GATE 04",
    title: "Forensic Verdict",
    detail:
      "Emits a deterministic verdict—VERIFIED, ALTERED, UNTRUSTED, or UNREADABLE—paired with per-field crop evidence and guidance.",
    spec: "AUDIT TRAIL // EVIDENCE CROPS",
    icon: Stamp,
  },
];

export function HowItWorksRail() {
  const reduced = useReducedMotionSafe();
  const railRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: railRef,
    offset: ["start center", "end center"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const idx = Math.min(
      STEPS.length - 1,
      Math.max(0, Math.floor(latest * STEPS.length))
    );
    setActiveIndex(idx);
  });

  const ActiveIcon = STEPS[activeIndex].icon;

  return (
    <section
      id="architecture"
      ref={railRef}
      aria-label="Four-Gate Forensic Architecture"
      className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-24"
    >
      <Reveal className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">
            Verification Pipeline
          </span>
          <h2 className="mt-1.5 font-serif text-3xl sm:text-5xl tracking-tight text-[var(--paper)]">
            Four deterministic gates from paper to proof.
          </h2>
        </div>
        <p className="max-w-md text-xs sm:text-sm text-[var(--paper-muted)] leading-relaxed">
          Every physical scan passes through optical rectification before a
          single pixel is trusted.
        </p>
      </Reveal>

      {/* Mobile Interactive Stepper (< md) */}
      <div className="md:hidden space-y-3">
        <div className="grid grid-cols-4 gap-1.5">
          {STEPS.map((step, idx) => (
            <button
              key={step.gate}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={cn(
                "rounded-sm border py-2 font-mono text-[10px] tracking-[0.12em] transition-colors cursor-pointer",
                activeIndex === idx
                  ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "border-[var(--line)] bg-[var(--ink-900)] text-[var(--paper-muted)]"
              )}
            >
              0{idx + 1}
            </button>
          ))}
        </div>

        <div className="relative rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)] p-5">
          <CornerTicks tone="accent" />
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">
                {STEPS[activeIndex].gate}
              </span>
              <ActiveIcon className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <h3 className="font-serif text-2xl text-[var(--paper)]">
              {STEPS[activeIndex].title}
            </h3>
            <p className="text-sm leading-relaxed text-[var(--paper-muted)]">
              {STEPS[activeIndex].detail}
            </p>
            <div className="pt-1 font-mono text-[10px] tracking-[0.12em] text-[var(--paper-muted)]/80">
              {STEPS[activeIndex].spec}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Sticky Scroll-Linked 4-Step Rail (>= md) */}
      <div className="hidden md:grid md:grid-cols-12 md:gap-8 items-start">
        <div className="md:col-span-5 sticky top-24 rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/95 p-7 space-y-5 shadow-2xl">
          <CornerTicks tone="accent" />
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent)]">
            <span className="inline-flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-sm border border-[var(--accent)]/40 bg-[var(--accent)]/12">
                <ActiveIcon className="h-3.5 w-3.5" />
              </span>
              {STEPS[activeIndex].gate} ACTIVE
            </span>
            <span className="tabular-nums">0{activeIndex + 1} / 04</span>
          </div>

          {/* 4-segment progress track */}
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {STEPS.map((_, idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1 rounded-full transition-colors duration-300",
                  idx <= activeIndex ? "bg-[var(--accent)]" : "bg-[var(--track-bg)]"
                )}
              />
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={STEPS[activeIndex].gate}
              initial={reduced ? undefined : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: SATYA_EASE }}
              className="space-y-3 min-h-[140px]"
            >
              <h3 className="font-serif text-3xl text-[var(--paper)]">
                {STEPS[activeIndex].title}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--paper-muted)]">
                {STEPS[activeIndex].detail}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="border-t border-[var(--line)] pt-3 font-mono text-[10px] tracking-[0.14em] text-[var(--paper-muted)]">
            {STEPS[activeIndex].spec}
          </div>
        </div>

        <div className="md:col-span-7 space-y-5 pb-8">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const active = activeIndex === idx;
            return (
              <motion.button
                key={step.gate}
                type="button"
                onClick={() => setActiveIndex(idx)}
                animate={
                  reduced
                    ? undefined
                    : {
                        scale: active ? 1 : 0.988,
                        opacity: active ? 1 : 0.58,
                      }
                }
                transition={{ duration: 0.3, ease: SATYA_EASE }}
                className={cn(
                  "w-full text-left rounded-md border p-6 transition-colors cursor-pointer",
                  active
                    ? "border-[var(--accent)]/60 bg-[var(--ink-900)] shadow-[0_0_32px_rgba(200,162,74,0.08)]"
                    : "border-[var(--line)] bg-[var(--ink-900)]/50 hover:border-[var(--line-strong)]"
                )}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border transition-colors",
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                        : "border-[var(--line-strong)] bg-[var(--ink-950)] text-[var(--paper-muted)]"
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
                      {step.gate}
                    </div>
                    <div className="font-serif text-2xl text-[var(--paper)]">
                      {step.title}
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-[var(--paper-muted)]">
                      {step.detail}
                    </p>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
