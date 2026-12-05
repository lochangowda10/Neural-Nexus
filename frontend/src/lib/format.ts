import type { SignedPayload, Verdict } from "@/types/api";

export const PAYLOAD_LABELS: Record<string, string> = {
  id: "Certificate ID",
  n: "Candidate Name",
  u: "USN / Roll No.",
  p: "Programme",
  g: "CGPA",
  d: "Issue Date",
};

export function formatPayloadKey(key: string): string {
  return PAYLOAD_LABELS[key] ?? key.toUpperCase();
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function truncateMiddle(
  value: string,
  startChars = 14,
  endChars = 12
): string {
  if (value.length <= startChars + endChars + 3) return value;
  return `${value.slice(0, startChars)}...${value.slice(-endChars)}`;
}

export function getVerdictMeta(verdict: Verdict) {
  switch (verdict) {
    case "VERIFIED":
      return {
        label: "VERIFIED",
        headline: "Cryptographically & Physically Authentic",
        colorVar: "var(--seal)",
        textClass: "text-[var(--seal)]",
        borderClass: "border-[var(--seal)]/35",
        bgClass: "bg-[var(--seal)]/10",
        glowStyle: "0 0 60px rgba(61, 220, 151, 0.22)",
      };
    case "ALTERED":
      return {
        label: "ALTERED",
        headline: "Physical Tampering Detected After Issuance",
        colorVar: "var(--tamper)",
        textClass: "text-[var(--tamper)]",
        borderClass: "border-[var(--tamper)]/40",
        bgClass: "bg-[var(--tamper)]/10",
        glowStyle: "0 0 64px rgba(255, 77, 79, 0.26)",
      };
    case "UNTRUSTED":
      return {
        label: "UNTRUSTED",
        headline: "Unrecognized Issuer or Invalid Signature",
        colorVar: "var(--untrusted)",
        textClass: "text-[var(--untrusted)]",
        borderClass: "border-[var(--untrusted)]/40",
        bgClass: "bg-[var(--untrusted)]/10",
        glowStyle: "0 0 60px rgba(255, 178, 36, 0.22)",
      };
    case "UNREADABLE":
      return {
        label: "UNREADABLE",
        headline: "Capture Quality or Fiducials Insufficient",
        colorVar: "var(--unreadable)",
        textClass: "text-[var(--unreadable)]",
        borderClass: "border-[var(--unreadable)]/35",
        bgClass: "bg-[var(--unreadable)]/10",
        glowStyle: "0 0 48px rgba(139, 151, 166, 0.16)",
      };
  }
}

export function extractPayloadEntries(
  payload: SignedPayload | null | undefined
): Array<{ key: string; label: string; value: string }> {
  if (!payload) return [];
  const preferredOrder = ["id", "n", "u", "p", "g", "d"];
  const keys = Object.keys(payload).sort((a, b) => {
    const ia = preferredOrder.indexOf(a);
    const ib = preferredOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  return keys
    .filter((k) => payload[k] !== undefined && payload[k] !== null)
    .map((k) => ({
      key: k,
      label: formatPayloadKey(k),
      value: String(payload[k]),
    }));
}

export interface DiffSegment {
  char: string;
  changed: boolean;
}

/**
 * Character-level comparison for expected vs observed values in the inspector.
 */
export function diffCharacters(
  expected: string,
  observed: string
): { expectedChars: DiffSegment[]; observedChars: DiffSegment[] } {
  const maxLen = Math.max(expected.length, observed.length);
  const expectedChars: DiffSegment[] = [];
  const observedChars: DiffSegment[] = [];

  for (let i = 0; i < maxLen; i++) {
    const ec = expected[i];
    const oc = observed[i];
    const differs = ec !== oc;
    if (ec !== undefined) {
      expectedChars.push({ char: ec, changed: differs });
    }
    if (oc !== undefined) {
      observedChars.push({ char: oc, changed: differs });
    }
  }
  return { expectedChars, observedChars };
}
