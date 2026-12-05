"use client";
import { useState } from "react";
import { BadgeCheck, CircleAlert, ScanLine, Fingerprint } from "lucide-react";
import type { VerifyResponse } from "@/types/api";
const names = {
  VERIFIED: "Verified document",
  ALTERED: "Altered document",
  INVALID_SIGNATURE: "Invalid signature",
  UNTRUSTED_ISSUER: "Untrusted issuer",
  UNREADABLE: "Unreadable document",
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
  const field = report.fields.find((f) => f.key === selected);
  const ok = report.verdict === "VERIFIED";
  const Icon = ok ? BadgeCheck : CircleAlert;
  return (
    <section className="result" aria-labelledby="result-title">
      <div className="section-head">
        <span className="kicker">
          <ScanLine size={15} /> SCAN RESULT
        </span>
        <span className="meta">{report.timing_ms} ms</span>
      </div>
      <div className={"verdict " + (ok ? "positive" : "warning")}>
        <Icon size={29} />
        <div>
          <h2 id="result-title">{names[report.verdict]}</h2>
          <p>{file}</p>
        </div>
      </div>
      <p>{report.confidence_notes}</p>
      <p>{report.explanation.recommended_action}</p>
      {report.geometry.warped_image_b64 && (
        <div className="evidence">
          <div>
            <h3>Rectified document</h3>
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
          <div>
            <h3>Field evidence</h3>
            {field ? (
              <>
                <label className="sr" htmlFor="field-key">
                  Inspect field
                </label>
                <select
                  id="field-key"
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {report.fields.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label} · {f.status}
                    </option>
                  ))}
                </select>
                <p>{field.reason}</p>
                <dl className="facts">
                  <dt>Signed value</dt>
                  <dd>{field.expected_value}</dd>
                  <dt>Captured text</dt>
                  <dd>{field.observed_ocr || "No text read"}</dd>
                </dl>
                {[
                  ["Expected print", field.crop_expected_b64],
                  ["Captured ink", field.crop_captured_b64],
                  ["Ink difference", field.crop_diff_b64],
                ].map(([name, src]) => (
                  <figure key={name}>
                    <figcaption>{name}</figcaption>
                    <img src={src} alt={name + " for " + field.label} />
                  </figure>
                ))}
                <p className="fine">
                  Red shows additional ink. Amber shows missing ink.
                </p>
              </>
            ) : (
              <p>Field inspection stopped at an earlier verification step.</p>
            )}
          </div>
        </div>
      )}
      <details className="proof">
        <summary>
          <Fingerprint size={17} /> Signature and geometry evidence
        </summary>
        <dl className="facts">
          <dt>Issuer</dt>
          <dd>
            {report.crypto.issuer_name ||
              report.crypto.issuer_id ||
              "Unavailable"}
          </dd>
          <dt>Signature</dt>
          <dd>{report.crypto.signature_valid ? "Verified" : "Unverified"}</dd>
          <dt>Markers detected</dt>
          <dd>{report.geometry.aruco_detected_ids.join(", ") || "None"}</dd>
          <dt>Diagnostic code</dt>
          <dd>{report.verdict_code}</dd>
        </dl>
        {report.crypto.raw_token && <code>{report.crypto.raw_token}</code>}
      </details>
    </section>
  );
}
