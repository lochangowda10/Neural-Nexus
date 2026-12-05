"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Camera,
  FileText,
  Upload,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  ScanSearch,
  X,
  ArrowRight,
  ClipboardPaste,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BorderBeam,
  CornerTicks,
  MagneticButton,
  Spotlight,
} from "@/components/motion/primitives";
import { SATYA_EASE, SPRING_SNAPPY } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { DEMO_SAMPLES, type DemoSampleConfig } from "@/lib/samples";
import { formatBytes } from "@/lib/format";
import type { DemoScenarioId } from "@/types/api";
import { cn } from "@/lib/utils";

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "application/pdf",
]);

export interface SelectedSubmission {
  file: File;
  previewUrl: string | null;
  scenarioHint?: DemoScenarioId;
  isPdf: boolean;
}

interface CaptureZoneProps {
  onSubmitFile: (submission: SelectedSubmission) => void;
  onSelectDemo: (sample: DemoSampleConfig) => void;
  disabled?: boolean;
}

export function CaptureZone({
  onSubmitFile,
  onSelectDemo,
  disabled = false,
}: CaptureZoneProps) {
  const reduced = useReducedMotionSafe();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [staged, setStaged] = useState<SelectedSubmission | null>(null);

  const revokePreview = useCallback((item: SelectedSubmission | null) => {
    if (item?.previewUrl && item.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }, []);

  useEffect(() => {
    return () => {
      revokePreview(staged);
    };
  }, [staged, revokePreview]);

  const validateAndStage = useCallback(
    (file: File) => {
      setErrorMsg(null);

      const lowerName = file.name.toLowerCase();
      const validMime =
        ALLOWED_TYPES.has(file.type) ||
        file.type.startsWith("image/") ||
        lowerName.endsWith(".pdf") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".png");

      if (!validMime) {
        setErrorMsg(
          "Unsupported format. Please capture or upload a JPEG, PNG, or PDF certificate."
        );
        return;
      }

      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg(
          `File exceeds 15 MB (${formatBytes(file.size)}). Please capture a lighter image.`
        );
        return;
      }

      const isPdf =
        file.type === "application/pdf" || lowerName.endsWith(".pdf");
      const previewUrl = isPdf ? null : URL.createObjectURL(file);

      revokePreview(staged);
      const next: SelectedSubmission = {
        file,
        previewUrl,
        isPdf,
      };
      setStaged(next);
    },
    [revokePreview, staged]
  );

  // Paste from clipboard support on desktop
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (disabled) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/") || item.type === "application/pdf") {
          const blob = item.getAsFile();
          if (blob) {
            const pastedFile = new File(
              [blob],
              blob.name || `clipboard-capture-${Date.now()}.png`,
              { type: blob.type }
            );
            validateAndStage(pastedFile);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [disabled, validateAndStage]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      validateAndStage(dropped);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (picked) {
      validateAndStage(picked);
    }
    e.target.value = "";
  };

  const clearStaged = () => {
    revokePreview(staged);
    setStaged(null);
    setErrorMsg(null);
  };

  return (
    <section
      aria-label="Certificate Capture & Upload Station"
      className="w-full space-y-5"
    >
      {/* Hidden native inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,application/pdf"
        capture="environment"
        onChange={handleFileInput}
        className="sr-only"
        aria-label="Take photo with rear camera"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        onChange={handleFileInput}
        className="sr-only"
        aria-label="Upload certificate image or PDF"
      />

      {/* Main Capture / Dropzone Surface */}
      <Spotlight className="rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/90">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "relative min-h-[290px] sm:min-h-[330px] p-5 sm:p-8 flex flex-col justify-between transition-colors",
            isDragging && "bg-[var(--accent)]/[0.06]"
          )}
        >
          <BorderBeam active={isDragging} color="var(--accent)" />

          {/* Animated corner reticle brackets that lock on during drag */}
          <motion.div
            aria-hidden="true"
            animate={
              reduced
                ? undefined
                : {
                    scale: isDragging ? 0.975 : 1,
                  }
            }
            transition={SPRING_SNAPPY}
            className="pointer-events-none absolute inset-3 sm:inset-4"
          >
            <CornerTicks tone={isDragging ? "accent" : "line"} />
            {/* Viewfinder center crosshair */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20">
              <div className="h-6 w-px bg-[var(--paper)] mx-auto" />
              <div className="w-6 h-px bg-[var(--paper)] -mt-3" />
            </div>
          </motion.div>

          {/* Top viewfinder telemetry bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--paper-muted)]">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              OPTICAL INTAKE // 1240×1754 WARP READY
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[var(--paper-muted)]/80">
              <ClipboardPaste className="h-3 w-3" />
              DROP, BROWSE, OR PASTE (CTRL+V)
            </span>
          </div>

          {/* Center Stage: Empty Viewfinder OR Staged Preview */}
          <AnimatePresence mode="wait">
            {!staged ? (
              <motion.div
                key="empty-stage"
                initial={reduced ? undefined : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: SATYA_EASE }}
                className="relative z-10 my-auto py-6 flex flex-col items-center text-center gap-4"
              >
                <div className="inline-flex items-center gap-2 rounded-sm border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
                  Keep all 4 corner markers inside the frame
                </div>

                <div className="space-y-1.5 max-w-md">
                  <h2 className="font-serif text-2xl sm:text-3xl tracking-tight text-[var(--paper)]">
                    Present Physical Certificate
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--paper-muted)] leading-relaxed">
                    Capture a well-lit photograph on a flat surface, or drop a
                    scanned JPEG, PNG, or PDF up to 15 MB.
                  </p>
                </div>

                {/* Mobile-first big thumb CTA + secondary upload */}
                <div className="flex flex-col sm:flex-row w-full sm:w-auto items-stretch sm:items-center gap-3 pt-1">
                  <MagneticButton
                    type="button"
                    disabled={disabled}
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex h-12 sm:h-11 items-center justify-center gap-2.5 rounded-sm bg-[var(--cta-bg)] px-6 font-sans text-sm font-semibold text-[var(--cta-fg)] shadow-sm hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture with Camera</span>
                  </MagneticButton>

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={disabled}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-12 sm:h-11"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Upload from Gallery</span>
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="staged-stage"
                initial={reduced ? undefined : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduced ? undefined : { opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.28, ease: SATYA_EASE }}
                className="relative z-10 my-auto py-4 flex flex-col sm:flex-row items-center gap-5"
              >
                <motion.div
                  layoutId="forensic-document-stage"
                  className="relative h-36 w-28 shrink-0 overflow-hidden rounded-sm border border-[var(--accent)]/45 bg-[var(--ink-950)] flex items-center justify-center shadow-lg"
                >
                  {staged.isPdf || !staged.previewUrl ? (
                    <div className="flex flex-col items-center gap-1.5 text-[var(--accent)]">
                      <FileText className="h-8 w-8" />
                      <span className="font-mono text-[10px] uppercase">PDF</span>
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={staged.previewUrl}
                      alt={`Preview of ${staged.file.name}`}
                      className="h-full w-full object-cover"
                    />
                  )}
                </motion.div>

                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--seal)]">
                    CAPTURE STAGED FOR FORENSIC PIPELINE
                  </div>
                  <p className="truncate font-mono text-sm text-[var(--paper)]">
                    {staged.file.name}
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 font-mono text-[11px] text-[var(--paper-muted)]">
                    <span>{formatBytes(staged.file.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{staged.file.type || "document/image"}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-2">
                    <MagneticButton
                      type="button"
                      disabled={disabled}
                      onClick={() => onSubmitFile(staged)}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-[var(--cta-bg)] px-5 font-sans text-sm font-semibold text-[var(--cta-fg)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
                    >
                      <span>Run Forensic Verification</span>
                      <ArrowRight className="h-4 w-4" />
                    </MagneticButton>
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      onClick={clearStaged}
                      disabled={disabled}
                    >
                      <X className="h-4 w-4" />
                      <span>Replace</span>
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Validation error strip */}
          <AnimatePresence>
            {errorMsg && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="relative z-10 mt-2 rounded-sm border border-[var(--tamper)]/45 bg-[var(--tamper)]/10 px-3.5 py-2.5 font-mono text-xs text-[var(--tamper)]"
              >
                {errorMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom bar fiducial hint */}
          <div className="relative z-10 flex items-center justify-between border-t border-[var(--line)] pt-3 font-mono text-[10px] tracking-[0.14em] text-[var(--paper-muted)]/75">
            <span>ARUCO DICT_4X4_50 // IDs [0,1,2,3]</span>
            <span>JPEG · PNG · PDF ≤ 15 MB</span>
          </div>
        </div>
      </Spotlight>

      {/* Demo Quick-Load Dock */}
      <div className="rounded-md border border-[var(--line)] bg-[var(--ink-900)]/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--paper)]">
              Demo Quick-Load Scenarios
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
            One-tap forensic simulation
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DEMO_SAMPLES.map((sample) => {
            const Icon =
              sample.expectedVerdict === "VERIFIED"
                ? ShieldCheck
                : sample.expectedVerdict === "ALTERED"
                ? AlertTriangle
                : sample.expectedVerdict === "UNTRUSTED"
                ? ShieldAlert
                : ScanSearch;

            const badgeVariant =
              sample.expectedVerdict === "VERIFIED"
                ? "verified"
                : sample.expectedVerdict === "ALTERED"
                ? "altered"
                : sample.expectedVerdict === "UNTRUSTED"
                ? "untrusted"
                : "unreadable";

            return (
              <motion.button
                key={sample.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectDemo(sample)}
                whileHover={reduced ? undefined : { y: -2 }}
                whileTap={reduced ? undefined : { scale: 0.985 }}
                transition={SPRING_SNAPPY}
                className={cn(
                  "group relative flex flex-col items-start gap-2 rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/80 p-3 text-left transition-colors cursor-pointer",
                  "hover:border-[var(--accent)]/55 hover:bg-[var(--ink-800)]/80",
                  "disabled:opacity-50 disabled:pointer-events-none"
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      sample.expectedVerdict === "VERIFIED" && "text-[var(--seal)]",
                      sample.expectedVerdict === "ALTERED" && "text-[var(--tamper)]",
                      sample.expectedVerdict === "UNTRUSTED" &&
                        "text-[var(--untrusted)]",
                      sample.expectedVerdict === "UNREADABLE" &&
                        "text-[var(--unreadable)]"
                    )}
                  />
                  <Badge variant={badgeVariant}>{sample.expectedVerdict}</Badge>
                </div>
                <div>
                  <div className="text-xs font-medium text-[var(--paper)]">
                    {sample.label}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[var(--paper-muted)] line-clamp-2">
                    {sample.shortDesc}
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
