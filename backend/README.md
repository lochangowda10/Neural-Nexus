# SatyaSeal verification backend

The FastAPI endpoint accepts one certificate per request. It rectifies the paper using its four ArUco markers, verifies the exact SS1 transport bytes against local Ed25519 public keys, and compares six signed values against OCR and physical ink. Each inspected field includes the normalized bounding box and three images for the frontend evidence drawer.

## Run a local scan

From the `backend` directory in PowerShell, with uv installed:

```powershell
uv sync --locked --python 3.11
uv run python -m tests.make_demo
$env:SATYASEAL_LAYOUT = (Resolve-Path tests/layout_spec.json).Path
$env:SATYASEAL_REGISTRY = (Resolve-Path .demo/registry.json).Path
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/docs`, select `POST /api/v1/verify`, and upload `.demo/genuine.png` or `.demo/altered.png`. The second sheet carries the original signature and changes the printed CGPA from 9.14 to 8.14. Re-running the fixture command generates a new local key and matching files. The private key exists only in memory.

## Integrate with the team generator

By default the service reads `shared/layout_spec.json` at the repository root and `backend/keys/issuer_registry.json`. The two environment variables above override those paths. Use the team lead’s matching layout and public registry for issued certificates.

- The test layout in `tests/layout_spec.json` documents the verifier’s layout input. Coordinates are in canonical pixels, boxes use `[x, y, width, height]`, and marker centers are keyed by decimal ID. The generator and verifier must share font bytes, size, text offset, and Pillow’s top-left ink anchor (`lt`). Keep 15 pixels of white space around field boxes.
- The registry is a JSON object keyed by issuer ID. Each entry has a `name` and a `public_key` containing the 32-byte Ed25519 public key as hex or standard Base64.
- Responses contain `verdict`, `verdict_code`, `confidence_notes`, `timing_ms`, `crypto`, `geometry`, `fields`, and `explanation`. An unreadable sheet returns HTTP 200 with recapture guidance. Unknown issuers and invalid signatures stop before OCR. The verifier generates its explanation locally.
- The upload field is `file`. JPEG, PNG, HEIC/HEIF and single-page PDF are supported. The upload limit is 16 MiB. Raster inputs are limited to 32 megapixels and downscaled to a 2,000-pixel longest side. Concurrent requests to a busy worker return HTTP 503 with `Retry-After: 1`.
- The local frontend origins on port 3000 are enabled. Set `SATYASEAL_CORS_ORIGINS` to a comma-separated list for other origins.

## Verification and paper calibration

Run `uv run pytest -q` from this directory. The suite uses an ephemeral test issuer and real QR decoding, OCR, marker detection, rendering and signature verification. It includes genuine and altered documents, phone formats, error handling and early trust failures.

The default ink thresholds are provisional. To calibrate against labeled photos, adjust `ink_thresholds.cluster` (connected pixels), `ink_thresholds.color_cluster`, `ink_thresholds.ratio` (fraction of reference ink), and `min_blur_score` in the shared layout. Record genuine false positives, missed altered fields and median scan time on held-out images before quoting physical accuracy.

The bundled DejaVu Sans Mono Bold font and its upstream license are in `assets/fonts/`.
