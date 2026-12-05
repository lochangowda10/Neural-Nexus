"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eye,
  EyeOff,
  AlertOctagon,
  CheckCircle2,
  HelpCircle,
  ScanLine as ScanLineIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CornerTicks } from "@/components/motion/primitives";
import { ArucoMarkerIcon } from "@/components/brand/SatyaIcons";
import { SATYA_EASE } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import type { FieldEvidence, GeometryInfo, Verdict } from "@/types/api";
import { cn } from "@/lib/utils";

interface ForensicCanvasProps {
  verdict: Verdict;
  geometry: GeometryInfo | null | undefined;
  fields: FieldEvidence[];
  selectedFieldKey: string | null;
  onSelectField: (field: FieldEvidence) => void;
}

export function ForensicCanvas({
  verdict,
  geometry,
  fields,
  selectedFieldKey,
  onSelectField,
}: ForensicCanvasProps) {
  const reduced = useReducedMotionSafe();
  const [showOverlays, setShowOverlays] = useState(true);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const activePointers = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const lastPinchDist = useRef<number | null>(null);
  const panOrigin = useRef<{ x: number; y: number; px: number; py: number } | null>(
    null
  );

  // Put tampered fields first in the quick-access list
  const sortedFields = useMemo(() => {
    return [...fields].sort((a, b) => {
      if (a.status === "TAMPERED" && b.status !== "TAMPERED") return -1;
      if (b.status === "TAMPERED" && a.status !== "TAMPERED") return 1;
      return 0;
    });
  }, [fields]);

  const resetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const adjustZoom = (delta: number) => {
    setScale((prev) => {
      const next = Math.min(3.5, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && scale === 1 && e.deltaY > 0) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    adjustZoom(delta);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Do not hijack clicks on interactive bounding boxes
    if ((e.target as HTMLElement).closest("[data-bbox-interactive='true']")) {
      return;
    }
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 2) {
      const pts = Array.from(activePointers.current.values());
      lastPinchDist.current = Math.hypot(
        pts[0].x - pts[1].x,
        pts[0].y - pts[1].y
      );
      panOrigin.current = null;
      return;
    }

    if (scale > 1) {
      setIsPanning(true);
      panOrigin.current = {
        x: e.clientX,
        y: e.clientY,
        px: pan.x,
        py: pan.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.has(e.pointerId)) return;
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 2 && lastPinchDist.current !== null) {
      const pts = Array.from(activePointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / lastPinchDist.current;
      lastPinchDist.current = dist;
      setScale((prev) => Math.min(3.5, Math.max(1, prev * ratio)));
      return;
    }

    if (isPanning && panOrigin.current) {
      const dx = e.clientX - panOrigin.current.x;
      const dy = e.clientY - panOrigin.current.y;
      setPan({ x: panOrigin.current.px + dx, y: panOrigin.current.py + dy });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size < 2) {
      lastPinchDist.current = null;
    }
    if (activePointers.current.size === 0) {
      setIsPanning(false);
      panOrigin.current = null;
    }
  };

  const warpedSrc = geometry?.warped_image_b64;
  const detectedIds = geometry?.aruco_detected_ids ?? [];

  return (
    <TooltipProvider delayDuration={120}>
      <section
        aria-label="Warped Document Forensic Canvas"
        className="rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/90 p-4 sm:p-5 space-y-4"
      >
        {/* Canvas Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--paper)]">
                CANONICAL CANVAS // 1240×1754
              </span>
              {typeof geometry?.blur_score === "number" && (
                <Badge variant="neutral">
                  SHARPNESS {geometry.blur_score.toFixed(1)}
                </Badge>
              )}
            </div>
            <p className="text-xs text-[var(--paper-muted)]">
              {fields.length > 0
                ? "Tap or click any highlighted field box to inspect physical ink evidence."
                : verdict === "UNREADABLE"
                ? "Perspective rectification aborted due to missing corner markers or motion blur."
                : "No field-level discrepancies mapped for this document."}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowOverlays((v) => !v)}
              aria-pressed={showOverlays}
            >
              {showOverlays ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              <span>{showOverlays ? "Hide overlays" : "Show overlays"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Zoom out"
              onClick={() => adjustZoom(-0.35)}
              disabled={scale <= 1}
              className="h-8 w-8"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="w-11 text-center font-mono text-[11px] tabular-nums text-[var(--paper-muted)]">
              {Math.round(scale * 100)}%
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Zoom in"
              onClick={() => adjustZoom(0.35)}
              disabled={scale >= 3.5}
              className="h-8 w-8"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
            {scale > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetView}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>

        {/* Viewport Container */}
        <div
          ref={viewportRef}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={cn(
            "relative overflow-hidden rounded-sm border border-[var(--line)] bg-[var(--ink-950)] p-3 sm:p-5 flex justify-center touch-pan-y",
            scale > 1 && "cursor-grab touch-none",
            isPanning && "cursor-grabbing"
          )}
        >
          <CornerTicks />

          {warpedSrc ? (
            <motion.div
              animate={{ scale, x: pan.x, y: pan.y }}
              transition={{ type: "spring", stiffness: 280, damping: 30 }}
              style={{ transformOrigin: "center center" }}
              className="relative w-full max-w-[520px] aspect-[1240/1754] shadow-2xl select-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={warpedSrc}
                alt="Perspective-rectified certificate"
                draggable={false}
                className="h-full w-full rounded-[2px] object-contain bg-[#F3ECE0]"
              />

              {/* Interactive SVG Overlay */}
              {showOverlays && fields.length > 0 && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Interactive forensic bounding boxes over document fields"
                  className="absolute inset-0 h-full w-full"
                >
                  {fields.map((field, index) => {
                    if (!field.bbox_norm) return null;
                    const [bx, by, bw, bh] = field.bbox_norm;
                    const x = bx * 100;
                    const y = by * 100;
                    const w = bw * 100;
                    const h = bh * 100;

                    const isTampered = field.status === "TAMPERED";
                    const isOk = field.status === "OK";
                    const isSelected = selectedFieldKey === field.key;
                    const isHovered = hoveredKey === field.key;

                    const strokeColor = isTampered
                      ? "#FF4D4F"
                      : isOk
                      ? "#3DDC97"
                      : "#FFB224";

                    const fillColor = isTampered
                      ? "rgba(255, 77, 79, 0.16)"
                      : isOk
                      ? "rgba(61, 220, 151, 0.08)"
                      : "rgba(255, 178, 36, 0.12)";

                    return (
                      <Tooltip key={field.key}>
                        <TooltipTrigger asChild>
                          <g
                            data-bbox-interactive="true"
                            role="button"
                            tabIndex={0}
                            aria-label={`${field.label}: ${field.status}. Activate to open forensic diff inspector.`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectField(field);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onSelectField(field);
                              }
                            }}
                            onMouseEnter={() => setHoveredKey(field.key)}
                            onMouseLeave={() => setHoveredKey(null)}
                            className="cursor-pointer focus:outline-none"
                          >
                            {/* Outer pulse ring on TAMPERED */}
                            {isTampered && !reduced && (
                              <motion.rect
                                x={x - 0.5}
                                y={y - 0.5}
                                width={w + 1}
                                height={h + 1}
                                rx="0.6"
                                fill="none"
                                stroke="#FF4D4F"
                                strokeWidth="0.45"
                                animate={{
                                  opacity: [0.25, 0.9, 0.25],
                                }}
                                transition={{
                                  duration: 1.8,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                }}
                              />
                            )}

                            <motion.rect
                              x={x}
                              y={y}
                              width={w}
                              height={h}
                              rx="0.4"
                              fill={
                                isSelected || isHovered
                                  ? isTampered
                                    ? "rgba(255, 77, 79, 0.28)"
                                    : "rgba(61, 220, 151, 0.2)"
                                  : fillColor
                              }
                              stroke={strokeColor}
                              strokeWidth={isSelected || isTampered ? 0.55 : 0.35}
                              initial={
                                reduced
                                  ? undefined
                                  : { pathLength: 0, opacity: 0 }
                              }
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{
                                duration: 0.45,
                                delay: index * 0.06,
                                ease: SATYA_EASE,
                              }}
                            />
                          </g>
                        </TooltipTrigger>
                        <TooltipContent>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{field.label}</span>
                            <span
                              className={cn(
                                isTampered
                                  ? "text-[var(--tamper)]"
                                  : isOk
                                  ? "text-[var(--seal)]"
                                  : "text-[var(--untrusted)]"
                              )}
                            >
                              {field.status}
                            </span>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </svg>
              )}
            </motion.div>
          ) : (
            /* Diagnostic fallback when warped image is unavailable (e.g. UNREADABLE) */
            <div className="flex w-full max-w-[460px] aspect-[1240/1754] flex-col items-center justify-center gap-5 rounded-sm border border-dashed border-[var(--line-strong)] bg-[var(--ink-900)]/60 p-6 text-center">
              <ScanLineIcon className="h-10 w-10 text-[var(--unreadable)]" />
              <div className="space-y-1.5">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--paper)]">
                  RECTIFIED CANVAS UNAVAILABLE
                </p>
                <p className="text-xs text-[var(--paper-muted)] max-w-xs">
                  All 4 corner ArUco fiducials are required to warp the paper
                  certificate into canonical coordinates.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                {[0, 1, 2, 3].map((id) => {
                  const ok = detectedIds.includes(id);
                  return (
                    <div
                      key={id}
                      className={cn(
                        "flex items-center gap-2 rounded-sm border px-3 py-2 font-mono text-[11px]",
                        ok
                          ? "border-[var(--seal)]/35 bg-[var(--seal)]/10 text-[var(--seal)]"
                          : "border-[var(--tamper)]/45 bg-[var(--tamper)]/10 text-[var(--tamper)]"
                      )}
                    >
                      <ArucoMarkerIcon id={id} detected={ok} />
                      <span>
                        ID {id}: {ok ? "LOCKED" : "MISSING"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Legend + Keyboard-accessible Synchronized Field Chips */}
        <div className="flex flex-col gap-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--paper-muted)]">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] border border-[var(--seal)] bg-[var(--seal)]/25" />
                GENUINE (OK)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] border border-[var(--tamper)] bg-[var(--tamper)]/30" />
                TAMPERED
              </span>
            </div>
            {fields.length > 0 && (
              <span>{fields.length} INSPECTED FIELDS</span>
            )}
          </div>

          {sortedFields.length > 0 && (
            <div
              role="list"
              aria-label="Inspected document fields"
              className="flex flex-wrap gap-2"
            >
              {sortedFields.map((field) => {
                const isTampered = field.status === "TAMPERED";
                const isOk = field.status === "OK";
                const isSelected = selectedFieldKey === field.key;

                return (
                  <button
                    key={field.key}
                    type="button"
                    onClick={() => onSelectField(field)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-sm border px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer",
                      isTampered
                        ? "border-[var(--tamper)]/55 bg-[var(--tamper)]/12 text-[var(--tamper)] hover:bg-[var(--tamper)]/20"
                        : isOk
                        ? "border-[var(--line-strong)] bg-[var(--ink-950)] text-[var(--paper)] hover:border-[var(--seal)]/60"
                        : "border-[var(--untrusted)]/50 bg-[var(--untrusted)]/12 text-[var(--untrusted)]",
                      isSelected && "ring-1 ring-[var(--accent)]"
                    )}
                  >
                    {isTampered ? (
                      <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
                    ) : isOk ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--seal)]" />
                    ) : (
                      <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{field.label}</span>
                    {isTampered && (
                      <span className="rounded-sm bg-[var(--tamper)] px-1 py-0.5 text-[9px] font-bold text-black">
                        INSPECT
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </TooltipProvider>
  );
}
