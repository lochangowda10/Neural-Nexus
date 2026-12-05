"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  PenTool,
  ImageOff,
  SlidersHorizontal,
} from "lucide-react";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
  ForensicSheetContent,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { diffCharacters } from "@/lib/format";
import { SATYA_EASE } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import type { FieldEvidence } from "@/types/api";
import { cn } from "@/lib/utils";

interface FieldDiffDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fields: FieldEvidence[];
  activeField: FieldEvidence | null;
  onSelectField: (field: FieldEvidence) => void;
}

/* -------------------------------------------------------------------------- */
/* Magnifiable Crop Card (desktop hover loupe + graceful fallback)            */
/* -------------------------------------------------------------------------- */
function CropPanel({
  title,
  subtitle,
  src,
  heatmapTint = false,
}: {
  title: string;
  subtitle: string;
  src: string | null | undefined;
  heatmapTint?: boolean;
}) {
  const [lens, setLens] = useState<{
    active: boolean;
    xPct: number;
    yPct: number;
  }>({ active: false, xPct: 50, yPct: 50 });

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setLens({ active: true, xPct, yPct });
  };

  return (
    <div className="flex flex-col rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper)]">
          {title}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--paper-muted)]">
          {subtitle}
        </span>
      </div>

      <div
        onPointerMove={onMove}
        onPointerLeave={() => setLens((s) => ({ ...s, active: false }))}
        className={cn(
          "relative aspect-[360/116] w-full overflow-hidden bg-[#0A0C10] flex items-center justify-center",
          heatmapTint && "ring-1 ring-inset ring-[var(--tamper)]/30"
        )}
      >
        {src ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`${title} crop`}
              className={cn(
                "h-full w-full object-contain",
                heatmapTint && "saturate-150 contrast-110"
              )}
            />
            {heatmapTint && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[var(--tamper)]/[0.06] mix-blend-screen"
              />
            )}

            {/* Desktop zoom-on-hover magnifier loupe */}
            {lens.active && (
              <div
                aria-hidden="true"
                className="pointer-events-none hidden md:block absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--accent)] shadow-[0_0_24px_rgba(0,0,0,0.8)] overflow-hidden bg-[#0A0C10]"
                style={{
                  left: `${lens.xPct}%`,
                  top: `${lens.yPct}%`,
                  backgroundImage: `url("${src}")`,
                  backgroundRepeat: "no-repeat",
                  backgroundSize: "240%",
                  backgroundPosition: `${lens.xPct}% ${lens.yPct}%`,
                }}
              />
            )}
          </>
        ) : (
          <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--paper-muted)]">
            <ImageOff className="h-4 w-4 opacity-60" />
            <span>Crop unavailable</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Touch-friendly Expected vs Captured Comparison Slider                      */
/* -------------------------------------------------------------------------- */
function CompareSlider({
  expectedSrc,
  capturedSrc,
}: {
  expectedSrc: string | null | undefined;
  capturedSrc: string | null | undefined;
}) {
  const [splitPct, setSplitPct] = useState(50);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(
      2,
      Math.min(98, ((clientX - rect.left) / rect.width) * 100)
    );
    setSplitPct(pct);
  }, []);

  if (!expectedSrc || !capturedSrc) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
        <span className="inline-flex items-center gap-1.5 text-[var(--paper)]">
          <SlidersHorizontal className="h-3 w-3 text-[var(--accent)]" />
          Interactive Optical Overlay Slider
        </span>
        <span>Drag left / right ({Math.round(splitPct)}%)</span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Compare expected render versus captured paper crop"
        aria-valuemin={2}
        aria-valuemax={98}
        aria-valuenow={Math.round(splitPct)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(2, p - 5));
          if (e.key === "ArrowRight") setSplitPct((p) => Math.min(98, p + 5));
        }}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging.current) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        className="relative aspect-[360/116] w-full select-none touch-none overflow-hidden rounded-sm border border-[var(--line-strong)] bg-[#0A0C10] cursor-ew-resize"
      >
        {/* Base layer: Captured */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={capturedSrc}
          alt="Captured paper crop"
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
        />

        {/* Top clipped layer: Expected */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={expectedSrc}
            alt="Expected QR render crop"
            draggable={false}
            className="h-full w-full object-contain"
          />
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute left-2 bottom-2 rounded-sm bg-black/75 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--seal)]">
          EXPECTED
        </span>
        <span className="pointer-events-none absolute right-2 bottom-2 rounded-sm bg-black/75 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--tamper)]">
          CAPTURED
        </span>

        {/* Divider bar & handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--accent)] shadow-[0_0_12px_var(--accent)]"
          style={{ left: `${splitPct}%` }}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--ink-950)] text-[var(--accent)] shadow-lg">
            <span className="font-mono text-[10px]">⇄</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Animated Linear Score Meter                                                */
/* -------------------------------------------------------------------------- */
function InkGauge({
  label,
  value,
  threshold = 0.05,
  reduced,
}: {
  label: string;
  value: number | null | undefined;
  threshold?: number;
  reduced: boolean;
}) {
  const safeVal = typeof value === "number" ? value : 0;
  // Normalize 0..0.25 to 0..100% width for clear visual resolution
  const fillPct = Math.min(100, Math.max(2, (safeVal / 0.25) * 100));
  const thresholdPct = Math.min(95, (threshold / 0.25) * 100);
  const exceeded = safeVal >= threshold;

  return (
    <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/90 p-3 space-y-2">
      <div className="flex items-center justify-between font-mono text-[11px]">
        <span className="uppercase tracking-[0.1em] text-[var(--paper-muted)]">
          {label}
        </span>
        <span
          className={cn(
            "tabular-nums font-semibold",
            exceeded ? "text-[var(--tamper)]" : "text-[var(--seal)]"
          )}
        >
          {typeof value === "number" ? value.toFixed(3) : "N/A"}
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--track-bg)]">
        <motion.div
          initial={reduced ? undefined : { width: 0 }}
          animate={{ width: `${fillPct}%` }}
          transition={{ duration: 0.55, ease: SATYA_EASE }}
          className={cn(
            "h-full rounded-full",
            exceeded ? "bg-[var(--tamper)]" : "bg-[var(--seal)]"
          )}
        />
        {/* Threshold tick */}
        <span
          aria-hidden="true"
          title={`Anomaly threshold ${threshold}`}
          className="absolute inset-y-0 w-0.5 bg-[var(--accent)]"
          style={{ left: `${thresholdPct}%` }}
        />
      </div>
      <div className="flex justify-between font-mono text-[9px] text-[var(--paper-muted)]/75">
        <span>0.000</span>
        <span>THRESHOLD {threshold.toFixed(2)}</span>
        <span>0.250+</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Drawer Component                                                      */
/* -------------------------------------------------------------------------- */
export function FieldDiffDrawer({
  open,
  onOpenChange,
  fields,
  activeField,
  onSelectField,
}: FieldDiffDrawerProps) {
  const reduced = useReducedMotionSafe();

  const currentIdx = activeField
    ? fields.findIndex((f) => f.key === activeField.key)
    : -1;

  const goPrev = useCallback(() => {
    if (fields.length <= 1 || currentIdx === -1) return;
    const prevIdx = (currentIdx - 1 + fields.length) % fields.length;
    onSelectField(fields[prevIdx]);
  }, [fields, currentIdx, onSelectField]);

  const goNext = useCallback(() => {
    if (fields.length <= 1 || currentIdx === -1) return;
    const nextIdx = (currentIdx + 1) % fields.length;
    onSelectField(fields[nextIdx]);
  }, [fields, currentIdx, onSelectField]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Avoid hijacking slider arrow keys when slider has focus
      if (
        document.activeElement?.getAttribute("role") === "slider"
      ) {
        return;
      }
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, goPrev, goNext]);

  if (!activeField) return null;

  const isTampered = activeField.status === "TAMPERED";
  const isOk = activeField.status === "OK";
  const badgeVariant = isTampered
    ? "altered"
    : isOk
    ? "verified"
    : "untrusted";

  const expectedVal = activeField.expected_value ?? "—";
  const observedVal = activeField.observed_ocr ?? "—";
  const { expectedChars, observedChars } = diffCharacters(
    expectedVal,
    observedVal
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ForensicSheetContent>
        {/* Header */}
        <div className="border-b border-[var(--line)] px-5 py-4 pr-14">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant={badgeVariant}>{activeField.status}</Badge>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--paper-muted)]">
              PHYSICAL EVIDENCE INSPECTOR // KEY &quot;{activeField.key}&quot;
            </span>
          </div>
          <DialogTitle className="mt-1.5 font-serif text-2xl sm:text-3xl text-[var(--paper)]">
            {activeField.label}
          </DialogTitle>
          <DialogDescription className="text-xs text-[var(--paper-muted)]">
            Side-by-side optical reconstruction against physical paper scan and
            foreign-ink clustering.
          </DialogDescription>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Signed Value vs Observed OCR Character Diff Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-sm border border-[var(--seal)]/30 bg-[var(--seal)]/[0.06] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--seal)]">
                Signed QR Value (Expected)
              </div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tracking-wider text-[var(--paper)] break-all">
                {expectedChars.map((seg, i) => (
                  <span
                    key={i}
                    className={
                      seg.changed
                        ? "text-[var(--seal)] underline decoration-[var(--seal)]/60 underline-offset-4"
                        : undefined
                    }
                  >
                    {seg.char}
                  </span>
                ))}
              </div>
            </div>

            <div
              className={cn(
                "rounded-sm border p-3.5",
                isTampered
                  ? "border-[var(--tamper)]/45 bg-[var(--tamper)]/[0.08]"
                  : "border-[var(--line-strong)] bg-[var(--ink-950)]"
              )}
            >
              <div
                className={cn(
                  "font-mono text-[10px] uppercase tracking-[0.16em]",
                  isTampered
                    ? "text-[var(--tamper)]"
                    : "text-[var(--paper-muted)]"
                )}
              >
                Observed Paper OCR
              </div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tracking-wider text-[var(--paper)] break-all">
                {observedChars.map((seg, i) => (
                  <span
                    key={i}
                    className={
                      seg.changed
                        ? "rounded-xs bg-[var(--tamper)]/25 px-0.5 text-[var(--tamper)] shadow-[0_0_16px_rgba(255,77,79,0.5)]"
                        : undefined
                    }
                  >
                    {seg.char}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 3-Panel Evidence: Grid on Desktop, Swipeable Tabs OR Stacked on Mobile */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--paper)]">
                Tri-Layer Crop Forensics
              </h3>
              <span className="hidden md:inline font-mono text-[10px] text-[var(--paper-muted)]">
                Hover any crop for 2.4× magnifier loupe
              </span>
            </div>

            {/* Desktop 3-column side-by-side */}
            <div className="hidden sm:grid sm:grid-cols-3 gap-3">
              <CropPanel
                title="Expected"
                subtitle="Rebuilt from QR"
                src={activeField.crop_expected_b64}
              />
              <CropPanel
                title="Captured"
                subtitle="From Paper"
                src={activeField.crop_captured_b64}
              />
              <CropPanel
                title="Foreign Ink"
                subtitle="Residual Heatmap"
                src={activeField.crop_diff_b64}
                heatmapTint
              />
            </div>

            {/* Mobile Tabbed Inspector */}
            <div className="sm:hidden">
              <Tabs defaultValue="diff">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="expected">Expected</TabsTrigger>
                  <TabsTrigger value="captured">Captured</TabsTrigger>
                  <TabsTrigger value="diff">Heatmap</TabsTrigger>
                </TabsList>
                <TabsContent value="expected">
                  <CropPanel
                    title="Expected"
                    subtitle="Rebuilt from QR"
                    src={activeField.crop_expected_b64}
                  />
                </TabsContent>
                <TabsContent value="captured">
                  <CropPanel
                    title="Captured"
                    subtitle="From Paper"
                    src={activeField.crop_captured_b64}
                  />
                </TabsContent>
                <TabsContent value="diff">
                  <CropPanel
                    title="Foreign Ink"
                    subtitle="Residual Heatmap"
                    src={activeField.crop_diff_b64}
                    heatmapTint
                  />
                </TabsContent>
              </Tabs>
            </div>
          </div>

          {/* Interactive Expected vs Captured Slider */}
          <CompareSlider
            expectedSrc={activeField.crop_expected_b64}
            capturedSrc={activeField.crop_captured_b64}
          />

          {/* Ink & OCR Telemetry Gauges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InkGauge
              label="Foreign Ink Score"
              value={activeField.foreign_ink_score}
              threshold={0.05}
              reduced={reduced}
            />
            <InkGauge
              label="Missing Ink Score"
              value={activeField.missing_ink_score}
              threshold={0.05}
              reduced={reduced}
            />
          </div>

          {/* Boolean Forensic Chips */}
          <div className="flex flex-wrap gap-2.5">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-mono text-xs",
                activeField.ocr_match
                  ? "border-[var(--seal)]/35 bg-[var(--seal)]/10 text-[var(--seal)]"
                  : "border-[var(--tamper)]/45 bg-[var(--tamper)]/10 text-[var(--tamper)]"
              )}
            >
              {activeField.ocr_match ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <X className="h-3.5 w-3.5" />
              )}
              OCR MATCH: {activeField.ocr_match ? "TRUE" : "FALSE"}
            </span>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-mono text-xs",
                activeField.pen_color_detected
                  ? "border-[var(--tamper)]/45 bg-[var(--tamper)]/10 text-[var(--tamper)]"
                  : "border-[var(--line-strong)] bg-[var(--ink-950)] text-[var(--paper-muted)]"
              )}
            >
              <PenTool className="h-3.5 w-3.5" />
              PEN PIGMENT:{" "}
              {activeField.pen_color_detected ? "DETECTED" : "NONE"}
            </span>
          </div>

          {/* Diagnostic Reason */}
          {activeField.reason && (
            <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)] p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
                Forensic Finding
              </div>
              <p className="font-mono text-xs leading-relaxed text-[var(--paper)]">
                {activeField.reason}
              </p>
            </div>
          )}
        </div>

        {/* Footer Prev / Next Navigation */}
        {fields.length > 1 && (
          <div className="pb-safe border-t border-[var(--line)] bg-[var(--ink-950)]/80 px-5 py-3 flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={goPrev}>
              <ChevronLeft className="h-4 w-4" />
              <span>Previous field</span>
            </Button>
            <span className="font-mono text-[11px] tabular-nums text-[var(--paper-muted)]">
              {currentIdx + 1} / {fields.length}
            </span>
            <Button variant="outline" size="sm" onClick={goNext}>
              <span>Next field</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </ForensicSheetContent>
    </Dialog>
  );
}
