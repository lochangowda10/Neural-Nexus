"use client";

import React from "react";
import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { SPRING_SEAL } from "@/components/motion/constants";
import type { Verdict } from "@/types/api";
import { cn } from "@/lib/utils";

/**
 * Minimal geometric optical reticle mark (4 ArUco-inspired corner brackets).
 */
export function SatyaReticleMark({
  className,
  size = 28,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 11V5C4 4.44772 4.44772 4 5 4H11"
        stroke="var(--paper)"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M21 4H27C27.5523 4 28 4.44772 28 5V11"
        stroke="var(--paper)"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M4 21V27C4 27.5523 4.44772 28 5 28H11"
        stroke="var(--paper)"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M28 21V27C28 27.5523 27.5523 28 27 28H21"
        stroke="var(--paper)"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <rect
        x="11"
        y="11"
        width="10"
        height="10"
        stroke="var(--accent)"
        strokeWidth="1.75"
      />
      <circle cx="16" cy="16" r="2" fill="var(--seal)" />
    </svg>
  );
}

/**
 * ArUco fiducial corner glyph representing markers [0..3].
 */
export function ArucoMarkerIcon({
  id,
  detected = true,
  className,
}: {
  id: number;
  detected?: boolean;
  className?: string;
}) {
  const patterns: Record<number, number[]> = {
    0: [1, 0, 1, 1, 0, 1, 0, 1, 1],
    1: [1, 1, 0, 0, 1, 1, 1, 0, 0],
    2: [0, 1, 1, 1, 0, 0, 1, 1, 0],
    3: [1, 0, 0, 1, 1, 0, 0, 1, 1],
  };
  const cells = patterns[id % 4] ?? patterns[0];

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      className={cn(
        detected ? "opacity-100" : "opacity-35",
        className
      )}
      aria-label={`ArUco marker ${id} ${detected ? "detected" : "missing"}`}
    >
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="2"
        fill="#0B0E12"
        stroke={detected ? "var(--seal)" : "var(--tamper)"}
        strokeWidth="1.5"
      />
      {cells.map((on, idx) => {
        if (!on) return null;
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        return (
          <rect
            key={idx}
            x={5 + c * 4.7}
            y={5 + r * 4.7}
            width="4.2"
            height="4.2"
            fill={detected ? "#FCFBF8" : "var(--tamper)"}
          />
        );
      })}
    </svg>
  );
}

/**
 * Animated verdict emblem:
 * - VERIFIED: wax seal stamping down with check
 * - ALTERED: cracked seal with warning fracture
 * - UNTRUSTED: shield with question mark
 * - UNREADABLE: broken corner frame
 */
export function VerdictEmblem({
  verdict,
  size = 56,
}: {
  verdict: Verdict;
  size?: number;
}) {
  const reduced = useReducedMotionSafe();

  const wrapperAnim = reduced
    ? {}
    : {
        initial: { scale: 1.28, opacity: 0 },
        animate: { scale: 1, opacity: 1 },
        transition: SPRING_SEAL,
      };

  return (
    <motion.div {...wrapperAnim} className="shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        {verdict === "VERIFIED" && (
          <>
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="rgba(61, 220, 151, 0.12)"
              stroke="var(--seal)"
              strokeWidth="1.75"
            />
            <circle
              cx="32"
              cy="32"
              r="22"
              stroke="var(--seal)"
              strokeWidth="1"
              strokeDasharray="3 3"
              strokeOpacity="0.6"
            />
            <motion.path
              d="M22 32.5L28.8 39.5L43 25"
              stroke="var(--seal)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? undefined : { pathLength: 0 }}
              animate={reduced ? undefined : { pathLength: 1 }}
              transition={{ duration: 0.45, delay: 0.15 }}
            />
          </>
        )}

        {verdict === "ALTERED" && (
          <>
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="rgba(255, 77, 79, 0.13)"
              stroke="var(--tamper)"
              strokeWidth="1.75"
            />
            {/* Cracked seal fracture */}
            <motion.path
              d="M35 8L28 24L37 33L25 46L30 56"
              stroke="var(--tamper)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? undefined : { pathLength: 0 }}
              animate={reduced ? undefined : { pathLength: 1 }}
              transition={{ duration: 0.4, delay: 0.1 }}
            />
            <circle cx="32" cy="32" r="19" stroke="var(--tamper)" strokeWidth="1" strokeOpacity="0.45" strokeDasharray="4 4" />
          </>
        )}

        {verdict === "UNTRUSTED" && (
          <>
            <path
              d="M32 7L53 16V33C53 45.5 43.8 54.6 32 58C20.2 54.6 11 45.5 11 33V16L32 7Z"
              fill="rgba(255, 178, 36, 0.12)"
              stroke="var(--untrusted)"
              strokeWidth="1.75"
            />
            <path
              d="M27.5 25.5C27.5 22.8 29.6 21 32 21C34.5 21 36.5 22.8 36.5 25.2C36.5 27.6 34.4 28.8 32.8 29.9C32.2 30.3 32 30.9 32 32V34.5"
              stroke="var(--untrusted)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="32" cy="41.5" r="1.8" fill="var(--untrusted)" />
          </>
        )}

        {verdict === "UNREADABLE" && (
          <>
            <rect
              x="10"
              y="10"
              width="44"
              height="44"
              rx="4"
              fill="rgba(139, 151, 166, 0.1)"
              stroke="var(--unreadable)"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <path
              d="M21 21L43 43M43 21L21 43"
              stroke="var(--unreadable)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />
          </>
        )}
      </svg>
    </motion.div>
  );
}
