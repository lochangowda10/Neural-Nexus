# SatyaSeal — Stateless Paper-Carried Cryptographic Verification & Visual Forensics

**Track 2 · Problem Statement 04: Digital Identity & Document Authenticity Checker**

SatyaSeal is a stateless, zero-database document verification engine that cryptographically binds printed identity and academic records to their physical ink representation. By embedding an Ed25519-signed canonical payload inside a document's QR code and anchoring the page with four ArUco fiducial markers (`DICT_4X4_50`), SatyaSeal reconstructs the canonical `1240×1754` document geometry from a single phone photograph, PDF, or scan and executes **dual-layer field forensics** (**RapidOCR + Sub-Pixel Physical Ink-Mask Residual + HSV Chromatic Pen Detection**) to isolate post-issuance tampering down to the individual stroke.

> **Core Security Invariant:** Every verification verdict is computed deterministically from cryptographic signatures, geometric homography, OCR, and pixel-level ink residuals—**never** from an LLM guess and **never** requiring online issuer database lookups.

---

## Table of Contents

1. [Threat Model & Security Guarantees](#1-threat-model--security-guarantees)
2. [4-Gate Verification Architecture](#2-4-gate-verification-architecture)
3. [Cryptographic Token Specification (`SS1`)](#3-cryptographic-token-specification-ss1)
4. [Canonical Layout & Dual-Layer Forensics](#4-canonical-layout--dual-layer-forensics)
5. [API Reference (`POST /api/v1/verify`)](#5-api-reference-post-apiv1verify)
6. [Repository Structure](#6-repository-structure)
7. [Local Development & Quickstart](#7-local-development--quickstart)
8. [Verification, Testing & Labeled Benchmark](#8-verification-testing--labeled-benchmark)
9. [Operational Safeguards & Deployment](#9-operational-safeguards--deployment)
10. [Third-Party Libraries, Models & Assets Disclosure](#10-third-party-libraries-models--assets-disclosure)

---

## 1. Threat Model & Security Guarantees

| Attack Vector | How It Fails in Traditional Systems | SatyaSeal Mitigation | Deterministic Outcome |
| --- | --- | --- | --- |
| **Post-Issuance Pen Alteration** *(e.g., `8.14` → `9.14`)* | QR-only verifiers report `VALID` because the QR payload itself was never modified. | Dual-layer Gate 3 compares signed QR values against both **RapidOCR** and **aligned binary ink masks** (`C & ~dilate(R)`), plus **HSV saturation** for colored ballpoint ink. | `ALTERED` (`FIELD_MISMATCH`) with exact bounding-box and red/amber pixel diff mask |
| **Whitener / Erasure Attack** | Removed strokes may not trigger simple foreign-ink checks. | Asymmetric missing-ink residual (`R & ~dilate(C)`) detects absent expected glyph strokes. | `ALTERED` (`FIELD_MISMATCH`) with amber missing-ink highlight |
| **QR Transplant Attack** | Genuine QR code cut-and-pasted onto a different student's printed sheet passes signature checks. | Gate 2 verifies the QR is genuine, then Gate 3 flags every printed field (`Name`, `USN`, etc.) that diverges from the signed payload. | `ALTERED` (`FIELD_MISMATCH`) |
| **Rogue / Self-Signed Issuer** | Attacker generates their own keypair and QR code. | Gate 2 checks `<kid>` against the pinned server-side `issuer_registry.json` before any OCR runs. | `UNTRUSTED_ISSUER` (short-circuits in <50 ms) |
| **Payload Tampering / Forged Signature** | Corrupted or forged `SS1` bytes. | Ed25519 signature verification fails over exact ASCII transport bytes `SS1.<kid>.<b64p>`. | `INVALID_SIGNATURE` |
| **90°/180°/270° Rotation & Skew** | Naive crop coordinates fail on angled phone photos. | Unique ArUco marker IDs (`0, 1, 2, 3`) establish an unambiguous 4-point homography regardless of orientation. | Automatically rectified to `1240×1754` |
| **Missing Markers or Obstructed QR** | Silent misreads or crashes. | Gate 1/2 emits structured recapture guidance without failing with HTTP 500. | `UNREADABLE` (`MISSING_MARKER` / `QR_UNREADABLE`) |

---

## 2. 4-Gate Verification Architecture

```text
[OFFLINE ISSUANCE]
shared/layout_spec.json (1240×1754 A4 @ 150 DPI)
  ├── Canonical 6-Field JSON ──► Ed25519 Sign ──► Compact Token: SS1.<kid>.<b64p>.<b64s>
  └── Render A4 Sheet + 4 ArUco Corners (IDs 0..3) + QR (ECL-M, 4-module quiet zone)

[STATELESS VERIFICATION PIPELINE — FastAPI]
Client Upload (JPEG / PNG / HEIC / HEIF / Single-Page PDF, ≤ 16 MiB)
  │
  ▼
[Gate 1: Geometry & Homography] (backend/app/vision_warp.py)
  ├── Rasterize PDF (PyMuPDF @ 150 DPI) or decode raster image (Pillow + pillow-heif)
  ├── Enforce 32 MP pixel ceiling; downscale longest edge to ≤ 2000 px
  ├── Detect ArUco markers (cv2.aruco.ArucoDetector, DICT_4X4_50, IDs 0..3)
  │     └── Missing any marker? ──► Return UNREADABLE (MISSING_MARKER)
  └── Perspective warp to canonical 1240×1754 + compute Laplacian blur score
  │
  ▼
[Gate 2: Cryptographic Trust] (backend/app/qr_reader.py + backend/app/trust.py)
  ├── Crop QR ROI (+25 px pad) ──► zxing-cpp (raw + Otsu) + cv2.QRCodeDetector fallback
  │     └── Unreadable QR? ──► Return UNREADABLE (QR_UNREADABLE)
  ├── Parse SS1.<kid>.<b64p>.<b64s> (canonical Base64URL, duplicate-key & schema guard)
  ├── Lookup <kid> in backend/keys/issuer_registry.json ──► Absent? ──► UNTRUSTED_ISSUER
  └── Ed25519 verify("SS1.<kid>.<b64p>", sig) ──► Invalid? ──► INVALID_SIGNATURE
  │
  ▼
[Gate 3: Dual-Layer Field Forensics] (backend/app/forensics.py)
  ├── Layer A (Semantic): Upscaled field ROI ──► RapidOCR ──► Compare vs signed field
  └── Layer B (Physical Ink): Rebuild reference mask R using DejaVuSansMono-Bold.ttf (anchor="lt")
        ├── Illumination normalization (Gaussian blur division + adaptiveThreshold)
        ├── Sub-pixel alignment (cv2.matchTemplate within ±8 px search margin)
        ├── Foreign Ink Residual: C & ~dilate(R)   ──► Catches pen overwrites / added strokes
        ├── Missing Ink Residual: R & ~dilate(C)   ──► Catches whitener / erasure
        └── HSV Saturation Check                   ──► Catches colored ballpoint ink
  │
  ▼
[Gate 4: Deterministic Verdict & Evidence Assembly] (backend/app/main.py)
  └── ALL 6 fields PASS ──► VERIFIED | ANY field TAMPERED ──► ALTERED
      Returns normalized bboxes + Expected / Captured / Diff PNGs per field
```

---

## 3. Cryptographic Token Specification (`SS1`)

To eliminate JSON canonicalization bugs (key ordering or whitespace drift between issuer and verifier), SatyaSeal signs the exact ASCII transport prefix rather than re-serializing JSON during verification.

* **Wire Format:** `SS1.<kid>.<b64url_payload>.<b64url_sig>`
* **Signing Input:** Exact UTF-8/ASCII bytes of `SS1.<kid>.<b64url_payload>` (binding protocol version `SS1` and key ID `<kid>` into the signature to prevent version-downgrade and key-substitution attacks).
* **Canonical Payload Keys:**
  ```json
  {
    "id": "BMS26-041",
    "n": "LOCHAN GOWDA T M",
    "u": "1BM25AD029",
    "p": "B.E. AI & DS",
    "g": "8.14",
    "d": "2026-12-05"
  }
  ```
* **Validation Hardening (`backend/app/trust.py`):**
  * Rejects non-canonical Base64URL padding/characters.
  * Enforces 64-byte Ed25519 signature length and max token length (`4096` bytes).
  * Uses `distinct_keys` JSON hook to reject duplicate keys and validates exact 6-key schema with printable non-empty string values (`≤ 160` chars).
* **Pinned Issuer Registry (`backend/keys/issuer_registry.json`):**
  ```json
  {
    "bmsce_reg_2026": {
      "name": "B.M.S. College of Engineering — Office of Controller of Examinations",
      "public_key": "<64-char hex or standard Base64 32-byte Ed25519 public key>"
    }
  }
  ```

---

## 4. Canonical Layout & Dual-Layer Forensics

Both the offline generator (`backend/app/generator.py`) and the online verifier (`backend/app/forensics.py`) consume the same **`shared/layout_spec.json`** (`1240×1754` px, A4 at 150 DPI) and the exact same bundled **`backend/assets/fonts/DejaVuSansMono-Bold.ttf`** rendered with Pillow's top-left anchor (`anchor="lt"`).

* **Fiducial Geometry:** Four `110×110` px `DICT_4X4_50` ArUco markers centered at:
  * `0` (Top-Left): `(110, 110)`
  * `1` (Top-Right): `(1130, 110)`
  * `2` (Bottom-Right): `(1130, 1644)`
  * `3` (Bottom-Left): `(110, 1644)`
* **QR Placement:** `236×236` px at `[840, 1240, 236, 236]` (Error Correction Level M, 4-module quiet zone).
* **Field Pass/Fail Semantics:**
  * **High-stakes fields (`id`, `u`, `g`, `d`):** Require exact OCR match **and** clean foreign/missing ink residuals (`cluster < 16` px, `ratio ≤ 0.035`) **and** no colored pen cluster (`color_cluster < 12` px).
  * **Long text fields (`n`, `p`):** Normalized uppercase alphanumeric comparison (allowing Levenshtein distance `≤ 1` *only when* `foreign_ink_score == 0`, `missing_ink_score == 0`, and `pen_color_detected == false`).

---

## 5. API Reference (`POST /api/v1/verify`)

* **Request:** `multipart/form-data` with field `file` (`image/jpeg`, `image/png`, `image/heic`, `image/heif`, or single-page `application/pdf`, max `16 MiB`).
* **HTTP Status Codes:**
  * `200 OK` — Verification pipeline completed (includes `VERIFIED`, `ALTERED`, `UNTRUSTED_ISSUER`, `INVALID_SIGNATURE`, and `UNREADABLE` with diagnostic codes).
  * `413 Payload Too Large` — Upload exceeds `16 MiB` (enforced by ASGI `UploadLimit` middleware).
  * `415 Unsupported Media Type` — Unsupported file MIME type.
  * `503 Service Unavailable` — Worker busy (`Retry-After: 1` via `BoundedSemaphore(1)`) or missing layout/registry configuration.

<details>
<summary>Sample <code>200 OK</code> Response Payload (abbreviated)</summary>

```json
{
  "verdict": "ALTERED",
  "verdict_code": "FIELD_MISMATCH",
  "confidence_notes": "Signature verified. 1 of 6 fields failed OCR or ink checks.",
  "timing_ms": 240,
  "crypto": {
    "qr_detected": true,
    "token_version": "SS1",
    "issuer_id": "bmsce_reg_2026",
    "issuer_name": "B.M.S. College of Engineering — Office of Controller of Examinations",
    "issuer_trusted": true,
    "signature_valid": true,
    "raw_token": "SS1.bmsce_reg_2026...",
    "signed_payload": {
      "id": "BMS26-041",
      "n": "LOCHAN GOWDA T M",
      "u": "1BM25AD029",
      "p": "B.E. AI & DS",
      "g": "8.14",
      "d": "2026-12-05"
    }
  },
  "geometry": {
    "aruco_detected_ids": [0, 1, 2, 3],
    "blur_score": 184.5,
    "warped_image_b64": "data:image/jpeg;base64,..."
  },
  "fields": [
    {
      "key": "g",
      "label": "CGPA",
      "status": "TAMPERED",
      "bbox_norm": [0.1371, 0.516, 0.7258, 0.0433],
      "expected_value": "8.14",
      "observed_ocr": "9.14",
      "ocr_match": false,
      "foreign_ink_score": 0.142,
      "missing_ink_score": 0.011,
      "pen_color_detected": true,
      "reason": "OCR read '9.14', signed value is '8.14'.",
      "crop_captured_b64": "data:image/png;base64,...",
      "crop_expected_b64": "data:image/png;base64,...",
      "crop_diff_b64": "data:image/png;base64,..."
    }
  ],
  "explanation": {
    "source": "template",
    "summary": "Signature verified. 1 of 6 fields failed OCR or ink checks.",
    "recommended_action": "Request issuer re-verification."
  }
}
```

</details>

---

## 6. Repository Structure

```text
Neural-Nexus/
├── README.md
├── .gitignore
├── shared/
│   ├── layout_spec.json               # Single Source of Truth (canvas, ArUco, QR, fields, thresholds)
│   └── mock_verify_response.json      # Frontend contract fixture
├── backend/
│   ├── pyproject.toml                 # Python >=3.11 dependencies & uv lockfile
│   ├── uv.lock
│   ├── assets/fonts/
│   │   ├── DejaVuSansMono-Bold.ttf    # Bundled monospace font shared by generator & forensics
│   │   └── LICENSE_DEJAVU
│   ├── keys/
│   │   └── issuer_registry.json       # Pinned Ed25519 public keys (private keys gitignored)
│   ├── app/
│   │   ├── main.py                    # FastAPI app, ASGI UploadLimit, BoundedSemaphore(1), /api/v1/verify
│   │   ├── vision_warp.py             # PDF/HEIC/raster decode, ArUco homography, blur scoring
│   │   ├── qr_reader.py               # QR ROI crop (+25px) + zxing-cpp / OpenCV fallback
│   │   ├── trust.py                   # Strict SS1 token parser & Ed25519 verifier
│   │   ├── forensics.py               # RapidOCR + aligned ink-mask residual + HSV pen check
│   │   ├── crypto_core.py             # Offline keypair init & SS1 signing helper
│   │   └── generator.py               # Printable A4 certificate & 4-stage attack fixture generator
│   └── tests/
│       ├── layout_spec.json
│       ├── make_demo.py
│       └── test_verify.py             # 17-test pytest integration suite
├── frontend/
│   ├── next.config.ts                 # /api/:path* proxy rewrite to :8000 + allowedDevOrigins
│   ├── package.json                   # Next.js 16, React 19, Motion, Tailwind CSS v4, Lucide
│   └── src/
│       ├── app/                       # App Router entry & global theme tokens
│       ├── components/                # CaptureZone, ForensicCanvas, FieldDiffDrawer, CryptoProofCard, etc.
│       ├── lib/                       # API client, formatters, sound/theme/motion hooks
│       ├── mocks/                     # Offline mock scenarios (verified, altered, untrusted, unreadable)
│       └── types/api.ts               # Shared TypeScript API contract
└── test-data/
    ├── expected.csv                   # Ground-truth labels for 12 adversarial test cases
    ├── registry.json                  # Public key registry for test-data fixtures
    └── 01-genuine.png .. 12-missing-qr.png
```

---

## 7. Local Development & Quickstart

### Prerequisites
* **Python 3.11 or 3.12** (`rapidocr-onnxruntime` requires `<3.13`)
* **Node.js 22+ / 24+** and `npm`

### Step 1 — Start the FastAPI Verification Engine (`:8000`)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e .

# Generate Ed25519 keys (backend/keys/) & 4 printable attack sheets (backend/output/)
python -m app.generator

# Launch FastAPI verifier
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Step 2 — Start the Next.js Forensic Studio (`:3000`)

```powershell
cd frontend
npm install
npm run dev
```

Open **`http://localhost:3000`** (or **`http://127.0.0.1:3000`**). Upload any generated sheet from `backend/output/` or any fixture from `test-data/`.

### Step 3 — Live Mobile Camera Demo (Optional HTTPS Tunnel)

```powershell
cloudflared tunnel --url http://localhost:3000
```

Next.js proxies `/api/:path*` directly to `http://127.0.0.1:8000/api/:path*`, so mobile phones over 5G/cellular reach both the UI and FastAPI over a single HTTPS origin without CORS or LAN-isolation issues.

---

## 8. Verification, Testing & Labeled Benchmark

### Backend Integration Suite (`backend/tests/test_verify.py`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
```
* **Result:** **17 passed** covering PNG, PDF, JPEG, HEIC, 90° rotation, simulated perspective warp, edited fields, unknown issuer, invalid signature, missing ArUco corner markers, and upload size limits.

### 12-Case Adversarial Fixture Suite (`test-data/expected.csv`)
All 12 labeled fixtures match `expected.csv` with 100% accuracy:
* **Genuine & Geometric:** `01-genuine.png`, `02-genuine.pdf`, `03-rotated.jpg`, `04-angled.png` → `VERIFIED`
* **Physical & Semantic Attacks:** `05-edited-cgpa.png`, `06-swapped-name.png`, `07-blue-ink.png`, `08-erasure.png` → `ALTERED` (exact tampered field flagged)
* **Cryptographic Rejections:** `09-unknown-issuer.png` → `UNTRUSTED_ISSUER`, `10-invalid-signature.png` → `INVALID_SIGNATURE`
* **Capture Diagnostics:** `11-missing-corner.png` → `UNREADABLE` (`MISSING_MARKER`), `12-missing-qr.png` → `UNREADABLE` (`QR_UNREADABLE`)

---

## 9. Operational Safeguards & Deployment

* **Memory & Concurrency Bounds:** `UploadLimit` ASGI middleware enforces a `16 MiB` wire cap; `vision_warp.py` rejects rasters above `32 MP` and downscales to `≤ 2000 px`; `BoundedSemaphore(1)` prevents concurrent OCR memory spikes (`HTTP 503` with `Retry-After: 1` when busy).
* **Environment Overrides:**
  * `SATYASEAL_LAYOUT` — Override path to `layout_spec.json` (defaults to `shared/layout_spec.json`).
  * `SATYASEAL_REGISTRY` — Override path to `issuer_registry.json` (defaults to `backend/keys/issuer_registry.json`).
  * `SATYASEAL_CORS_ORIGINS` — Comma-separated allowed origins (defaults to `http://localhost:3000,http://127.0.0.1:3000`).

---

## 10. Third-Party Libraries, Models & Assets Disclosure

* **Backend Frameworks & Crypto:** FastAPI, Uvicorn, Pydantic, `cryptography` (Ed25519).
* **Computer Vision & OCR:** `opencv-contrib-python` (`cv2.aruco.ArucoDetector`, homography, adaptive thresholding, morphological residual analysis), `zxing-cpp` (QR decoding), `rapidocr-onnxruntime` (local CPU ONNX text detection & recognition), `PyMuPDF` (PDF rasterization), `Pillow` + `pillow-heif` (image & HEIC decoding), `qrcode`.
* **Typography:** `DejaVuSansMono-Bold.ttf` (bundled in `backend/assets/fonts/` under `LICENSE_DEJAVU`).
* **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS v4, `motion`, `lucide-react`, `lenis`, `clsx`, `tailwind-merge`.
* **External LLM APIs:** None used in the verification path; all verdicts and forensic comparisons are executed deterministically on-server.
