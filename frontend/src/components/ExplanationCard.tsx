"use client";

import React, { useState } from "react";
import { Check, Copy, Printer, Sparkles, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CornerTicks } from "@/components/motion/primitives";
import type { VerifyResponse } from "@/types/api";

interface ExplanationCardProps {
  result: VerifyResponse;
}

export function ExplanationCard({ result }: ExplanationCardProps) {
  const [copied, setCopied] = useState(false);

  const explanation = result.explanation;
  const isLlm = explanation?.source === "llm";

  const handleCopyReport = async () => {
    const lines = [
      `SATYASEAL FORENSIC VERIFICATION REPORT`,
      `======================================`,
      `Verdict: ${result.verdict} (${result.verdict_code})`,
      result.timing_ms != null ? `Latency: ${result.timing_ms} ms` : null,
      result.crypto?.issuer_name
        ? `Issuer: ${result.crypto.issuer_name} (${result.crypto.issuer_id ?? ""})`
        : null,
      result.confidence_notes ? `Notes: ${result.confidence_notes}` : null,
      ``,
      `Summary:`,
      explanation?.summary ?? "No summary available.",
      ``,
      `Recommended Action:`,
      explanation?.recommended_action ?? "No action specified.",
    ]
      .filter((x): x is string => x !== null)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section
      aria-label="Forensic Assessment & Recommended Action"
      className="relative rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/90 p-5 space-y-4"
    >
      <CornerTicks />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <span className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--paper)]">
          FORENSIC ASSESSMENT
        </span>
        <Badge variant={isLlm ? "accent" : "neutral"}>
          {isLlm ? (
            <>
              <Sparkles className="h-3 w-3" />
              <span>AI-assisted explanation</span>
            </>
          ) : (
            <>
              <Terminal className="h-3 w-3" />
              <span>Deterministic report</span>
            </>
          )}
        </Badge>
      </div>

      <div className="space-y-4 max-w-[65ch]">
        <p className="text-sm leading-relaxed text-[var(--paper)]">
          {explanation?.summary ??
            result.confidence_notes ??
            "Verification pipeline completed."}
        </p>

        {explanation?.recommended_action && (
          <div className="rounded-sm border border-[var(--accent)]/30 bg-[var(--accent)]/[0.07] p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
              Recommended Action
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-[var(--paper)]">
              {explanation.recommended_action}
            </p>
          </div>
        )}
      </div>

      <div className="no-print flex flex-wrap items-center gap-2.5 pt-1">
        <Button variant="outline" size="sm" onClick={handleCopyReport}>
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--seal)]" />
              <span>Copied report</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy report</span>
            </>
          )}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Print / Save PDF</span>
        </Button>
      </div>
    </section>
  );
}
