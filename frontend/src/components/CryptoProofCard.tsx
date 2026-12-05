"use client";

import React, { useMemo, useState } from "react";
import * as Collapsible from "@radix-ui/react-collapsible";
import { motion, AnimatePresence } from "motion/react";
import {
  ChevronDown,
  Copy,
  Check,
  KeyRound,
  ShieldCheck,
  ShieldX,
  AlertTriangle,
  Link2,
  Link2Off,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArucoMarkerIcon } from "@/components/brand/SatyaIcons";
import { extractPayloadEntries, truncateMiddle } from "@/lib/format";
import { SATYA_EASE } from "@/components/motion/constants";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import type { FieldEvidence, VerifyResponse } from "@/types/api";
import { cn } from "@/lib/utils";

interface CryptoProofCardProps {
  result: VerifyResponse;
  fields: FieldEvidence[];
  defaultOpen?: boolean;
}

export function CryptoProofCard({
  result,
  fields,
  defaultOpen = true,
}: CryptoProofCardProps) {
  const reduced = useReducedMotionSafe();
  const [open, setOpen] = useState(defaultOpen);
  const [tokenExpanded, setTokenExpanded] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const crypto = result.crypto;
  const geometry = result.geometry;

  const sigValid = crypto?.signature_valid === true;
  const issuerTrusted = crypto?.issuer_trusted === true;
  const qrDetected = crypto?.qr_detected === true;

  const tamperedKeys = useMemo(
    () =>
      new Set(
        fields.filter((f) => f.status === "TAMPERED").map((f) => f.key)
      ),
    [fields]
  );

  const payloadEntries = useMemo(
    () => extractPayloadEntries(crypto?.signed_payload),
    [crypto?.signed_payload]
  );

  const rawTokenDisplay =
    crypto?.raw_token ??
    (qrDetected && crypto?.token_version && crypto?.issuer_id
      ? `${crypto.token_version}.${crypto.issuer_id}.<canonical_b64url_payload>.<ed25519_sig>`
      : null);

  const handleCopyToken = async () => {
    if (!rawTokenDisplay) return;
    try {
      await navigator.clipboard.writeText(rawTokenDisplay);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const detectedIds = geometry?.aruco_detected_ids ?? [];
  const allTrustLinksOk = sigValid && issuerTrusted;
  const paperLinkIntact = allTrustLinksOk && result.verdict === "VERIFIED";

  return (
    <Collapsible.Root
      open={open}
      onOpenChange={setOpen}
      className="rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/90 overflow-hidden"
    >
      {/* Trigger Header */}
      <Collapsible.Trigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-3 px-4 py-4 sm:px-5 text-left hover:bg-[var(--ghost-hover)] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border",
                sigValid && issuerTrusted
                  ? "border-[var(--seal)]/40 bg-[var(--seal)]/12 text-[var(--seal)]"
                  : qrDetected
                  ? "border-[var(--untrusted)]/45 bg-[var(--untrusted)]/12 text-[var(--untrusted)]"
                  : "border-[var(--unreadable)]/35 bg-[var(--unreadable)]/12 text-[var(--unreadable)]"
              )}
            >
              {sigValid ? (
                <ShieldCheck className="h-4.5 w-4.5" />
              ) : qrDetected ? (
                <ShieldX className="h-4.5 w-4.5" />
              ) : (
                <KeyRound className="h-4.5 w-4.5" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[var(--paper)]">
                  {sigValid
                    ? "Ed25519 SIGNATURE VERIFIED"
                    : qrDetected
                    ? "Ed25519 SIGNATURE INVALID"
                    : "NO QR TOKEN DETECTED"}
                </span>
                <Badge
                  variant={
                    issuerTrusted
                      ? "verified"
                      : qrDetected
                      ? "untrusted"
                      : "unreadable"
                  }
                >
                  {issuerTrusted
                    ? "TRUSTED ISSUER"
                    : qrDetected
                    ? "UNTRUSTED ISSUER"
                    : "NO KEY"}
                </Badge>
              </div>
              <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--paper-muted)]">
                {crypto?.issuer_id
                  ? `issuer_id: ${crypto.issuer_id}`
                  : "Cryptographic payload unavailable"}
              </p>
            </div>
          </div>

          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[var(--paper-muted)] transition-transform duration-200",
              open && "rotate-180"
            )}
          />
        </button>
      </Collapsible.Trigger>

      {/* Collapsible Body */}
      <AnimatePresence initial={false}>
        {open && (
          <Collapsible.Content forceMount asChild>
            <motion.div
              initial={reduced ? undefined : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reduced ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: SATYA_EASE }}
              className="overflow-hidden border-t border-[var(--line)]"
            >
              <div className="p-4 sm:p-5 space-y-5">
                {/* Trust Chain Mini Diagram */}
                <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/85 p-3.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--paper-muted)] mb-3">
                    Cryptographic Trust Chain
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-2 font-mono text-[11px]">
                    <div
                      className={cn(
                        "rounded-sm border px-2.5 py-2 text-center",
                        issuerTrusted
                          ? "border-[var(--seal)]/35 bg-[var(--seal)]/10 text-[var(--seal)]"
                          : "border-[var(--untrusted)]/40 bg-[var(--untrusted)]/10 text-[var(--untrusted)]"
                      )}
                    >
                      1. Issuer Key
                    </div>

                    <div className="flex items-center justify-center">
                      {allTrustLinksOk ? (
                        <div className="flex w-full items-center justify-center gap-1 text-[var(--seal)]">
                          <span className="hidden sm:block h-px flex-1 bg-[var(--seal)]/50" />
                          <Link2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:block h-px flex-1 bg-[var(--seal)]/50" />
                        </div>
                      ) : (
                        <div className="flex w-full items-center justify-center gap-1 text-[var(--tamper)]">
                          <span className="hidden sm:block h-px flex-1 border-t border-dashed border-[var(--tamper)]/50" />
                          <Link2Off className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:block h-px flex-1 border-t border-dashed border-[var(--tamper)]/50" />
                        </div>
                      )}
                    </div>

                    <div
                      className={cn(
                        "rounded-sm border px-2.5 py-2 text-center",
                        sigValid
                          ? "border-[var(--seal)]/35 bg-[var(--seal)]/10 text-[var(--seal)]"
                          : "border-[var(--tamper)]/40 bg-[var(--tamper)]/10 text-[var(--tamper)]"
                      )}
                    >
                      2. Signed QR
                    </div>

                    <div className="flex items-center justify-center">
                      {paperLinkIntact ? (
                        <div className="flex w-full items-center justify-center gap-1 text-[var(--seal)]">
                          <span className="hidden sm:block h-px flex-1 bg-[var(--seal)]/50" />
                          <Link2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:block h-px flex-1 bg-[var(--seal)]/50" />
                        </div>
                      ) : (
                        <div className="flex w-full items-center justify-center gap-1 text-[var(--tamper)]">
                          <span className="hidden sm:block h-px flex-1 border-t border-dashed border-[var(--tamper)]/50" />
                          <Link2Off className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:block h-px flex-1 border-t border-dashed border-[var(--tamper)]/50" />
                        </div>
                      )}
                    </div>

                    <div
                      className={cn(
                        "rounded-sm border px-2.5 py-2 text-center",
                        paperLinkIntact
                          ? "border-[var(--seal)]/35 bg-[var(--seal)]/10 text-[var(--seal)]"
                          : result.verdict === "ALTERED"
                          ? "border-[var(--tamper)]/45 bg-[var(--tamper)]/12 text-[var(--tamper)]"
                          : "border-[var(--unreadable)]/35 bg-[var(--ink-900)] text-[var(--paper-muted)]"
                      )}
                    >
                      3. This Paper
                    </div>
                  </div>
                </div>

                {/* Raw Token Display */}
                {rawTokenDisplay && (
                  <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--paper-muted)]">
                        QR Canonical Token ({crypto?.token_version ?? "SS1"})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setTokenExpanded((v) => !v)}
                          className="h-6 px-2 font-mono text-[10px]"
                        >
                          {tokenExpanded ? "Collapse" : "Expand"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCopyToken}
                          className="h-6 px-2 font-mono text-[10px]"
                        >
                          {copiedToken ? (
                            <>
                              <Check className="h-3 w-3 text-[var(--seal)]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                    <code className="block break-all font-mono text-[11px] leading-relaxed text-[var(--accent)]">
                      {tokenExpanded
                        ? rawTokenDisplay
                        : truncateMiddle(rawTokenDisplay, 22, 18)}
                    </code>
                  </div>
                )}

                {/* Key Metadata Grid */}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-xs">
                  <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/70 p-2.5">
                    <dt className="text-[10px] uppercase text-[var(--paper-muted)]">
                      Token Version
                    </dt>
                    <dd className="mt-1 text-[var(--paper)]">
                      {crypto?.token_version ?? "—"}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/70 p-2.5">
                    <dt className="text-[10px] uppercase text-[var(--paper-muted)]">
                      Signature
                    </dt>
                    <dd
                      className={cn(
                        "mt-1",
                        sigValid
                          ? "text-[var(--seal)]"
                          : "text-[var(--tamper)]"
                      )}
                    >
                      {crypto?.signature_valid == null
                        ? "—"
                        : sigValid
                        ? "VALID"
                        : "INVALID"}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/70 p-2.5">
                    <dt className="text-[10px] uppercase text-[var(--paper-muted)]">
                      Blur Score
                    </dt>
                    <dd className="mt-1 tabular-nums text-[var(--paper)]">
                      {typeof geometry?.blur_score === "number"
                        ? geometry.blur_score.toFixed(1)
                        : "—"}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/70 p-2.5">
                    <dt className="text-[10px] uppercase text-[var(--paper-muted)]">
                      Latency
                    </dt>
                    <dd className="mt-1 tabular-nums text-[var(--paper)]">
                      {typeof result.timing_ms === "number"
                        ? `${result.timing_ms} ms`
                        : "—"}
                    </dd>
                  </div>
                </dl>

                {/* ArUco Marker Glyphs */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/70 px-3 py-2.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--paper-muted)]">
                    ArUco Fiducial Lock
                  </span>
                  <div className="flex items-center gap-2">
                    {[0, 1, 2, 3].map((id) => {
                      const detected = detectedIds.includes(id);
                      return (
                        <div key={id} className="flex items-center gap-1">
                          <ArucoMarkerIcon id={id} detected={detected} />
                          <span className="font-mono text-[10px] text-[var(--paper-muted)]">
                            #{id}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Signed Payload Key-Value Table */}
                {payloadEntries.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--paper-muted)]">
                      Signed Manifest Claims
                    </div>
                    <div className="overflow-hidden rounded-sm border border-[var(--line)]">
                      <table className="w-full text-left font-mono text-xs">
                        <tbody className="divide-y divide-[var(--line)]">
                          {payloadEntries.map((entry) => {
                            const isFlagged = tamperedKeys.has(entry.key);
                            return (
                              <tr
                                key={entry.key}
                                className={cn(
                                  isFlagged
                                    ? "bg-[var(--tamper)]/[0.08]"
                                    : "bg-[var(--ink-950)]/55"
                                )}
                              >
                                <td className="px-3 py-2 text-[var(--paper-muted)] w-2/5">
                                  <span className="text-[10px] uppercase tracking-wider">
                                    {entry.label}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-[var(--paper)] font-medium">
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{entry.value}</span>
                                    {isFlagged && (
                                      <span className="inline-flex items-center gap-1 text-[10px] text-[var(--tamper)]">
                                        <AlertTriangle className="h-3 w-3" />
                                        TAMPERED ON PAPER
                                      </span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </Collapsible.Content>
        )}
      </AnimatePresence>
    </Collapsible.Root>
  );
}
