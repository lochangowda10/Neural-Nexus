"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { AlertOctagon, ArrowUpRight, CheckCircle2 } from "lucide-react";
import alteredMock from "@/mocks/altered.json";
import { CornerTicks, ScanLine } from "@/components/motion/primitives";
import { SPRING_SNAPPY } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";

interface HeroSpecimenProps {
  onLaunchDemo: () => void;
}

/**
 * Interactive dark-instrument document specimen preview for the hero stage.
 * Demonstrates ArUco corner lock + field-level ink anomaly detection without a seal emblem.
 */
export function HeroSpecimen({ onLaunchDemo }: HeroSpecimenProps) {
  const reduced = useReducedMotionSafe();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 6, ry: nx * 7 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  return (
    <motion.div
      onPointerMove={handleMove}
      onPointerLeave={resetTilt}
      animate={reduced ? undefined : { rotateX: tilt.rx, rotateY: tilt.ry }}
      transition={SPRING_SNAPPY}
      style={{ transformPerspective: 1000 }}
      className="relative mx-auto max-w-[380px] sm:max-w-[410px]"
    >
      <div className="relative rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/95 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        <CornerTicks tone="accent" />

        {/* Specimen Header */}
        <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--paper-muted)]">
          <span>SPECIMEN // BMS26-041</span>
          <span className="inline-flex items-center gap-1 text-[var(--tamper)] font-semibold">
            <AlertOctagon className="h-3 w-3" />
            FIELD MISMATCH
          </span>
        </div>

        {/* Framed Document Canvas Preview */}
        <button
          type="button"
          onClick={onLaunchDemo}
          aria-label="Inspect sample altered certificate live"
          className="group relative block w-full aspect-[1240/1520] overflow-hidden rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] text-left cursor-pointer"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={alteredMock.geometry.warped_image_b64}
            alt="Sample certificate undergoing forensic field verification"
            className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
          />

          <ScanLine active={!reduced} />

          {/* Highlighted bounding box overlay over CGPA */}
          <div
            aria-hidden="true"
            className="absolute border-2 border-[var(--tamper)] bg-[var(--tamper)]/15 shadow-[0_0_20px_rgba(255,77,79,0.45)]"
            style={{
              left: "61.5%",
              top: "61%",
              width: "25%",
              height: "6.5%",
            }}
          />

          {/* Floating Bottom Telemetry Callout */}
          <div className="absolute inset-x-2.5 bottom-2.5 rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)]/90 p-2.5 backdrop-blur-md shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5 font-mono">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-[var(--seal)]">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>ED25519 VALID · SIGNED 8.14</span>
                </div>
                <div className="text-xs font-semibold text-[var(--tamper)]">
                  PAPER OCR: 9.14 · FOREIGN INK 0.142
                </div>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-[var(--accent)] text-[#07090B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </button>

        {/* Specimen Footer */}
        <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-[var(--paper-muted)]">
          <span>ARUCO LOCK [0,1,2,3]</span>
          <span className="text-[var(--accent)]">CLICK TO INSPECT LIVE</span>
        </div>
      </div>
    </motion.div>
  );
}
