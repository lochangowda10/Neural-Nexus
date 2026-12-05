"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertOctagon, ArrowRight, CheckCircle2, Eye } from "lucide-react";
import alteredMock from "@/mocks/altered.json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CornerTicks, Reveal } from "@/components/motion/primitives";
import { SATYA_EASE } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { cn } from "@/lib/utils";

interface ForgeryShowcaseProps {
  onLaunchDemo: () => void;
}

export function ForgeryShowcase({ onLaunchDemo }: ForgeryShowcaseProps) {
  const reduced = useReducedMotionSafe();
  const [layer, setLayer] = useState<"qr" | "forensic">("forensic");

  const cgpaField = alteredMock.fields.find((f) => f.key === "g");

  return (
    <section
      id="anatomy"
      aria-label="Why Cryptographic QR Alone Fails"
      className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20"
    >
      <Reveal className="rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/85 p-5 sm:p-8 relative overflow-hidden">
        <CornerTicks tone="accent" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Narrative */}
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-sm border border-[var(--tamper)]/35 bg-[var(--tamper)]/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--tamper)]">
              THE PHYSICAL BLIND SPOT
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl leading-[1.02] text-[var(--paper)]">
              A valid QR signature cannot see{" "}
              <span className="italic text-[var(--accent)]">wet ink</span> on
              paper.
            </h2>

            <p className="text-sm leading-relaxed text-[var(--paper-muted)]">
              Traditional QR verifiers only decode what the issuer signed—they
              never inspect whether the printed grade beside it was scraped or
              overwritten after printing. SatyaSeal rebuilds the signed
              document and runs pixel-level ink forensics on every field.
            </p>

            {/* Interactive Layer Switcher */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLayer("qr")}
                className={cn(
                  "rounded-sm border p-3 text-left transition-colors cursor-pointer",
                  layer === "qr"
                    ? "border-[var(--seal)]/60 bg-[var(--seal)]/10"
                    : "border-[var(--line)] bg-[var(--ink-950)]/70 hover:border-[var(--line-strong)]"
                )}
              >
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--seal)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Standard QR App</span>
                </div>
                <div className="mt-1 text-xs text-[var(--paper)]">
                  Sees valid signature &ldquo;8.14&rdquo;
                </div>
              </button>

              <button
                type="button"
                onClick={() => setLayer("forensic")}
                className={cn(
                  "rounded-sm border p-3 text-left transition-colors cursor-pointer",
                  layer === "forensic"
                    ? "border-[var(--tamper)]/65 bg-[var(--tamper)]/10"
                    : "border-[var(--line)] bg-[var(--ink-950)]/70 hover:border-[var(--line-strong)]"
                )}
              >
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--tamper)]">
                  <AlertOctagon className="h-3.5 w-3.5" />
                  <span>SatyaSeal Lens</span>
                </div>
                <div className="mt-1 text-xs text-[var(--paper)]">
                  Catches &ldquo;9.14&rdquo; pen overwrite
                </div>
              </button>
            </div>

            <div className="pt-1">
              <Button variant="primary" size="md" onClick={onLaunchDemo}>
                <Eye className="h-4 w-4" />
                <span>Inspect this alteration live</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Right Live Specimen Comparison Card */}
          <div className="lg:col-span-7">
            <div className="rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-[var(--paper)]">
                  SPECIMEN // BMS26-041 · FIELD &quot;CGPA&quot;
                </span>
                <Badge variant={layer === "qr" ? "verified" : "altered"}>
                  {layer === "qr"
                    ? "QR PAYLOAD: 8.14 (PASS)"
                    : "INK RESIDUAL: 0.142 (TAMPERED)"}
                </Badge>
              </div>

              <AnimatePresence mode="wait">
                {layer === "qr" ? (
                  <motion.div
                    key="qr-view"
                    initial={reduced ? undefined : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.25, ease: SATYA_EASE }}
                    className="space-y-3"
                  >
                    <div className="overflow-hidden rounded-sm border border-[var(--seal)]/35 bg-[#0A0C10]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cgpaField?.crop_expected_b64 ?? ""}
                        alt="Canonical expected CGPA 8.14 from QR"
                        className="w-full h-auto object-contain"
                      />
                    </div>
                    <p className="font-mono text-xs text-[var(--seal)]">
                      Ed25519 signature verified against bmsce_reg_2026. Signed
                      manifest declares CGPA = 8.14 — blind to physical paper.
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="forensic-view"
                    initial={reduced ? undefined : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.25, ease: SATYA_EASE }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="overflow-hidden rounded-sm border border-[var(--line-strong)] bg-[#0A0C10]">
                        <div className="border-b border-[var(--line)] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                          Captured Paper Scan
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cgpaField?.crop_captured_b64 ?? ""}
                          alt="Captured altered CGPA 9.14 on paper"
                          className="w-full h-auto object-contain"
                        />
                      </div>
                      <div className="overflow-hidden rounded-sm border border-[var(--tamper)]/45 bg-[#0A0C10]">
                        <div className="border-b border-[var(--line)] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--tamper)]">
                          Foreign-Ink Heatmap
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cgpaField?.crop_diff_b64 ?? ""}
                          alt="Foreign ink heatmap highlighting altered digit 9"
                          className="w-full h-auto object-contain"
                        />
                      </div>
                    </div>
                    <p className="font-mono text-xs text-[var(--tamper)]">
                      {cgpaField?.reason}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
