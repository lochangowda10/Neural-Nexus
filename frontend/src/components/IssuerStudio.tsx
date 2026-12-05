"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Download,
  FilePlus2,
  KeyRound,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CornerTicks } from "@/components/motion/primitives";
import type { SelectedSubmission } from "@/components/CaptureZone";
import { cn } from "@/lib/utils";

interface RevokedEntry {
  cert_id: string;
  reason: string;
  revoked_at: string;
}

interface IssuedAsset {
  cert_id: string;
  issuer_id: string;
  issuer_mode: "trusted" | "rogue";
  tampered: boolean;
  raw_token: string;
  filename: string;
  image_b64: string;
}

interface IssuerStudioProps {
  onVerifyGenerated: (submission: SelectedSubmission) => void;
}

export function IssuerStudio({ onVerifyGenerated }: IssuerStudioProps) {
  const [certId, setCertId] = useState("BMS26-041");
  const [name, setName] = useState("LOCHAN GOWDA T M");
  const [usn, setUsn] = useState("1BM25AD029");
  const [program, setProgram] = useState("B.E. AI & DS");
  const [cgpa, setCgpa] = useState("8.14");
  const [issueDate, setIssueDate] = useState("2026-12-05");

  const [issuerMode, setIssuerMode] = useState<"trusted" | "rogue">("trusted");
  const [tamperField, setTamperField] = useState<"none" | "g" | "n" | "u">(
    "none"
  );
  const [tamperValue, setTamperValue] = useState("9.14");

  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedAsset | null>(null);

  const [revokedList, setRevokedList] = useState<RevokedEntry[]>([]);
  const [revoking, setRevoking] = useState(false);

  const fetchRevocations = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/revocations", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { revoked?: RevokedEntry[] };
        setRevokedList(data.revoked ?? []);
      }
    } catch {
      // Ignore offline error
    }
  }, []);

  useEffect(() => {
    void fetchRevocations();
  }, [fetchRevocations]);

  const isCurrentRevoked = revokedList.some(
    (item) => item.cert_id === certId.trim().toUpperCase()
  );

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuing(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: certId,
          n: name,
          u: usn,
          p: program,
          g: cgpa,
          d: issueDate,
          issuer_mode: issuerMode,
          tamper_field: tamperField,
          tamper_value: tamperField === "none" ? null : tamperValue,
        }),
      });
      if (!res.ok) {
        throw new Error(`Issuance failed (${res.status})`);
      }
      const data = (await res.json()) as IssuedAsset;
      setIssued(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate certificate."
      );
    } finally {
      setIssuing(false);
    }
  };

  const handleDownloadPng = () => {
    if (!issued) return;
    const a = document.createElement("a");
    a.href = issued.image_b64;
    a.download = issued.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleVerifyLive = async () => {
    if (!issued) return;
    const res = await fetch(issued.image_b64);
    const blob = await res.blob();
    const file = new File([blob], issued.filename, { type: "image/png" });
    onVerifyGenerated({
      file,
      previewUrl: issued.image_b64,
      isPdf: false,
    });
  };

  const handleToggleRevoke = async (targetId: string, currentlyRevoked: boolean) => {
    setRevoking(true);
    try {
      const endpoint = currentlyRevoked ? "/api/v1/restore" : "/api/v1/revoke";
      await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          currentlyRevoked
            ? { cert_id: targetId }
            : {
                cert_id: targetId,
                reason: "Revoked via Institution Registry Console",
              }
        ),
      });
      await fetchRevocations();
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="relative rounded-md border border-[var(--line-strong)] bg-[var(--ink-900)]/90 p-5 sm:p-7 space-y-6">
      <CornerTicks tone="accent" />

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--accent)]">
            Institution Issuance &amp; Live Attack Simulator
          </span>
          <h3 className="mt-1 font-serif text-2xl text-[var(--paper)]">
            Sign a real Ed25519 certificate or simulate physical tampering
          </h3>
        </div>
        <Badge variant="neutral">REAL PIPELINE · NO MOCKS</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form: Payload + Attack Controls */}
        <form onSubmit={handleIssue} className="lg:col-span-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                Certificate ID
              </span>
              <input
                value={certId}
                onChange={(e) => setCertId(e.target.value)}
                required
                className="w-full rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] px-3 py-2 font-mono text-xs text-[var(--paper)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                Student Name
              </span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] px-3 py-2 font-mono text-xs text-[var(--paper)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                USN
              </span>
              <input
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                required
                className="w-full rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] px-3 py-2 font-mono text-xs text-[var(--paper)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                Program
              </span>
              <input
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                required
                className="w-full rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] px-3 py-2 font-mono text-xs text-[var(--paper)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                Signed CGPA (in QR)
              </span>
              <input
                value={cgpa}
                onChange={(e) => setCgpa(e.target.value)}
                required
                className="w-full rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] px-3 py-2 font-mono text-xs text-[var(--paper)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
                Issue Date
              </span>
              <input
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                required
                className="w-full rounded-sm border border-[var(--line-strong)] bg-[var(--ink-950)] px-3 py-2 font-mono text-xs text-[var(--paper)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>
          </div>

          {/* Signing Authority */}
          <div className="space-y-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
              Signing Authority Key
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIssuerMode("trusted")}
                className={cn(
                  "flex items-center gap-2.5 rounded-sm border p-3 text-left transition-colors cursor-pointer",
                  issuerMode === "trusted"
                    ? "border-[var(--seal)] bg-[var(--seal)]/10 text-[var(--paper)]"
                    : "border-[var(--line)] bg-[var(--ink-950)]/60 text-[var(--paper-muted)]"
                )}
              >
                <ShieldCheck className="h-4 w-4 text-[var(--seal)] shrink-0" />
                <div>
                  <div className="font-mono text-[11px] font-semibold">
                    Trusted BMSCE Key
                  </div>
                  <div className="font-mono text-[10px] opacity-75">
                    bmsce_reg_2026
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIssuerMode("rogue")}
                className={cn(
                  "flex items-center gap-2.5 rounded-sm border p-3 text-left transition-colors cursor-pointer",
                  issuerMode === "rogue"
                    ? "border-[var(--untrusted)] bg-[var(--untrusted)]/12 text-[var(--paper)]"
                    : "border-[var(--line)] bg-[var(--ink-950)]/60 text-[var(--paper-muted)]"
                )}
              >
                <KeyRound className="h-4 w-4 text-[var(--untrusted)] shrink-0" />
                <div>
                  <div className="font-mono text-[11px] font-semibold">
                    Rogue Attacker Key
                  </div>
                  <div className="font-mono text-[10px] opacity-75">
                    rogue_attacker_01
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Physical Attack Simulator */}
          <div className="space-y-2 rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                Post-Issuance Attack Simulation (Paper ≠ QR)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "none", label: "Clean Genuine Sheet" },
                { id: "g", label: "Alter Printed CGPA", defaultVal: "9.14" },
                {
                  id: "n",
                  label: "Swap Printed Name",
                  defaultVal: "ROHAN SHARMA K",
                },
                {
                  id: "u",
                  label: "Swap Printed USN",
                  defaultVal: "1BM25CS104",
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTamperField(opt.id as "none" | "g" | "n" | "u");
                    if (opt.defaultVal) setTamperValue(opt.defaultVal);
                  }}
                  className={cn(
                    "rounded-sm border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] cursor-pointer transition-colors",
                    tamperField === opt.id
                      ? opt.id === "none"
                        ? "border-[var(--seal)] bg-[var(--seal)]/15 text-[var(--seal)]"
                        : "border-[var(--tamper)] bg-[var(--tamper)]/15 text-[var(--tamper)]"
                      : "border-[var(--line)] text-[var(--paper-muted)] hover:border-[var(--line-strong)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {tamperField !== "none" && (
              <label className="block pt-2 space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--tamper)]">
                  Forged Printed Value (QR still signs original &ldquo;
                  {tamperField === "g" ? cgpa : tamperField === "n" ? name : usn}
                  &rdquo;)
                </span>
                <input
                  value={tamperValue}
                  onChange={(e) => setTamperValue(e.target.value)}
                  className="w-full rounded-sm border border-[var(--tamper)]/50 bg-[var(--ink-900)] px-3 py-2 font-mono text-xs text-[var(--paper)] focus:outline-none focus:border-[var(--tamper)]"
                />
              </label>
            )}
          </div>

          {error && (
            <p className="font-mono text-xs text-[var(--tamper)]">{error}</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" disabled={issuing}>
              {issuing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FilePlus2 className="h-4 w-4" />
              )}
              <span>
                {issuing ? "Signing A4 Sheet..." : "Generate Signed Certificate"}
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={revoking}
              onClick={() => handleToggleRevoke(certId, isCurrentRevoked)}
            >
              {isCurrentRevoked ? (
                <>
                  <RotateCcw className="h-4 w-4 text-[var(--seal)]" />
                  <span>Restore {certId.toUpperCase()}</span>
                </>
              ) : (
                <>
                  <Ban className="h-4 w-4 text-[var(--tamper)]" />
                  <span>Revoke {certId.toUpperCase()}</span>
                </>
              )}
            </Button>
          </div>

          {/* Active Revocation Registry List */}
          {revokedList.length > 0 && (
            <div className="rounded-sm border border-[var(--tamper)]/35 bg-[var(--tamper)]/5 p-3 space-y-2">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--tamper)]">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Revocation Registry ({revokedList.length} active)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {revokedList.map((entry) => (
                  <button
                    key={entry.cert_id}
                    type="button"
                    onClick={() => handleToggleRevoke(entry.cert_id, true)}
                    title="Click to restore certificate"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[var(--tamper)]/45 bg-[var(--ink-950)] px-2.5 py-1 font-mono text-[10px] text-[var(--paper)] hover:border-[var(--seal)] cursor-pointer"
                  >
                    <span>{entry.cert_id}</span>
                    <span className="text-[var(--seal)]">· Restore</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Right Preview + Verify Now */}
        <div className="lg:col-span-5 rounded-sm border border-[var(--line)] bg-[var(--ink-950)]/80 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-muted)]">
              Generated Sheet Preview
            </span>
            {issued && (
              <Badge variant={issued.tampered ? "altered" : issued.issuer_mode === "rogue" ? "untrusted" : "verified"}>
                {issued.tampered
                  ? "TAMPERED SIMULATION"
                  : issued.issuer_mode === "rogue"
                  ? "ROGUE KEY"
                  : "SIGNED GENUINE"}
              </Badge>
            )}
          </div>

          {issued ? (
            <>
              <div className="overflow-hidden rounded-sm border border-[var(--line-strong)] bg-white">
                <img
                  src={issued.image_b64}
                  alt={`Generated certificate ${issued.filename}`}
                  className="w-full h-auto max-h-[380px] object-contain mx-auto"
                />
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Button
                  type="button"
                  variant="primary"
                  className="flex-1"
                  onClick={handleVerifyLive}
                >
                  <ScanSearch className="h-4 w-4" />
                  <span>Verify This Sheet Live</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownloadPng}
                >
                  <Download className="h-4 w-4" />
                  <span>PNG</span>
                </Button>
              </div>

              <p className="font-mono text-[10px] text-[var(--paper-muted)] break-all">
                Token: {issued.raw_token.slice(0, 72)}…
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-16 px-4 space-y-2 border border-dashed border-[var(--line)] rounded-sm">
              <CheckCircle2 className="h-7 w-7 text-[var(--accent)] opacity-75" />
              <p className="font-mono text-xs text-[var(--paper)]">
                No sheet generated yet
              </p>
              <p className="font-mono text-[10px] text-[var(--paper-muted)]">
                Fill student details and click Generate Signed Certificate to
                create a printable A4 ArUco + Ed25519 sheet or simulate an attack.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
