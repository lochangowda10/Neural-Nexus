"use client";
import { useState } from "react";
import { Fingerprint, Layers3, ScanLine, ShieldCheck } from "lucide-react";

const layers = [
  {
    id: "L4",
    title: "Deterministic Verdict",
    meta: "Stateless · Zero DB",
    accent: "cyan",
    Icon: ShieldCheck,
  },
  {
    id: "L3",
    title: "Dual-Layer Forensics",
    meta: "RapidOCR + Ink-Mask Diff",
    accent: "violet",
    Icon: Fingerprint,
  },
  {
    id: "L2",
    title: "Cryptographic Trust",
    meta: "Ed25519 · SS1 Registry",
    accent: "cyan",
    Icon: Layers3,
  },
  {
    id: "L1",
    title: "Geometry & Homography",
    meta: "ArUco 4×4 · 1240×1754",
    accent: "violet",
    Icon: ScanLine,
  },
] as const;

export default function LayersStack() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 14, y: -ny * 12 });
  }

  function resetTilt() {
    setTilt({ x: 0, y: 0 });
  }

  return (
    <div
      className="strata-stage"
      aria-hidden="true"
      onPointerMove={handleMove}
      onPointerLeave={resetTilt}
      style={
        {
          "--tilt-x": `${tilt.x}deg`,
          "--tilt-y": `${tilt.y}deg`,
        } as React.CSSProperties
      }
    >
      <div className="strata-glow" />
      <div className="strata-beam" />
      <div className="strata-stack">
        {layers.map(({ id, title, meta, accent, Icon }, idx) => (
          <div
            key={id}
            className={`strata-slab slab-${idx + 1} accent-${accent}`}
          >
            <div className="slab-grid" />
            <div className="slab-sheen" />
            <div className="slab-head">
              <span className="slab-id">{id}</span>
              <span className="slab-meta">{meta}</span>
            </div>
            <div className="slab-body">
              <Icon size={18} strokeWidth={1.8} />
              <strong>{title}</strong>
            </div>
          </div>
        ))}
      </div>

      <div className="strata-callout callout-top">
        <span className="callout-kicker">CRYPTOGRAPHIC SEAL</span>
        <div className="callout-row">
          <ShieldCheck size={16} />
          <span>Ed25519 Verified</span>
        </div>
      </div>

      <div className="strata-callout callout-bottom">
        <span className="callout-kicker">INK FORENSICS</span>
        <div className="callout-row">
          <Fingerprint size={16} />
          <span>Sub-millimeter diff</span>
        </div>
      </div>
    </div>
  );
}
