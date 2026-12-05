"use client";
import { useEffect, useRef } from "react";

const TAU = Math.PI * 2;
function engrave(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = canvas.height = 840;
  ctx.translate(420, 420);
  ctx.scale(2, 2);
  function edge(r: number, teeth: number, depth: number) {
    ctx!.beginPath();
    for (let i = 0; i <= 960; i++) {
      const angle = (i * TAU) / 960,
        radius = r + Math.pow((1 + Math.cos(angle * teeth)) / 2, 2) * depth;
      const x = radius * Math.cos(angle),
        y = radius * Math.sin(angle);
      if (i === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    ctx!.closePath();
  }
  const metal = ctx.createLinearGradient(-170, -150, 155, 179);
  [
    [0, "#14483e"],
    [0.16, "#d1ffed"],
    [0.23, "#558e7e"],
    [0.4, "#163e38"],
    [0.55, "#b7ffde"],
    [0.7, "#467c70"],
    [0.85, "#d4fff0"],
    [1, "#285749"],
  ].forEach(([x, c]) => metal.addColorStop(Number(x), String(c)));
  for (let z = 12; z >= 0; z -= 2) {
    ctx.save();
    ctx.translate(0, z);
    edge(164, 48, 10);
    ctx.fillStyle = z === 0 ? metal : z % 4 === 0 ? "#487a68" : "#163b32";
    ctx.fill();
    ctx.restore();
  }
  const disc = ctx.createRadialGradient(-55, -73, 12, 12, 18, 195);
  disc.addColorStop(0, "#4b8975");
  disc.addColorStop(0.5, "#225247");
  disc.addColorStop(1, "#0e302a");
  ctx.beginPath();
  ctx.arc(0, 0, 156, 0, TAU);
  ctx.fillStyle = disc;
  ctx.fill();
  function ring(r: number, stroke: string | CanvasGradient, width = 1) {
    ctx!.beginPath();
    ctx!.arc(0, 0, r, 0, TAU);
    ctx!.strokeStyle = stroke;
    ctx!.lineWidth = width;
    ctx!.stroke();
  }
  for (const r of [159, 156, 152, 141, 117, 114, 110, 75, 72])
    ring(r, metal, r === 156 ? 3 : 1.4);
  for (let i = 0; i < 240; i++) {
    const a = (i * TAU) / 240;
    ctx.beginPath();
    ctx.moveTo(143 * Math.cos(a), 143 * Math.sin(a));
    ctx.lineTo(151 * Math.cos(a + 0.008), 151 * Math.sin(a + 0.008));
    ctx.lineWidth = i % 5 === 0 ? 1.5 : 0.65;
    ctx.strokeStyle = metal;
    ctx.stroke();
  }
  for (let j = 0; j < 46; j++) {
    ctx.beginPath();
    for (let i = 0; i <= 840; i++) {
      const a = (i * TAU) / 840,
        r =
          93 +
          15 * Math.sin(16 * a + j * 0.135) +
          2 * Math.sin(32 * a - j * 0.08);
      const x = r * Math.cos(a),
        y = r * Math.sin(a);
      if (!i) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = j % 4 === 0 ? "#bcf4d9" : "#77b69c";
    ctx.lineWidth = 0.4;
    ctx.stroke();
  }
  const band = "SATYASEAL   •   DOCUMENT AUTHENTICITY   •   ED25519   •   ";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#c3edd9";
  [...band].forEach((c, i) => {
    const a = (i * TAU) / band.length - 0.5 * Math.PI;
    ctx.save();
    ctx.translate(128 * Math.cos(a), 128 * Math.sin(a));
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(c, 0, 2);
    ctx.restore();
  });
  for (let i = -64; i <= 64; i += 3) {
    const x = Math.sqrt(66 * 66 - i * i);
    ctx.beginPath();
    ctx.moveTo(-x, i);
    ctx.lineTo(x, i);
    ctx.strokeStyle = "rgba(149,221,185,.17)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  const shield = new Path2D(
    "M0 -49 C14 -37 30 -32 43 -30 L41 5 C39 25 20 41 0 52 C-21 40 -39 24 -41 5 L-43 -30 C-28 -33 -13 -39 0 -49 Z",
  );
  ctx.fillStyle = "#173e34";
  ctx.fill(shield);
  ctx.strokeStyle = metal;
  ctx.lineWidth = 4;
  ctx.stroke(shield);
  ctx.save();
  ctx.scale(0.85, 0.85);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = "#97c9ae";
  ctx.stroke(shield);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(-6, 14);
  ctx.lineTo(22, -18);
  ctx.strokeStyle = "#bfffe0";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.stroke();
}
export default function Seal() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (canvas.current) engrave(canvas.current);
    const node = stage.current;
    if (!node) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    function move(e: PointerEvent) {
      if (!node || media.matches || e.pointerType !== "mouse") return;
      const b = node.getBoundingClientRect();
      node.style.setProperty(
        "--tilt",
        ((e.clientX - b.left) / b.width) * 16 - 8 + "deg",
      );
      node.style.setProperty(
        "--lift",
        ((e.clientY - b.top) / b.height) * 10 - 5 + "deg",
      );
    }
    function reset() {
      node?.style.removeProperty("--tilt");
      node?.style.removeProperty("--lift");
    }
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", reset);
    return () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", reset);
    };
  }, []);
  return (
    <div
      className="seal-stage"
      ref={stage}
      aria-label="Interactive engraved SatyaSeal emblem"
      role="img"
    >
      <div className="draft-grid" />
      <div className="orbit orbit-a" />
      <div className="orbit orbit-b" />
      <span className="reg reg-a">+</span>
      <span className="reg reg-b">+</span>
      <div className="medal-float">
        <canvas ref={canvas} className="medal" />
      </div>
      <span className="plate-label">ED25519 / DIGITAL SEAL</span>
    </div>
  );
}
