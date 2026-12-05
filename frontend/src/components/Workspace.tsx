"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Aperture,
  ArrowDownToLine,
  BadgeCheck,
  Camera,
  CircleAlert,
  FileBadge,
  FileScan,
  FileUp,
  Fingerprint,
  FolderOpen,
  Layers3,
  LoaderCircle,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  X,
} from "lucide-react";
import { accept, validateFile } from "@/lib/upload";
import type { VerifyResponse } from "@/types/api";
import LayersStack from "./LayersStack";
import { Header, Footer } from "./Shell";

const Report = dynamic(() => import("./Report"), {
  loading: () => <p role="status">Opening forensic evidence…</p>,
});

const samples = [
  {
    id: "genuine",
    label: "Genuine certificate",
    hint: "Valid Ed25519 signature & clean ink",
    badge: "VERIFIED",
    Icon: BadgeCheck,
  },
  {
    id: "altered",
    label: "Altered certificate",
    hint: "Modified printed CGPA vs signed QR",
    badge: "ALTERED",
    Icon: FileScan,
  },
] as const;

export default function Workspace({ hasSamples }: { hasSamples: boolean }) {
  const picker = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    resultEl = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false),
    [drag, setDrag] = useState(false),
    [error, setError] = useState("");
  const [report, setReport] = useState<VerifyResponse | null>(null),
    [fileName, setFileName] = useState("");

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (report) resultEl.current?.focus();
  }, [report]);

  function cancel() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setError("Scan cancelled. You can choose another document.");
  }

  async function scan(source: File | string) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    setReport(null);
    setFileName(typeof source === "string" ? source + " sample" : source.name);
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      controller.abort();
    }, 55000);
    try {
      let file: File;
      if (typeof source === "string") {
        const response = await fetch("/api/samples/" + source, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok)
          throw new Error(
            "Sample files are unavailable. Generate the demo sheets or upload your own certificate.",
          );
        file = new File([await response.blob()], source + ".png", {
          type: "image/png",
        });
      } else file = source;
      file = await validateFile(file);
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/v1/verify", {
        method: "POST",
        body,
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) {
        if (
          res.status === 429 ||
          (res.status === 503 && res.headers.has("retry-after"))
        )
          throw new Error(
            "The verifier is busy. Try again in " +
              (res.headers.get("retry-after") || "a few") +
              " seconds.",
          );
        if (res.status === 503)
          throw new Error(
            "The verifier configuration is unavailable. Check the layout and issuer registry.",
          );
        if (res.status === 413)
          throw new Error(
            "The upload exceeds the server limit. Choose a smaller file.",
          );
        if (res.status === 415)
          throw new Error(
            "The verifier could not read this format. Use a JPEG, PNG, HEIC/HEIF or PDF.",
          );
        throw new Error(
          res.status === 504
            ? "The scan timed out. Try a smaller image."
            : "The verifier is unavailable. Check the API connection and try again.",
        );
      }
      const { reportSchema } = await import("@/lib/contract");
      const parsed = reportSchema.safeParse(await res.json());
      if (!parsed.success)
        throw new Error(
          "The verifier returned an incomplete report. Please try again.",
        );
      if (request.current === controller) setReport(parsed.data);
    } catch (e) {
      if (request.current === controller)
        setError(
          expired
            ? "The scan timed out. Try again."
            : e instanceof Error
              ? e.message
              : "The scan could not be completed.",
        );
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function choose(files: FileList | null) {
    if (!files?.length || busy) return;
    if (files.length !== 1) {
      setError("Choose one certificate at a time.");
      return;
    }
    void scan(files[0]);
  }

  return (
    <>
      <a href="#intake" className="skip">
        Skip to upload
      </a>
      <Header />
      <main>
        <section className="hero">
          <div className="hero-inner wrap">
            <div className="hero-copy">
              <span className="kicker">
                <span className="rule" /> STATELESS PAPER FORENSICS
              </span>
              <h1>
                Cryptographic truth.
                <br />
                <em>Physical ink proof.</em>
              </h1>
              <p>
                Verify Ed25519 signatures embedded on paper, rectify phone
                perspective with ArUco fiducials, and isolate millimeter-level
                pen edits with zero database lookups.
              </p>
              <div className="hero-actions">
                <a href="#intake" className="primary">
                  <ScanLine size={17} /> Start verification
                </a>
                <Link href="/guide" className="secondary-pill">
                  How it works
                </Link>
              </div>
              <div className="hero-metrics">
                <div>
                  <strong>Ed25519</strong>
                  <span>Offline signature</span>
                </div>
                <i />
                <div>
                  <strong>ArUco 4×4</strong>
                  <span>Perspective warp</span>
                </div>
                <i />
                <div>
                  <strong>OCR + Ink</strong>
                  <span>Dual-layer diff</span>
                </div>
              </div>
            </div>
            <LayersStack />
          </div>
        </section>

        <div className="wrap workarea" id="intake">
          <div className="workspace-heading">
            <div>
              <span className="kicker">
                <span className="rule" /> VERIFICATION DESK
              </span>
              <h2>Scan workspace</h2>
            </div>
            <span className="privacy">
              <LockKeyhole size={14} /> Stateless scan · No server storage
            </span>
          </div>

          <div className="intake-grid">
            <section className="panel intake">
              <div className="cardtitle">
                <span className="tile">
                  <FileUp size={18} />
                </span>
                <h3>Upload or capture</h3>
              </div>
              <div
                className={
                  "drop " + (drag ? "drag " : "") + (busy ? "processing" : "")
                }
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!busy) setDrag(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node))
                    setDrag(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  choose(e.dataTransfer.files);
                }}
              >
                {busy && <div className="scan-beam" aria-hidden="true" />}
                <div className="upload-symbol">
                  {busy ? (
                    <LoaderCircle className="spin" />
                  ) : (
                    <ArrowDownToLine />
                  )}
                </div>
                <strong>
                  {busy ? "Running forensic gates…" : "Drop certificate here"}
                </strong>
                <span>
                  {busy
                    ? fileName
                    : "JPEG, PNG, HEIC/HEIF or single-page PDF · up to 16 MiB"}
                </span>
                {busy ? (
                  <button className="compact" onClick={cancel}>
                    <X size={15} /> Cancel scan
                  </button>
                ) : (
                  <div className="file-controls">
                    <button
                      className="compact"
                      onClick={() => picker.current?.click()}
                    >
                      <FolderOpen size={15} /> Choose file
                    </button>
                    <button
                      className="camera"
                      aria-label="Take a certificate photo"
                      title="Take a certificate photo"
                      onClick={() => camera.current?.click()}
                    >
                      <Camera size={18} />
                    </button>
                  </div>
                )}
                <input
                  hidden
                  ref={picker}
                  type="file"
                  accept={accept}
                  onChange={(e) => {
                    choose(e.target.files);
                    e.target.value = "";
                  }}
                />
                <input
                  hidden
                  ref={camera}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    choose(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
            </section>

            <section className="panel sample-panel">
              <div className="cardtitle">
                <span className="tile">
                  <Layers3 size={18} />
                </span>
                <h3>Instant stage samples</h3>
              </div>
              <p className="panel-sub">
                {hasSamples
                  ? "Run a live end-to-end scan against a prepared certificate."
                  : "Sample sheets are disabled on this deployment. Upload an issued certificate to scan."}
              </p>
              <div className="samples">
                {samples.map(({ id, label, hint, badge, Icon }) => (
                  <button
                    key={id}
                    disabled={busy || !hasSamples}
                    className={"sample " + id}
                    onClick={() => scan(id)}
                  >
                    <span className="sample-icon">
                      <Icon size={20} />
                    </span>
                    <span className="sample-copy">
                      <b>
                        {label}
                        <em className={"sample-tag tag-" + id}>{badge}</em>
                      </b>
                      <small>{hint}</small>
                    </span>
                    <ScanLine className="sample-scan" size={17} />
                  </button>
                ))}
              </div>
            </section>
          </div>

          <div className="sr" role="status">
            {busy
              ? "Scanning " + fileName
              : report
                ? "Scan complete. " + report.verdict
                : ""}
          </div>

          {error && (
            <div role="alert" className="error">
              <CircleAlert size={19} />
              <span>{error}</span>
              <button aria-label="Dismiss message" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}

          <div ref={resultEl} tabIndex={-1} className="result-anchor">
            {report && <Report report={report} file={fileName} />}
          </div>

          <div className="method-strip">
            <span>
              <Aperture size={15} /> Gate 1 · Geometry
            </span>
            <i />
            <span>
              <ShieldCheck size={15} /> Gate 2 · Ed25519
            </span>
            <i />
            <span>
              <Fingerprint size={15} /> Gate 3 · Ink Diff
            </span>
            <i />
            <span>
              <FileBadge size={15} /> Gate 4 · Verdict
            </span>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
