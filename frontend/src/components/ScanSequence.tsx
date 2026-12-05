"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, FileText, Loader2, X } from "lucide-react";
import {
  CornerTicks,
  ScanLine,
  TextScramble,
} from "@/components/motion/primitives";
import { SATYA_EASE, SPRING_SNAPPY } from "@/components/motion/constants";
import { ArucoMarkerIcon } from "@/components/brand/SatyaIcons";
import { Button } from "@/components/ui/button";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { playGateTick } from "@/lib/sound";
import { cn } from "@/lib/utils";

interface GateDefinition {
  id: number;
  title: string;
  caption: string;
}

const GATES: GateDefinition[] = [
  {
    id: 1,
    title: "GATE 1: QUALITY & GEOMETRY",
    caption: "Detecting fiducials 0 1 2 3 ... warping to 1240x1754",
  },
  {
    id: 2,
    title: "GATE 2: CRYPTOGRAPHIC TRUST",
    caption: "Reading QR ... verifying Ed25519 signature",
  },
  {
    id: 3,
    title: "GATE 3: DUAL-LAYER FORENSICS",
    caption: "OCR compare ... foreign-ink mask ... missing-ink mask",
  },
  {
    id: 4,
    title: "GATE 4: VERDICT",
    caption: "Composing explanation",
  },
];

interface ScanSequenceProps {
  filename: string;
  previewSrc: string | null;
  isPdf?: boolean;
  resultReady: boolean;
  soundEnabled: boolean;
  onChoreographyComplete: () => void;
  onCancel: () => void;
}

export function ScanSequence({
  filename,
  previewSrc,
  isPdf = false,
  resultReady,
  soundEnabled,
  onChoreographyComplete,
  onCancel,
}: ScanSequenceProps) {
  const reduced = useReducedMotionSafe();
  const [activeGate, setActiveGate] = useState<number>(1);
  const completedCallbackFired = useRef(false);

  // Time-driven gate choreography that NEVER fakes the result:
  // Gates 1 -> 2 -> 3 progress over ~1.9s; Gate 3 holds with a gentle pulse until resultReady is true.
  useEffect(() => {
    completedCallbackFired.current = false;
    playGateTick(soundEnabled);

    const stepTime = reduced ? 120 : 620;
    const t1 = setTimeout(() => setActiveGate(1), 0);
    const t2 = setTimeout(() => {
      setActiveGate(2);
      playGateTick(soundEnabled);
    }, stepTime);

    const t3 = setTimeout(() => {
      setActiveGate(3);
      playGateTick(soundEnabled);
    }, stepTime * 2);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [filename, reduced, soundEnabled]);

  useEffect(() => {
    if (!resultReady) return;
    if (activeGate < 3) {
      // Wait until Gate 3 is reached so user sees every gate cleanly
      return;
    }

    const advanceToFour = setTimeout(
      () => {
        setActiveGate(4);
        playGateTick(soundEnabled);
      },
      reduced ? 80 : 320
    );

    const finishTimer = setTimeout(
      () => {
        if (!completedCallbackFired.current) {
          completedCallbackFired.current = true;
          onChoreographyComplete();
        }
      },
      reduced ? 180 : 780
    );

    return () => {
      clearTimeout(advanceToFour);
      clearTimeout(finishTimer);
    };
  }, [resultReady, activeGate, reduced, soundEnabled, onChoreographyComplete]);

  const fiducialsSnapped = activeGate >= 2;

  return (
    <section
      aria-label="Forensic Verification Sequence"
      className="mx-auto w-full max-w-5xl"
    >
      <div className="rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/95 p-4 sm:p-8 shadow-2xl">
        {/* Top telemetry header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4 mb-6">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
            <span className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--paper)]">
              FORENSIC PIPELINE ACTIVE
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="max-w-[190px] sm:max-w-xs truncate font-mono text-xs text-[var(--paper-muted)]">
              {filename}
            </span>
            <Button variant="ghost" size="sm" onClick={onCancel}>
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left: Center-stage Document Frame + Laser Scan Line + Snapping Fiducials */}
          <div className="lg:col-span-6 flex justify-center">
            <motion.div
              layoutId="forensic-document-stage"
              className="relative w-full max-w-[320px] aspect-[1240/1754] overflow-hidden rounded-sm border border-[var(--accent)]/40 bg-[var(--ink-950)] shadow-[0_0_50px_rgba(200,162,74,0.12)]"
            >
              <CornerTicks tone="accent" className="z-30" />

              {/* Document Preview */}
              {isPdf || !previewSrc ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                  <FileText className="h-14 w-14 text-[var(--accent)]/80" />
                  <p className="font-mono text-xs text-[var(--paper-muted)]">
                    RASTERIZING PDF PAGE 1 @ 1240×1754
                  </p>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewSrc}
                  alt="Document undergoing forensic verification"
                  className="h-full w-full object-cover opacity-85"
                />
              )}

              {/* Subtle tint grid overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 forensic-grid opacity-55"
              />

              {/* Laser scan line */}
              <ScanLine active={activeGate < 4} />

              {/* 4 ArUco corner markers snapping in when Gate 1 completes */}
              <AnimatePresence>
                {fiducialsSnapped && (
                  <>
                    {[
                      { id: 0, pos: "top-2.5 left-2.5", ix: -12, iy: -12 },
                      { id: 1, pos: "top-2.5 right-2.5", ix: 12, iy: -12 },
                      { id: 2, pos: "bottom-2.5 left-2.5", ix: -12, iy: 12 },
                      { id: 3, pos: "bottom-2.5 right-2.5", ix: 12, iy: 12 },
                    ].map((marker) => (
                      <motion.div
                        key={marker.id}
                        initial={
                          reduced
                            ? undefined
                            : { opacity: 0, x: marker.ix, y: marker.iy, scale: 1.4 }
                        }
                        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                        transition={SPRING_SNAPPY}
                        className={cn(
                          "absolute z-30 rounded-sm bg-black/75 p-0.5 shadow-md",
                          marker.pos
                        )}
                      >
                        <ArucoMarkerIcon id={marker.id} detected />
                      </motion.div>
                    ))}
                  </>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Right: Vertical 4-Gate Forensic Timeline */}
          <div className="lg:col-span-6 space-y-3" aria-live="polite">
            {GATES.map((gate) => {
              const isDone = activeGate > gate.id || (gate.id === 4 && activeGate === 4 && resultReady);
              const isActive = activeGate === gate.id && !isDone;
              const isPending = activeGate < gate.id;

              return (
                <motion.div
                  key={gate.id}
                  initial={reduced ? undefined : { opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: gate.id * 0.06,
                    ease: SATYA_EASE,
                  }}
                  className={cn(
                    "relative rounded-sm border p-4 transition-colors",
                    isDone &&
                      "border-[var(--seal)]/35 bg-[var(--seal)]/[0.06]",
                    isActive &&
                      "border-[var(--accent)]/60 bg-[var(--accent)]/[0.08]",
                    isPending &&
                      "border-[var(--line)] bg-[var(--ink-950)]/60 opacity-50"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={cn(
                        "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border font-mono text-[11px]",
                        isDone &&
                          "border-[var(--seal)] bg-[var(--seal)]/20 text-[var(--seal)]",
                        isActive &&
                          "border-[var(--accent)] bg-[var(--accent)]/20 text-[var(--accent)]",
                        isPending &&
                          "border-[var(--line-strong)] bg-[var(--ink-800)] text-[var(--paper-muted)]"
                      )}
                    >
                      {isDone ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : isActive ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <span>0{gate.id}</span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-medium tracking-[0.12em] text-[var(--paper)]">
                          {gate.title}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                          {isDone ? "PASS" : isActive ? "RUNNING" : "QUEUED"}
                        </span>
                      </div>

                      <p className="font-mono text-[11px] text-[var(--paper-muted)] leading-relaxed">
                        {isActive ? (
                          <TextScramble text={gate.caption} durationMs={420} />
                        ) : (
                          gate.caption
                        )}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
