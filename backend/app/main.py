"""Stateless SatyaSeal verification, issuance, and revocation API."""
import base64
import io
import json
import os
import time
from pathlib import Path
from threading import BoundedSemaphore
from typing import Literal

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from starlette.responses import JSONResponse

from .crypto_core import KEYS_DIR, init_demo_keys, load_private_key, sign_payload
from .explainer import build_explanation
from .forensics import FieldDoesNotFit, analyze_field, data_uri
from .generator import load_layout, render_certificate_image
from .qr_reader import read_token
from .revocation import is_revoked, list_revoked, restore_cert, revoke_cert
from .trust import FIELD_KEYS, TrustFailure, verify_token
from .vision_warp import Unreadable, read_page, rectify

ROOT = Path(__file__).resolve().parents[2]
MAX_FILE = 16 * 1024 * 1024
MEDIA = {"application/pdf", "image/jpeg", "image/png", "image/heic", "image/heif"}
# Bound working memory and avoid overlapping calls on the shared OCR session.
scan_slot = BoundedSemaphore(1)
app = FastAPI(title="SatyaSeal verifier", version="1.0")


class UploadLimit:
    """Bound the wire body even for chunked multipart uploads."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"] != "/api/v1/verify":
            return await self.app(scope, receive, send)
        limit = MAX_FILE + 65536  # multipart headers and boundary
        headers = dict(scope["headers"])
        length = headers.get(b"content-length", b"0")
        if not length.isdigit() or len(length) > 16 or int(length) > limit:
            return await JSONResponse({"detail": "Upload exceeds 16 MiB."}, 413)(scope, receive, send)
        received = 0

        async def limited_receive():
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > limit:
                raise HTTPException(413, "Upload exceeds 16 MiB.")
            return message

        return await self.app(scope, limited_receive, send)


app.add_middleware(UploadLimit)
origins = os.getenv("SATYASEAL_CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
app.add_middleware(CORSMiddleware, allow_origins=origins.split(","), allow_methods=["GET", "POST"],
                   allow_headers=["Content-Type"])


def config(env, default):
    try:
        with Path(os.getenv(env, str(default))).open(encoding="utf-8") as source:
            result = json.load(source)
        if not isinstance(result, dict):
            raise ValueError("Expected a JSON object")
        return result
    except (OSError, ValueError) as exc:
        raise HTTPException(503, f"Verifier configuration unavailable: {env}.") from exc


class IssueDocumentRequest(BaseModel):
    id: str = Field(..., min_length=1, max_length=60)
    n: str = Field(..., min_length=1, max_length=120)
    u: str = Field(..., min_length=1, max_length=60)
    p: str = Field(..., min_length=1, max_length=120)
    g: str = Field(..., min_length=1, max_length=20)
    d: str = Field(..., min_length=1, max_length=30)
    issuer_mode: Literal["trusted", "rogue"] = "trusted"
    tamper_field: Literal["none", "g", "n", "u"] = "none"
    tamper_value: str | None = None


class RevokeRequest(BaseModel):
    cert_id: str = Field(..., min_length=1, max_length=60)
    reason: str = Field(default="Revoked by issuing institution", max_length=200)


class RestoreRequest(BaseModel):
    cert_id: str = Field(..., min_length=1, max_length=60)


@app.get("/")
@app.get("/health")
def health():
    return {"status": "ok", "service": "satyaseal"}


@app.post("/api/v1/issue")
def issue_document(req: IssueDocumentRequest):
    """Issue a signed A4 certificate PNG with optional attack simulation overrides."""
    init_demo_keys(KEYS_DIR)
    kid = "bmsce_reg_2026" if req.issuer_mode == "trusted" else "rogue_attacker_01"
    priv_path = KEYS_DIR / f"{kid}_private.pem"
    if not priv_path.exists():
        raise HTTPException(503, f"Signing key for '{kid}' unavailable.")

    signed_payload = {
        "id": req.id.strip(),
        "n": req.n.strip().upper(),
        "u": req.u.strip().upper(),
        "p": req.p.strip(),
        "g": req.g.strip(),
        "d": req.d.strip(),
    }
    priv_key = load_private_key(priv_path)
    raw_token = sign_payload(signed_payload, kid, priv_key)

    overrides = None
    if req.tamper_field != "none" and req.tamper_value and req.tamper_value.strip():
        val = req.tamper_value.strip()
        if req.tamper_field in {"n", "u"}:
            val = val.upper()
        overrides = {req.tamper_field: val}

    layout = config("SATYASEAL_LAYOUT", ROOT / "shared" / "layout_spec.json")
    img = render_certificate_image(signed_payload, raw_token, printed_overrides=overrides, layout=layout)
    buf = io.BytesIO()
    img.save(buf, format="PNG", dpi=(150, 150))
    b64 = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    suffix = "_tampered" if overrides else ("_rogue" if req.issuer_mode == "rogue" else "_signed")
    return {
        "cert_id": signed_payload["id"],
        "issuer_id": kid,
        "issuer_mode": req.issuer_mode,
        "tampered": bool(overrides),
        "raw_token": raw_token,
        "filename": f"{signed_payload['id']}{suffix}.png",
        "image_b64": b64,
    }


@app.get("/api/v1/revocations")
def get_revocations():
    return {"revoked": list(list_revoked().values())}


@app.post("/api/v1/revoke")
def revoke_certificate(req: RevokeRequest):
    entry = revoke_cert(req.cert_id, req.reason)
    return {"status": "revoked", "entry": entry}


@app.post("/api/v1/restore")
def restore_certificate(req: RestoreRequest):
    restored = restore_cert(req.cert_id)
    return {"status": "restored" if restored else "not_found", "cert_id": req.cert_id.strip().upper()}


@app.post("/api/v1/verify")
def verify(file: UploadFile = File(...)):
    started = time.perf_counter()
    if file.content_type not in MEDIA:
        raise HTTPException(415, "Upload a JPEG, PNG, HEIC, or single-page PDF.")
    if not scan_slot.acquire(blocking=False):
        raise HTTPException(503, "A scan is in progress. Retry shortly.", headers={"Retry-After": "1"})
    try:
        raw = file.file.read(MAX_FILE + 1)
        if len(raw) > MAX_FILE:
            raise HTTPException(413, "Upload exceeds 16 MiB.")
        return scan(raw, file.content_type, started)
    finally:
        scan_slot.release()


def scan(raw, media_type, started):
    crypto = dict(qr_detected=False, token_version=None, issuer_id=None, issuer_name=None,
                  issuer_trusted=False, signature_valid=False, signed_payload=None, raw_token=None)
    geometry = dict(aruco_detected_ids=[], blur_score=None, warped_image_b64=None)
    fields = []
    try:
        image = read_page(raw, media_type)
        layout = config("SATYASEAL_LAYOUT", ROOT / "shared" / "layout_spec.json")
        if set(layout.get("fields", {})) != set(FIELD_KEYS):
            raise HTTPException(503, "Configure all six certificate fields in the shared layout.")
        page = rectify(image, layout, geometry)
        geometry["warped_image_b64"] = data_uri(page, "jpg")
        token = read_token(page, layout["qr_bbox"])
        registry = config("SATYASEAL_REGISTRY", ROOT / "backend" / "keys" / "issuer_registry.json")
        payload = verify_token(token, registry, crypto)
        rev_entry = is_revoked(payload["id"])
        if rev_entry is not None:
            raise TrustFailure(
                "CERTIFICATE_REVOKED",
                f"Certificate '{payload['id']}' was revoked by the issuing authority ({rev_entry['reason']}).",
            )
        try:
            fields = [analyze_field(page, k, payload[k], layout) for k in FIELD_KEYS]
        except FieldDoesNotFit as exc:
            raise TrustFailure("INVALID_PAYLOAD", str(exc)) from exc
        count = sum(field["status"] == "TAMPERED" for field in fields)
        verdict = "ALTERED" if count else "VERIFIED"
        code = "FIELD_MISMATCH" if count else "ALL_CHECKS_PASSED"
        notes = f"Signature verified. {count} of {len(fields)} fields failed OCR or ink checks."
        action = "Request issuer re-verification." if count else "Review the signed identity against the bearer."
    except Unreadable as exc:
        verdict, code, notes = "UNREADABLE", exc.code, str(exc)
        action = "Retake the photo or upload the original file."
    except TrustFailure as exc:
        code, notes = exc.code, str(exc)
        verdict = "UNREADABLE" if code == "INVALID_PAYLOAD" else ("UNTRUSTED_ISSUER" if code == "CERTIFICATE_REVOKED" else code)
        action = (
            "Do not accept this credential; confirm revocation status with the registrar."
            if code == "CERTIFICATE_REVOKED"
            else "Request independent verification from the issuer."
        )
    return {
        "verdict": verdict, "verdict_code": code, "confidence_notes": notes,
        "timing_ms": round((time.perf_counter() - started) * 1000), "crypto": crypto,
        "geometry": geometry, "fields": fields,
        "explanation": build_explanation(verdict, code, notes, action, crypto, fields),
    }
