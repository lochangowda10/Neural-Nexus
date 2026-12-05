"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Clock,
  Building2,
  FileDown,
} from "lucide-react";
import { downloadForensicReport } from "@/lib/reportExport";
import { VerdictEmblem } from "@/components/brand/SatyaIcons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BorderBeam,
  CornerTicks,
  CountUp,
} from "@/components/motion/primitives";
import { SATYA_EASE, SPRING_SEAL } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { getVerdictMeta } from "@/lib/format";
import { playVerdictCue, triggerVerdictHaptic } from "@/lib/sound";
import type { VerifyResponse } from "@/types/api";
import { cn } from "@/lib/utils";

interface VerdictBannerProps {
  result: VerifyResponse;
  soundEnabled: boolean;
  onReset: () => void;
}

export function VerdictBanner({
  result,
  soundEnabled,
  onReset,
}: VerdictBannerProps) {
  const reduced = useReducedMotionSafe();
  const meta = getVerdictMeta(result.verdict);
  const bannerRef = useRef<HTMLDivElement>(null);
  const [showSticky, setShowSticky] = useState(false);

  useEffect(() => {
    playVerdictCue(soundEnabled, result.verdict);
    triggerVerdictHaptic(result.verdict);
  }, [result.verdict, soundEnabled]);

  useEffect(() => {
    const el = bannerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowSticky(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const badgeVariant =
    result.verdict === "VERIFIED"
      ? "verified"
      : result.verdict === "ALTERED"
      ? "altered"
      : result.verdict === "UNTRUSTED"
      ? "untrusted"
      : "unreadable";

  const shouldShake =
    !reduced &&
    (result.verdict === "ALTERED" || result.verdict === "UNTRUSTED");

  const issuerName = result.crypto?.issuer_name ?? null;
  const issuerTrusted = result.crypto?.issuer_trusted ?? false;

  return (
    <>
      {/* Sticky Compact Verdict Bar when scrolled down */}
      <AnimatePresence>
        {showSticky && (
          <motion.div
            initial={reduced ? undefined : { y: -64, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduced ? undefined : { y: -64, opacity: 0 }}
            transition={{ duration: 0.24, ease: SATYA_EASE }}
            className="no-print fixed inset-x-0 top-0 z-40 border-b border-[var(--line-strong)] bg-[var(--ink-950)]/90 backdrop-blur-md"
          >
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-3 min-w-0">
                <VerdictEmblem verdict={result.verdict} size={28} />
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "font-serif text-xl leading-none tracking-tight",
                      meta.textClass
                    )}
                  >
                    {meta.label}
                  </span>
                  <Badge variant={badgeVariant} className="hidden sm:inline-flex">
                    {result.verdict_code}
                  </Badge>
                </div>
              </div>

              <Button variant="outline" size="sm" onClick={onReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Verify another</span>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Hero Verdict Banner */}
      <motion.section
        ref={bannerRef}
        aria-live="assertive"
        aria-label={`Verification verdict: ${meta.label}`}
        initial={
          reduced
            ? undefined
            : {
                opacity: 0,
                scale: 1.04,
              }
        }
        animate={
          reduced
            ? { opacity: 1 }
            : shouldShake
            ? {
                opacity: 1,
                scale: 1,
                x: [0, -6, 5, -3, 2, 0],
              }
            : {
                opacity: 1,
                scale: 1,
              }
        }
        transition={
          shouldShake
            ? { duration: 0.55, ease: SATYA_EASE }
            : SPRING_SEAL
        }
        style={{ boxShadow: meta.glowStyle }}
        className={cn(
          "relative overflow-hidden rounded-md border bg-[var(--ink-900)]/95 p-5 sm:p-8",
          meta.borderClass
        )}
      >
        <CornerTicks
          tone={
            result.verdict === "VERIFIED"
              ? "seal"
              : result.verdict === "ALTERED"
              ? "tamper"
              : "accent"
          }
        />
        <BorderBeam
          active={result.verdict === "ALTERED" || result.verdict === "VERIFIED"}
          color={meta.colorVar}
        />

        {/* Subtle radial verdict wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl opacity-20"
          style={{ background: meta.colorVar }}
        />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4 sm:gap-5">
            <VerdictEmblem verdict={result.verdict} size={60} />

            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={badgeVariant}>{result.verdict_code}</Badge>
                {typeof result.timing_ms === "number" && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                    <Clock className="h-3 w-3 text-[var(--accent)]" />
                    <span>
                      Processed in{" "}
                      <CountUp value={result.timing_ms} suffix=" ms" />
                    </span>
                  </span>
                )}
              </div>

              <div className="overflow-hidden">
                <motion.h1
                  initial={reduced ? undefined : { y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.5, ease: SATYA_EASE }}
                  className={cn(
                    "font-serif text-4xl sm:text-6xl leading-[0.95] tracking-tight",
                    meta.textClass
                  )}
                >
                  {meta.label}
                </motion.h1>
              </div>

              <p className="text-sm sm:text-base font-medium text-[var(--paper)]">
                {meta.headline}
              </p>

              {result.confidence_notes && (
                <p className="max-w-2xl font-mono text-xs leading-relaxed text-[var(--paper-muted)]">
                  {result.confidence_notes}
                </p>
              )}

              {issuerName && (
                <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--paper-muted)]">
                  <Building2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="truncate max-w-md">{issuerName}</span>
                  {issuerTrusted ? (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--seal)]/35 bg-[var(--seal)]/10 px-1.5 py-0.5 font-mono text-[10px] text-[var(--seal)]">
                      <ShieldCheck className="h-3 w-3" />
                      TRUSTED REGISTRY
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--untrusted)]/40 bg-[var(--untrusted)]/10 px-1.5 py-0.5 font-mono text-[10px] text-[var(--untrusted)]">
                      {result.verdict === "UNTRUSTED" ? (
                        <ShieldAlert className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      UNREGISTERED KEY
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-3 self-start lg:self-center shrink-0">
            <Button
              variant="primary"
              size="lg"
              onClick={() => downloadForensicReport(result)}
            >
              <FileDown className="h-4 w-4" />
              <span>Download Report</span>
            </Button>
            <Button variant="outline" size="lg" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              <span>Verify another document</span>
            </Button>
          </div>
        </div>
      </motion.section>
    </>
  );
}
