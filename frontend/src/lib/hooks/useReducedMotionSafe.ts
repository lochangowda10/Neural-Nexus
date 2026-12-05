"use client";

import { useReducedMotion } from "motion/react";

/**
 * Hydration-safe wrapper around motion's `useReducedMotion`.
 * Returns `false` until mounted on client if null, then respects OS preference.
 */
export function useReducedMotionSafe(): boolean {
  const prefersReduced = useReducedMotion();
  return Boolean(prefersReduced);
}
