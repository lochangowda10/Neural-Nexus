# SatyaSeal — Stateless Paper-Carried Cryptographic Verification & Visual Forensics

**Track 2 · PS 04: Digital Identity & Document Authenticity Checker**

SatyaSeal embeds an Ed25519-signed canonical payload inside a document's QR code and pairs it with 4 fixed geometric ArUco corner fiducials. From a single phone photo or uploaded PDF/image, the system rectifies perspective in memory, verifies the cryptographic signature against a pinned issuer registry, and runs **dual-layer field forensics** (**RapidOCR + Physical Ink-Mask Diff + HSV Pen-Color Check**) to pinpoint millimeter-level tampering—with **zero database lookups** and **zero reliance on an LLM for truth**.

---

## 1. 4-Gate Verification Architecture

```text
[1. OFFLINE ISSUANCE]
shared/layout_spec.json (1240x1754 A4 @ 150 DPI)
  ├── Canonical 6-Field Payload ──► Ed25519 Sign ──► Compact Token (SS1.<kid>.<b64p>.<b64s>)
  └── Printable A4 Sheet + 4 ArUco Corners (DICT_4X4_50, IDs 0..3) + QR (ECL-M)

[2. STATELESS VERIFICATION PIPELINE (FastAPI)]
Upload / Phone Photo (JPG / PNG / HEIC / PDF)
  │
  ▼
[Gate 1: Geometry & Homography] (vision_warp.py)
  ├── PDF rasterization (PyMuPDF) & resize (max 2000px)
  ├── Detect ArUco IDs 0..3 (cv2.aruco.ArucoDetector) ──► Missing? ──► UNREADABLE
  └── Perspective warp to canonical 1240x1754 + Laplacian blur score
  │
  ▼
[Gate 2: Cryptographic Trust] (qr_reader.py + trust.py)
  ├── Crop QR ROI (+pad) ──► zxing-cpp + cv2.QRCodeDetector fallback ──► UNREADABLE
  ├── Lookup <kid> in backend/keys/issuer_registry.json ──► Unknown? ──► UNTRUSTED_ISSUER
  └── Ed25519 verify exact ASCII bytes "SS1.<kid>.<b64p>" ──► Fail? ──► INVALID_SIGNATURE
  │
  ▼
[Gate 3: Dual-Layer Field Forensics] (forensics.py)
  ├── Layer A (Semantic): RapidOCR on upscaled field ROI vs signed payload
  └── Layer B (Physical Ink): Rebuild reference mask R from DejaVuSansMono-Bold.ttf
        ├── Illumination normalization (Gaussian background division + adaptiveThreshold)
        ├── Sub-pixel alignment (matchTemplate)
        ├── Foreign Ink: C & ~dilate(R)   ──► Catches pen overwrites / added strokes
        ├── Missing Ink: R & ~dilate(C)   ──► Catches whitener / erasure
        └── HSV Saturation Check          ──► Catches blue/red ballpoint edits
  │
  ▼
[Gate 4: Deterministic Verdict] (main.py)
  └── ALL 6 fields pass ──► VERIFIED | ANY field fails ──► ALTERED
```

---

## 2. Repository Structure

```text
satyaseal/
├── shared/
│   ├── layout_spec.json           # Single Source of Truth (1240x1754 canvas, ArUco, QR, fields)
│   └── mock_verify_response.json  # Frontend dev fixture
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI /api/v1/verify endpoint + upload guard + CORS
│   │   ├── vision_warp.py         # ArUco detection, homography rectification, PDF/HEIC decode
│   │   ├── qr_reader.py           # QR ROI decode (zxing-cpp + OpenCV fallback)
│   │   ├── trust.py               # SS1 token parser & Ed25519 signature verification
│   │   ├── forensics.py           # RapidOCR + Physical Ink-Mask Diff + HSV pen check
│   │   ├── crypto_core.py         # Offline Ed25519 keygen & SS1 signing utility
│   │   └── generator.py           # Printable A4 certificate & 4-stage attack fixture generator
│   ├── assets/fonts/              # Bundled DejaVuSansMono-Bold.ttf (shared by generator & verifier)
│   ├── keys/issuer_registry.json  # Pinned Ed25519 public key registry
│   └── tests/                     # Pytest integration suite & smoke demo generator
├── frontend/                      # Next.js 16 + TypeScript + Tailwind forensic workspace
│   ├── next.config.ts             # /api/* proxy rewrite to FastAPI :8000
│   └── src/                       # CaptureZone, ForensicCanvas, FieldDiffDrawer, CryptoProofCard
└── test-data/                     # 12 labeled test fixtures (genuine, rotated, angled, pen, erasure, etc.)
```

---

## 3. Quickstart (Local Full Stack)

### Prerequisites
* **Python 3.11 or 3.12** (with `uv` or `venv`)
* **Node.js 22+ / 24+** (`npm`)

### 1. Start the FastAPI Verifier (`:8000`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e .
python -m app.generator          # Generates keys/issuer_registry.json & 4 demo sheets in output/
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Start the Next.js Frontend (`:3000`)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:3000` (or `http://localhost:3000`) and upload any certificate from `backend/output/` or `test-data/`.

*(For live mobile camera testing over HTTPS, expose port 3000 with `cloudflared tunnel --url http://localhost:3000`.)*

---

## 4. Verification & Test Coverage

* **Backend Pytest Suite (`backend/tests/test_verify.py`):** 17/17 tests passing (PNG, PDF, JPEG, HEIC, 90° rotation, perspective skew, edited fields, unknown issuer, invalid signature, missing corner markers, upload limits).
* **Labeled Attack Matrix (`test-data/expected.csv`):** 12/12 cases verified (`VERIFIED`, `ALTERED`, `UNTRUSTED_ISSUER`, `INVALID_SIGNATURE`, `UNREADABLE`).

---

## 5. Third-Party Libraries, Models & APIs Disclosure

* **Backend:** FastAPI, Uvicorn, Pydantic, `cryptography` (Ed25519), `opencv-contrib-python` (ArUco `DICT_4X4_50` & morphological ink analysis), `zxing-cpp` (QR decoding), `rapidocr-onnxruntime` (local CPU ONNX OCR models), `PyMuPDF` (PDF rasterization), `Pillow` + `pillow-heif` (image & HEIC support), `qrcode`, `DejaVuSansMono-Bold.ttf` (bundled under Bitstream/DejaVu license).
* **Frontend:** Next.js 16, React, TypeScript, Tailwind CSS, `motion` (Framer Motion), `lucide-react`, `lenis`, `clsx`, `tailwind-merge`.
* **External LLM APIs:** None required for verification. All cryptographic, geometric, OCR, and ink-mask checks execute deterministically on-server.
