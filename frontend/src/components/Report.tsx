"use client";
import { useState } from "react";
import {
  BadgeCheck,
  CircleAlert,
  Fingerprint,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { VerifyResponse } from "@/types/api";

const names = {
  VERIFIED: "Verified authentic document",
  ALTERED: "Tampering detected",
  INVALID_SIGNATURE: "Invalid cryptographic signature",
  UNTRUSTED_ISSUER: "Untrusted issuer key",
  UNREADABLE: "Unreadable document geometry",
};

export default function Report({
  report,
  file,
}: {
  report: VerifyResponse;
  file: string;
}) {
  const [selected, setSelected] = useState(
    report.fields.find((f) => f.status === "TAMPERED")?.key ??
      report.fields[0]?.key,
  );
  const [wipe, setWipe] = useState(55);
  const field = report.fields.find((f) => f.key === selected);
  const ok = report.verdict === "VERIFIED";
  const Icon = ok ? BadgeCheck : CircleAlert;

  const passedCount = report.fields.filter((f) => f.status === "PASS").length;
  const tamperedCount = report.fields.filter(
    (f) => f.status === "TAMPERED",
  ).length;

  return (
    <section className="result" aria-labelledby="result-title">
      <div className="section-head">
        <span className="kicker">
          <ScanLine size={14} /> FORENSIC VERDICT
        </span>
        <div className="telemetry-pills">
          <span className="meta-pill">{report.timing_ms} ms</span>
          {report.geometry.blur_score !== null && (
            <span className="meta-pill">
              Blur {Math.round(report.geometry.blur_score)}
            </span>
          )}
          <span className="meta-pill">{report.verdict_code}</span>
        </div>
      </div>

      <div className={"verdict " + (ok ? "positive" : "warning")}>
        <div className="verdict-icon">
          <Icon size={26} />
        </div>
        <div className="verdict-copy">
          <h2 id="result-title">{names[report.verdict]}</h2>
          <p className="verdict-file">{file}</p>
        </div>
        {report.fields.length > 0 && (
          <div className="verdict-counts">
            <span className="count-pass">{passedCount} PASS</span>
            {tamperedCount > 0 && (
              <span className="count-fail">{tamperedCount} TAMPERED</span>
            )}
          </div>
        )}
      </div>

      <div className="verdict-summary">
        <p>{report.confidence_notes}</p>
        <p className="action-line">
          {ok ? <ShieldCheck size={16} /> : <ShieldAlert size={16} />}
          <span>{report.explanation.recommended_action}</span>
        </p>
      </div>

      {report.geometry.warped_image_b64 && (
        <div className="evidence">
          <div className="evidence-pane">
            <div className="pane-head">
              <h3>Rectified canvas (1240×1754)</h3>
              <span className="pane-hint">Click any field box to inspect</span>
            </div>
            <div className="paper">
              <img
                src={report.geometry.warped_image_b64}
                alt="Rectified scan of the uploaded certificate"
              />
              {report.fields.map((f) => {
                const [x, y, w, h] = f.bbox_norm;
                return (
                  <button
                    key={f.key}
                    type="button"
                    aria-label={"Inspect " + f.label}
                    onClick={() => setSelected(f.key)}
                    className={
                      "box " +
                      (f.status === "TAMPERED" ? "bad " : "") +
                      (selected === f.key ? "chosen" : "")
                    }
                    style={{
                      left: x * 100 + "%",
                      top: y * 100 + "%",
                      width: w * 100 + "%",
                      height: h * 100 + "%",
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="evidence-pane">
            <div className="pane-head">
              <h3>Physical field evidence</h3>
              <span className="pane-hint">Dual-layer OCR + Ink-Mask</span>
            </div>
            {field ? (
              <>
                <div className="field-pills" role="tablist" aria-label="Certificate fields">
                  {report.fields.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      role="tab"
                      aria-selected={selected === f.key}
                      onClick={() => setSelected(f.key)}
                      className={
                        "field-pill " +
                        (f.status === "TAMPERED" ? "is-bad " : "is-pass ") +
                        (selected === f.key ? "is-active" : "")
                      }
                    >
                      <span>{f.label}</span>
                      <small>{f.status}</small>
                    </button>
                  ))}
                </div>

                <label className="sr" htmlFor="field-key">
                  Inspect field
                </label>
                <select
                  id="field-key"
                  className="sr"
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {report.fields.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label} · {f.status}
                    </option>
                  ))}
                </select>

                <p className="field-reason">{field.reason}</p>

                <dl className="facts">
                  <div>
                    <dt>Signed value (QR)</dt>
                    <dd>{field.expected_value}</dd>
                  </div>
                  <div>
                    <dt>Observed OCR</dt>
                    <dd>{field.observed_ocr || "No text read"}</dd>
                  </div>
                  <div>
                    <dt>Foreign ink</dt>
                    <dd>{(field.foreign_ink_score * 100).toFixed(2)}%</dd>
                  </div>
                  <div>
                    <dt>Missing / Pen color</dt>
                    <dd>
                      {(field.missing_ink_score * 100).toFixed(2)}% ·{" "}
                      {field.pen_color_detected ? "Colored pen" : "Clean"}
                    </dd>
                  </div>
                </dl>

                <div className="wipe-inspector">
                  <div className="wipe-head">
                    <span>Interactive laser diff wipe</span>
                    <small>{wipe}% ink mask</small>
                  </div>
                  <div className="wipe-stage">
                    <img
                      src={field.crop_captured_b64}
                      alt={"Captured paper for " + field.label}
                    />
                    <div
                      className="wipe-overlay"
                      style={{ clipPath: `inset(0 ${100 - wipe}% 0 0)` }}
                    >
                      <img
                        src={field.crop_diff_b64}
                        alt={"Ink diff mask for " + field.label}
                      />
                    </div>
                    <div
                      className="wipe-laser"
                      style={{ left: `${wipe}%` }}
                      aria-hidden="true"
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={wipe}
                      aria-label="Compare captured paper and ink diff mask"
                      onChange={(e) => setWipe(Number(e.target.value))}
                      className="wipe-range"
                    />
                  </div>
                </div>

                <div className="diff-trio">
                  {[
                    ["Expected print", field.crop_expected_b64],
                    ["Captured paper", field.crop_captured_b64],
                    ["Ink diff mask", field.crop_diff_b64],
                  ].map(([name, src]) => (
                    <figure key={name} className="diff-card">
                      <figcaption>{name}</figcaption>
                      <img src={src} alt={name + " for " + field.label} />
                    </figure>
                  ))}
                </div>

                <p className="fine">
                  Red highlights foreign added ink; amber highlights erased or missing ink.
                </p>
              </>
            ) : (
              <p className="field-reason">
                Field inspection stopped at an earlier verification gate.
              </p>
            )}
          </div>
        </div>
      )}

      <details className="proof">
        <summary>
          <Fingerprint size={16} /> Cryptographic &amp; geometry proof
        </summary>
        <dl className="facts proof-facts">
          <div>
            <dt>Issuer</dt>
            <dd>
              {report.crypto.issuer_name ||
                report.crypto.issuer_id ||
                "Unavailable"}
            </dd>
          </div>
          <div>
            <dt>Ed25519 signature</dt>
            <dd>{report.crypto.signature_valid ? "Verified" : "Unverified"}</dd>
          </div>
          <div>
            <dt>ArUco markers</dt>
            <dd>{report.geometry.aruco_detected_ids.join(", ") || "None"}</dd>
          </div>
          <div>
            <dt>Diagnostic code</dt>
            <dd>{report.verdict_code}</dd>
          </div>
        </dl>
        {report.crypto.raw_token && (
          <code className="raw-token">{report.crypto.raw_token}</code>
        )}
      </details>
    </section>
  );
}
