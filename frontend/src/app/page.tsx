"use client";

import React, { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import Lenis from "lenis";
import {
  AlertTriangle,
  ArrowDown,
  FilePlus2,
  History,
  Moon,
  RotateCcw,
  ScanLine as ScanLineIcon,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import {
  CaptureZone,
  type SelectedSubmission,
} from "@/components/CaptureZone";
import { IssuerStudio } from "@/components/IssuerStudio";
import { ScanSequence } from "@/components/ScanSequence";
import { VerdictBanner } from "@/components/VerdictBanner";
import { ForensicCanvas } from "@/components/ForensicCanvas";
import { FieldDiffDrawer } from "@/components/FieldDiffDrawer";
import { CryptoProofCard } from "@/components/CryptoProofCard";
import { ExplanationCard } from "@/components/ExplanationCard";
import { HeroSpecimen } from "@/components/HeroSpecimen";
import { ForgeryShowcase } from "@/components/ForgeryShowcase";
import { HowItWorksRail } from "@/components/HowItWorksRail";
import { SatyaReticleMark } from "@/components/brand/SatyaIcons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CornerTicks,
  MagneticButton,
  Marquee,
  Spotlight,
} from "@/components/motion/primitives";
import { IlluminatorField } from "@/components/motion/IlluminatorField";
import { SATYA_EASE } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { useTheme } from "@/lib/hooks/useTheme";
import { IS_MOCK_MODE, VerifyApiError, verifyDocument } from "@/lib/api";
import { DEMO_SAMPLES, type DemoSampleConfig } from "@/lib/samples";
import type { FieldEvidence, VerifyResponse } from "@/types/api";

/* -------------------------------------------------------------------------- */
/* Predictable Single-Page Verification State Machine                         */
/* -------------------------------------------------------------------------- */
type AppState =
  | { phase: "idle" }
  | {
      phase: "scanning";
      filename: string;
      previewSrc: string | null;
      isPdf: boolean;
      pendingResult: VerifyResponse | null;
      lastSubmission: SelectedSubmission;
    }
  | {
      phase: "result";
      result: VerifyResponse;
      selectedField: FieldEvidence | null;
      drawerOpen: boolean;
    }
  | {
      phase: "error";
      message: string;
      code: string;
      lastSubmission: SelectedSubmission | null;
    };

type AppAction =
  | { type: "START_SCAN"; submission: SelectedSubmission }
  | { type: "API_SUCCEEDED"; result: VerifyResponse }
  | { type: "CHOREOGRAPHY_DONE" }
  | {
      type: "API_FAILED";
      message: string;
      code: string;
      submission: SelectedSubmission;
    }
  | { type: "OPEN_FIELD"; field: FieldEvidence }
  | { type: "CLOSE_DRAWER" }
  | { type: "SELECT_FIELD"; field: FieldEvidence }
  | { type: "RESET" };

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "START_SCAN":
      return {
        phase: "scanning",
        filename: action.submission.file.name,
        previewSrc: action.submission.previewUrl,
        isPdf: action.submission.isPdf,
        pendingResult: null,
        lastSubmission: action.submission,
      };
    case "API_SUCCEEDED":
      if (state.phase !== "scanning") return state;
      return { ...state, pendingResult: action.result };
    case "CHOREOGRAPHY_DONE":
      if (state.phase !== "scanning" || !state.pendingResult) return state;
      return {
        phase: "result",
        result: state.pendingResult,
        selectedField: null,
        drawerOpen: false,
      };
    case "API_FAILED":
      return {
        phase: "error",
        message: action.message,
        code: action.code,
        lastSubmission: action.submission,
      };
    case "OPEN_FIELD":
      if (state.phase !== "result") return state;
      return {
        ...state,
        selectedField: action.field,
        drawerOpen: true,
      };
    case "SELECT_FIELD":
      if (state.phase !== "result") return state;
      return {
        ...state,
        selectedField: action.field,
      };
    case "CLOSE_DRAWER":
      if (state.phase !== "result") return state;
      return {
        ...state,
        drawerOpen: false,
      };
    case "RESET":
      return { phase: "idle" };
  }
}

export default function HomePage() {
  const reduced = useReducedMotionSafe();
  const { theme, toggleTheme } = useTheme();
  const [state, dispatch] = useReducer(reducer, { phase: "idle" });
  const [soundEnabled, setSoundEnabled] = useState(false); // muted by default
  const [studioTab, setStudioTab] = useState<"verify" | "issue">("verify");
  const [sessionScans, setSessionScans] = useState<
    Array<{
      id: string;
      filename: string;
      verdict: VerifyResponse["verdict"];
      verdict_code: string;
      timing_ms: number;
      at: string;
    }>
  >([]);
  const abortRef = useRef<AbortController | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (state.phase === "scanning" || state.phase === "result") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [state.phase]);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  // Smooth scroll via Lenis on the landing scene only (respects reduced motion)
  useEffect(() => {
    if (reduced || state.phase !== "idle") {
      lenisRef.current?.destroy();
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.35,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      if (lenisRef.current === lenis) {
        lenisRef.current = null;
      }
    };
  }, [reduced, state.phase]);

  const scrollToSection = useCallback(
    (selector: string) => {
      if (lenisRef.current && !reduced) {
        lenisRef.current.scrollTo(selector, {
          offset: -72,
          duration: 1.15,
        });
        return;
      }
      const el = document.querySelector(selector);
      el?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    },
    [reduced]
  );

  const runVerification = useCallback(
    async (submission: SelectedSubmission) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      dispatch({ type: "START_SCAN", submission });
      if (typeof window !== "undefined") {
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: true });
        } else {
          window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
        }
      }

      try {
        const result = await verifyDocument(submission.file, {
          scenarioHint: submission.scenarioHint,
          signal: controller.signal,
        });
        setSessionScans((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            filename: submission.file.name,
            verdict: result.verdict,
            verdict_code: result.verdict_code,
            timing_ms: result.timing_ms ?? 0,
            at: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }),
          },
          ...prev.slice(0, 9),
        ]);
        dispatch({ type: "API_SUCCEEDED", result });
      } catch (err) {
        if (err instanceof VerifyApiError && err.code === "ABORTED") {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Could not reach verifier service.";
        const code = err instanceof VerifyApiError ? err.code : "UNKNOWN";
        dispatch({
          type: "API_FAILED",
          message,
          code,
          submission,
        });
      }
    },
    [reduced]
  );

  const handleSelectDemo = useCallback(
    async (sample: DemoSampleConfig) => {
      if (!IS_MOCK_MODE && sample.realFileUrl) {
        try {
          const res = await fetch(sample.realFileUrl);
          if (res.ok) {
            const blob = await res.blob();
            const file = new File([blob], sample.filename, {
              type: blob.type || "image/jpeg",
            });
            await runVerification({
              file,
              previewUrl: sample.previewSrc,
              scenarioHint: sample.id,
              isPdf: false,
            });
            return;
          }
        } catch {
          // Fall through to synthetic file creation
        }
      }

      const syntheticFile = new File(
        [new Blob(["satyaseal-demo-sample"], { type: "image/jpeg" })],
        sample.filename,
        { type: "image/jpeg" }
      );
      await runVerification({
        file: syntheticFile,
        previewUrl: sample.previewSrc,
        scenarioHint: sample.id,
        isPdf: false,
      });
    },
    [runVerification]
  );

  const handleLaunchAlteredDemo = useCallback(() => {
    const alteredSample =
      DEMO_SAMPLES.find((s) => s.id === "altered") ?? DEMO_SAMPLES[0];
    handleSelectDemo(alteredSample);
  }, [handleSelectDemo]);

  const handleCancelScan = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "RESET" });
  }, []);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "RESET" });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }
  }, [reduced]);

  return (
    <IlluminatorField theme={theme}>
    <div className="relative min-h-dvh flex flex-col bg-transparent forensic-grid">
      {/* Top Instrument Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--ink-950)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <SatyaReticleMark size={26} />
            <div className="flex items-center gap-2">
              <span className="font-serif text-xl tracking-tight text-[var(--paper)] group-hover:text-[var(--accent)] transition-colors">
                SatyaSeal
              </span>
              <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--paper-muted)]">
                {"// FORENSIC LAB"}
              </span>
            </div>
          </button>

          {/* Smooth-scroll anchor nav in idle mode */}
          {state.phase === "idle" && (
            <nav
              aria-label="Homepage sections"
              className="hidden md:flex items-center gap-6 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--paper-muted)]"
            >
              <button
                type="button"
                onClick={() => scrollToSection("#intake")}
                className="hover:text-[var(--paper)] transition-colors cursor-pointer"
              >
                Intake
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("#anatomy")}
                className="hover:text-[var(--paper)] transition-colors cursor-pointer"
              >
                Ink Forensics
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("#architecture")}
                className="hover:text-[var(--paper)] transition-colors cursor-pointer"
              >
                4-Gate Pipeline
              </button>
            </nav>
          )}

          <div className="flex items-center gap-2">
            {IS_MOCK_MODE && (
              <Badge variant="accent" title="Offline mock fixture mode enabled">
                DEMO MODE
              </Badge>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light archival theme"
                  : "Switch to dark forensic theme"
              }
              title={
                theme === "dark"
                  ? "Switch to light archival theme"
                  : "Switch to dark forensic theme"
              }
              className="font-mono text-[10px] uppercase tracking-[0.12em]"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-[var(--accent)]" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
              <span className="hidden sm:inline">
                {theme === "dark" ? "Light" : "Dark"}
              </span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={
                soundEnabled ? "Mute audio cues" : "Enable audio cues"
              }
              title={
                soundEnabled ? "Mute audio cues" : "Enable subtle audio cues"
              }
              className="font-mono text-[10px] uppercase tracking-[0.12em]"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? "Audio On" : "Muted"}
              </span>
            </Button>
          </div>
        </div>

        {/* Scroll Progress Hairline */}
        {state.phase === "idle" && !reduced && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
            className="h-[1.5px] w-full bg-gradient-to-r from-[var(--accent)] via-[#e8c670] to-[var(--seal)]"
          />
        )}
      </header>

      {/* Main Scene Switcher */}
      <main className="relative z-10 flex-1">
        <AnimatePresence mode="wait">
          {/* -------------------- PHASE 1: IDLE / LANDING -------------------- */}
          {state.phase === "idle" && (
            <motion.div
              key="phase-idle"
              initial={reduced ? undefined : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduced ? undefined : { opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: SATYA_EASE }}
            >
              {/* 1. Editorial Command-Deck Hero */}
              <Spotlight
                className="relative border-b border-[var(--line)]"
                color="rgba(200, 162, 74, 0.1)"
              >
                {/* Ambient wax-gold radial halo */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[620px] rounded-full bg-[var(--accent)]/[0.06] blur-3xl"
                />

                <div className="relative mx-auto w-full max-w-6xl px-4 pt-10 pb-12 sm:px-6 sm:pt-16 sm:pb-20">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
                    {/* Left Editorial Typography & Action Row */}
                    <div className="lg:col-span-7 space-y-7">
                      <div className="inline-flex items-center gap-2.5 rounded-sm border border-[var(--line-strong)] bg-[var(--ink-900)]/90 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--accent)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--seal)]" />
                        <span>PHYSICAL DOCUMENT FORENSICS // ED25519</span>
                      </div>

                      <div className="space-y-1">
                        <div className="overflow-hidden">
                          <motion.h1
                            initial={reduced ? undefined : { y: "100%" }}
                            animate={{ y: 0 }}
                            transition={{ duration: 0.65, ease: SATYA_EASE }}
                            className="font-serif text-[clamp(2.9rem,6.4vw,5.25rem)] leading-[0.92] tracking-tight text-[var(--paper)]"
                          >
                            Trust the seal.
                          </motion.h1>
                        </div>
                        <div className="overflow-hidden pb-2">
                          <motion.p
                            initial={reduced ? undefined : { y: "100%" }}
                            animate={{ y: 0 }}
                            transition={{
                              duration: 0.65,
                              delay: 0.1,
                              ease: SATYA_EASE,
                            }}
                            className="font-serif italic text-[clamp(2.7rem,6vw,4.95rem)] leading-[1.02] tracking-tight text-[var(--accent)]"
                          >
                            Verify the paper.
                          </motion.p>
                        </div>
                      </div>

                      <motion.p
                        initial={reduced ? undefined : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.55,
                          delay: 0.18,
                          ease: SATYA_EASE,
                        }}
                        className="max-w-xl text-sm sm:text-base leading-relaxed text-[var(--paper-muted)]"
                      >
                        SatyaSeal bridges cryptographic identity and physical
                        ink. Photograph any signed certificate to verify its
                        Ed25519 QR manifest, warp perspective to 1240×1754, and
                        uncover field-level physical tampering.
                      </motion.p>

                      {/* Primary CTAs */}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <MagneticButton
                          type="button"
                          onClick={() => scrollToSection("#intake")}
                          className="inline-flex h-12 items-center justify-center gap-2.5 rounded-sm bg-[var(--cta-bg)] px-6 font-sans text-sm font-semibold text-[var(--cta-fg)] shadow-sm hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
                        >
                          <ScanLineIcon className="h-4 w-4" />
                          <span>Scan or Upload Certificate</span>
                          <ArrowDown className="h-4 w-4" />
                        </MagneticButton>

                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={handleLaunchAlteredDemo}
                          className="h-12"
                        >
                          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                          <span>Run Altered CGPA Demo</span>
                        </Button>
                      </div>

                      {/* Architectural Spec Strip */}
                      <div className="grid grid-cols-3 gap-3 border-t border-[var(--line)] pt-6 max-w-xl">
                        <div>
                          <div className="font-mono text-xs sm:text-sm font-semibold text-[var(--paper)] tabular-nums">
                            1240×1754
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--paper-muted)]">
                            Canonical Warp
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-xs sm:text-sm font-semibold text-[var(--paper)]">
                            Ed25519
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--paper-muted)]">
                            Detached SS1 QR
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-xs sm:text-sm font-semibold text-[var(--paper)]">
                            OCR + Ink
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--paper-muted)]">
                            Residual Diff
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Interactive Forensic Document Specimen */}
                    <div className="lg:col-span-5">
                      <HeroSpecimen onLaunchDemo={handleLaunchAlteredDemo} />
                    </div>
                  </div>
                </div>
              </Spotlight>

              {/* 2. Marquee Trust Strip */}
              <Marquee
                items={[
                  "ED25519 CANONICAL SIGNATURES",
                  "ARUCO 4-CORNER RECTIFICATION",
                  "OCR + FOREIGN-INK MASK DIFF",
                  "1240×1754 FORENSIC NORMALIZATION",
                  "ZERO-TRUST PAPER VERIFICATION",
                ]}
              />

              {/* 3. Optical Intake Platen (#intake) */}
              <section
                id="intake"
                aria-label="Optical Intake Station"
                className="mx-auto w-full max-w-5xl px-4 pt-14 pb-6 sm:px-6 sm:pt-20"
              >
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">
                      {studioTab === "verify"
                        ? "Optical Intake Platen"
                        : "Institution Issuance & Attack Simulator"}
                    </span>
                    <h2 className="mt-1 font-serif text-3xl sm:text-4xl text-[var(--paper)]">
                      {studioTab === "verify"
                        ? "Submit a certificate or test a live attack scenario."
                        : "Generate signed certificates, simulate tampering, or revoke IDs."}
                    </h2>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Workspace mode"
                    className="inline-flex rounded-sm border border-[var(--line-strong)] bg-[var(--ink-900)] p-1 gap-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={studioTab === "verify"}
                      onClick={() => setStudioTab("verify")}
                      className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                        studioTab === "verify"
                          ? "bg-[var(--cta-bg)] text-[var(--cta-fg)] font-semibold"
                          : "text-[var(--paper-muted)] hover:text-[var(--paper)]"
                      }`}
                    >
                      <ScanLineIcon className="h-3.5 w-3.5" />
                      <span>Verify Document</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={studioTab === "issue"}
                      onClick={() => setStudioTab("issue")}
                      className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                        studioTab === "issue"
                          ? "bg-[var(--cta-bg)] text-[var(--cta-fg)] font-semibold"
                          : "text-[var(--paper-muted)] hover:text-[var(--paper)]"
                      }`}
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>Issue &amp; Attack Lab</span>
                    </button>
                  </div>
                </div>

                {studioTab === "verify" ? (
                  <CaptureZone
                    onSubmitFile={runVerification}
                    onSelectDemo={handleSelectDemo}
                  />
                ) : (
                  <IssuerStudio onVerifyGenerated={runVerification} />
                )}

                {sessionScans.length > 0 && (
                  <div className="mt-6 rounded-md border border-[var(--line)] bg-[var(--ink-900)]/80 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
                        <History className="h-3.5 w-3.5" />
                        <span>
                          Session Audit Log ({sessionScans.length} live scan
                          {sessionScans.length === 1 ? "" : "s"})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 font-mono text-[10px]">
                        <span className="text-[var(--seal)]">
                          VERIFIED:{" "}
                          {
                            sessionScans.filter((s) => s.verdict === "VERIFIED")
                              .length
                          }
                        </span>
                        <span className="text-[var(--tamper)]">
                          ALTERED:{" "}
                          {
                            sessionScans.filter((s) => s.verdict === "ALTERED")
                              .length
                          }
                        </span>
                        <span className="text-[var(--untrusted)]">
                          UNTRUSTED:{" "}
                          {
                            sessionScans.filter(
                              (s) => s.verdict === "UNTRUSTED"
                            ).length
                          }
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {sessionScans.slice(0, 6).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/70 px-3 py-2 font-mono text-[10px]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[var(--paper)]">
                              {item.filename}
                            </div>
                            <div className="text-[var(--paper-muted)]">
                              {item.verdict_code} · {item.timing_ms} ms ·{" "}
                              {item.at}
                            </div>
                          </div>
                          <Badge
                            variant={
                              item.verdict === "VERIFIED"
                                ? "verified"
                                : item.verdict === "ALTERED"
                                ? "altered"
                                : item.verdict === "UNTRUSTED"
                                ? "untrusted"
                                : "unreadable"
                            }
                          >
                            {item.verdict}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* 4. Interactive Physical Blind-Spot Showcase (#anatomy) */}
              <ForgeryShowcase onLaunchDemo={handleLaunchAlteredDemo} />

              {/* 5. Sticky 4-Gate Architecture Rail (#architecture) */}
              <HowItWorksRail />
            </motion.div>
          )}

          {/* -------------------- PHASE 2: SCANNING ------------------------- */}
          {state.phase === "scanning" && (
            <motion.div
              key="phase-scanning"
              initial={reduced ? undefined : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: SATYA_EASE }}
              className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12"
            >
              <ScanSequence
                filename={state.filename}
                previewSrc={state.previewSrc}
                isPdf={state.isPdf}
                resultReady={Boolean(state.pendingResult)}
                soundEnabled={soundEnabled}
                onChoreographyComplete={() =>
                  dispatch({ type: "CHOREOGRAPHY_DONE" })
                }
                onCancel={handleCancelScan}
              />
            </motion.div>
          )}

          {/* -------------------- PHASE 3: RESULT --------------------------- */}
          {state.phase === "result" && (
            <motion.div
              key="phase-result"
              initial={reduced ? undefined : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.35, ease: SATYA_EASE }}
              className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10 space-y-6"
            >
              <VerdictBanner
                result={state.result}
                soundEnabled={soundEnabled}
                onReset={handleReset}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7">
                  <ForensicCanvas
                    verdict={state.result.verdict}
                    geometry={state.result.geometry}
                    fields={state.result.fields ?? []}
                    selectedFieldKey={state.selectedField?.key ?? null}
                    onSelectField={(field) =>
                      dispatch({ type: "OPEN_FIELD", field })
                    }
                  />
                </div>

                <div className="lg:col-span-5 space-y-6">
                  <ExplanationCard result={state.result} />
                  <CryptoProofCard
                    result={state.result}
                    fields={state.result.fields ?? []}
                    defaultOpen={state.result.verdict !== "VERIFIED"}
                  />
                </div>
              </div>

              <FieldDiffDrawer
                open={state.drawerOpen}
                onOpenChange={(open) => {
                  if (!open) dispatch({ type: "CLOSE_DRAWER" });
                }}
                fields={state.result.fields ?? []}
                activeField={state.selectedField}
                onSelectField={(field) =>
                  dispatch({ type: "SELECT_FIELD", field })
                }
              />
            </motion.div>
          )}

          {/* -------------------- PHASE 4: ERROR ---------------------------- */}
          {state.phase === "error" && (
            <motion.div
              key="phase-error"
              initial={reduced ? undefined : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.3, ease: SATYA_EASE }}
              className="mx-auto w-full max-w-2xl px-4 py-16 sm:px-6"
            >
              <div className="relative rounded-md border border-[var(--tamper)]/45 bg-[var(--ink-900)] p-6 sm:p-8 space-y-5">
                <CornerTicks tone="tamper" />
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[var(--tamper)]/45 bg-[var(--tamper)]/15 text-[var(--tamper)]">
                    <WifiOff className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5">
                    <Badge variant="altered">{state.code}</Badge>
                    <h1 className="font-serif text-3xl text-[var(--paper)]">
                      Could not reach verifier
                    </h1>
                    <p className="text-sm leading-relaxed text-[var(--paper-muted)]">
                      {state.message}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {state.lastSubmission && (
                    <Button
                      variant="primary"
                      onClick={() => runVerification(state.lastSubmission!)}
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Retry verification</span>
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    onClick={handleLaunchAlteredDemo}
                  >
                    <AlertTriangle className="h-4 w-4 text-[var(--accent)]" />
                    <span>Use demo sample instead</span>
                  </Button>

                  <Button variant="ghost" onClick={handleReset}>
                    Back to capture
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Subtle Footer */}
      <footer className="no-print border-t border-[var(--line)] bg-[var(--ink-950)]/90 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--paper-muted)]/75">
          <span>SATYASEAL // PHYSICAL DOCUMENT FORENSICS</span>
          <span>ED25519 · ARUCO · INK-MASK RESIDUAL</span>
        </div>
      </footer>
    </div>
    </IlluminatorField>
  );
}
