import type { VerifyResponse } from "@/types/api";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function downloadForensicReport(result: VerifyResponse): void {
  const reportId = `SS-RPT-${Date.now().toString(36).toUpperCase()}`;
  const generatedAt = new Date().toISOString();
  const certId = result.crypto?.signed_payload?.id ?? "UNAVAILABLE";
  const issuer =
    result.crypto?.issuer_name ?? result.crypto?.issuer_id ?? "Unregistered";
  const fields = result.fields ?? [];

  const rowsHtml = fields
    .map(
      (f) => `
      <tr>
        <td><strong>${escapeHtml(f.label)}</strong> <code>(${escapeHtml(f.key)})</code></td>
        <td><code>${escapeHtml(f.expected_value ?? "—")}</code></td>
        <td><code>${escapeHtml(f.observed_ocr || "—")}</code></td>
        <td>${((f.foreign_ink_score ?? 0) * 100).toFixed(2)}%</td>
        <td>${((f.missing_ink_score ?? 0) * 100).toFixed(2)}%</td>
        <td class="${f.status === "TAMPERED" ? "bad" : "ok"}">${escapeHtml(f.status)}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>SatyaSeal Forensic Report · ${escapeHtml(reportId)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; margin: 36px auto; max-width: 920px; line-height: 1.5; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111827; padding-bottom: 14px; margin-bottom: 22px; }
    .kicker { font-family: monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #4b5563; }
    h1 { margin: 4px 0 0; font-size: 26px; }
    .badge { display: inline-block; padding: 6px 12px; font-family: monospace; font-weight: 700; border-radius: 4px; font-size: 13px; }
    .VERIFIED { background: #d1fae5; color: #065f46; border: 1px solid #34d399; }
    .ALTERED, .UNTRUSTED { background: #fee2e2; color: #991b1b; border: 1px solid #f87171; }
    .UNREADABLE { background: #fef3c7; color: #92400e; border: 1px solid #fbbf24; }
    .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
    .card { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; background: #f9fafb; }
    .card small { display: block; font-family: monospace; font-size: 10px; text-transform: uppercase; color: #6b7280; }
    .card strong { font-size: 13px; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0 24px; font-size: 13px; }
    th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
    th { background: #f3f4f6; font-family: monospace; font-size: 11px; text-transform: uppercase; }
    .ok { color: #065f46; font-weight: 700; font-family: monospace; }
    .bad { color: #b91c1c; font-weight: 700; font-family: monospace; }
    .scan { max-width: 420px; border: 1px solid #d1d5db; border-radius: 6px; display: block; margin-top: 10px; }
    .token { font-family: monospace; font-size: 11px; word-break: break-all; background: #f3f4f6; padding: 10px; border-radius: 4px; border: 1px solid #d1d5db; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="kicker">SatyaSeal · Stateless Document Forensics Dossier</div>
      <h1>Forensic Investigation Report</h1>
      <div class="kicker">Report ID: ${escapeHtml(reportId)} · Generated: ${escapeHtml(generatedAt)}</div>
    </div>
    <span class="badge ${escapeHtml(result.verdict)}">${escapeHtml(result.verdict)} · ${escapeHtml(result.verdict_code)}</span>
  </div>

  <div class="meta-grid">
    <div class="card"><small>Certificate ID</small><strong>${escapeHtml(certId)}</strong></div>
    <div class="card"><small>Issuer Authority</small><strong>${escapeHtml(issuer)}</strong></div>
    <div class="card"><small>Ed25519 Signature</small><strong>${result.crypto?.signature_valid ? "VALID" : "INVALID / MISSING"}</strong></div>
    <div class="card"><small>ArUco Markers</small><strong>${escapeHtml((result.geometry?.aruco_detected_ids ?? []).join(", ") || "None")}</strong></div>
    <div class="card"><small>Blur Score</small><strong>${result.geometry?.blur_score != null ? result.geometry.blur_score.toFixed(1) : "—"}</strong></div>
    <div class="card"><small>Pipeline Latency</small><strong>${result.timing_ms ?? 0} ms</strong></div>
  </div>

  <h3>Forensic Conclusion</h3>
  <p>${escapeHtml(result.explanation?.summary || result.confidence_notes || "")}</p>
  <p><strong>Recommended Action:</strong> ${escapeHtml(result.explanation?.recommended_action || "")}</p>

  ${
    fields.length
      ? `<h3>Field-Level Cryptographic vs. Physical Ink Analysis</h3>
  <table>
    <thead>
      <tr>
        <th>Field</th>
        <th>Signed Value (QR)</th>
        <th>Observed OCR</th>
        <th>Foreign Ink</th>
        <th>Missing Ink</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>`
      : ""
  }

  ${
    result.crypto?.raw_token
      ? `<h3>Signed SS1 Transport Token</h3><div class="token">${escapeHtml(result.crypto.raw_token)}</div>`
      : ""
  }

  ${
    result.geometry?.warped_image_b64
      ? `<h3>Perspective-Rectified Evidence Canvas (1240×1754)</h3><img class="scan" src="${result.geometry.warped_image_b64}" alt="Rectified certificate" />`
      : ""
  }
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `satyaseal_report_${certId}_${reportId}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
