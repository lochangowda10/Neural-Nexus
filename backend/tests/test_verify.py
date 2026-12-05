"""Exercise the public endpoint with real Ed25519, QR, ArUco, PDFs and OCR."""
import base64
import io
import json
from pathlib import Path

import cv2
import numpy as np
import pymupdf
import pytest
import qrcode
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

from app.main import app

TEST_DIR = Path(__file__).parent
LAYOUT_PATH = TEST_DIR / "layout_spec.json"
LAYOUT = json.loads(LAYOUT_PATH.read_text())
VALUES = {"id": "BMS26-041", "n": "LOCHAN GOWDA T M", "u": "1BM25AD029",
          "p": "B.E. AI & DS", "g": "9.14", "d": "2026-12-05"}


@pytest.fixture
def client_and_key(tmp_path, monkeypatch):
    key = Ed25519PrivateKey.generate()
    registry = {"test": {"name": "Local test issuer", "public_key": key.public_key().public_bytes_raw().hex()}}
    path = tmp_path / "registry.json"
    path.write_text(json.dumps(registry))
    monkeypatch.setenv("SATYASEAL_LAYOUT", str(LAYOUT_PATH))
    monkeypatch.setenv("SATYASEAL_REGISTRY", str(path))
    with TestClient(app) as client:
        yield client, key


def pack(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def token(key, kid="test", values=None):
    # Deliberately retain spaces and a different key order to test exact-byte verification.
    packed = pack(json.dumps(VALUES if values is None else values, sort_keys=True).encode())
    message = f"SS1.{kid}.{packed}"
    return message + "." + pack(key.sign(message.encode()))


def sheet(code, *, printed=None, omit=None):
    page = Image.new("RGB", tuple(LAYOUT["canvas"]), "white")
    markers = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    for key, (cx, cy) in LAYOUT["marker_centers"].items():
        if key != omit:
            side = LAYOUT["marker_size"]
            pattern = cv2.aruco.generateImageMarker(markers, int(key), side)
            page.paste(Image.fromarray(pattern), (cx-side//2, cy-side//2))
    if code:
        qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4)
        qr.add_data(code)
        qr.make(fit=True)
        x, y, w, h = LAYOUT["qr_bbox"]
        page.paste(qr.make_image().convert("L").resize((w, h), Image.Resampling.NEAREST), (x, y))
    draw = ImageDraw.Draw(page)
    for key, value in (printed or VALUES).items():
        field = LAYOUT["fields"][key]
        font = ImageFont.truetype(str(TEST_DIR.parent / "assets/fonts" / LAYOUT["font"]), field["font_size"])
        x, y = field["bbox"][:2]
        dx, dy = field["text_offset"]
        draw.text((x+dx, y+dy), value, fill="black", font=font, anchor="lt")
    return page


def post(client, page, kind="png"):
    buf = io.BytesIO()
    page.save(buf, format={"jpeg": "JPEG", "heic": "HEIF"}.get(kind, "PNG"))
    data = buf.getvalue()
    if kind == "pdf":
        with pymupdf.open() as doc:
            pdf_page = doc.new_page(width=1240*72/150, height=1754*72/150)
            pdf_page.insert_image(pdf_page.rect, stream=data)
            data = doc.tobytes()
    mime = {"pdf": "application/pdf", "jpeg": "image/jpeg", "heic": "image/heic"}.get(kind, "image/png")
    res = client.post("/api/v1/verify", files={"file": ("sheet."+kind, data, mime)})
    assert res.status_code == 200, res.text[:1000]
    return res.json()


@pytest.mark.parametrize("kind", ["png", "pdf", "jpeg", "heic", "rotation", "perspective"])
def test_genuine(client_and_key, kind):
    client, key = client_and_key
    page = sheet(token(key))
    if kind == "rotation":
        page = page.transpose(Image.Transpose.ROTATE_90)
    if kind == "perspective":
        w, h = page.size
        transform = cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),
                                                np.float32([[28,30],[w-15,8],[w-36,h-25],[60,h-50]]))
        page = Image.fromarray(cv2.warpPerspective(np.asarray(page), transform, (w,h), borderValue=(245,)*3))
    result = post(client, page, kind)
    assert result["verdict"] == "VERIFIED", [(f["key"], f["reason"]) for f in result["fields"]]
    assert result["crypto"]["signed_payload"] == VALUES
    assert result["geometry"]["aruco_detected_ids"] == [0, 1, 2, 3]
    assert len(result["fields"]) == 6


@pytest.mark.parametrize("mode", ["blue", "black", "erasure", "transplant"])
def test_field_changes(client_and_key, mode):
    client, key = client_and_key
    printed = dict(VALUES)
    target = "n" if mode == "transplant" else "g"
    if mode == "transplant":
        printed[target] = "DIFFERENT STUDENT"
    page = sheet(token(key), printed=printed)
    x, y, _, _ = LAYOUT["fields"][target]["bbox"]
    draw = ImageDraw.Draw(page)
    if mode == "erasure":
        draw.rectangle((x+14, y+14, x+38, y+50), fill="white")
    elif mode in {"blue", "black"}:
        draw.line((x+30, y+31, x+57, y+53), fill=mode, width=5)
    result = post(client, page)
    assert result["verdict"] == "ALTERED"
    failed = [f for f in result["fields"] if f["status"] == "TAMPERED"]
    assert [f["key"] for f in failed] == [target]
    assert failed[0]["crop_diff_b64"].startswith("data:image/png;base64,")
    if mode == "blue":
        assert failed[0]["pen_color_detected"]
    if mode == "erasure":
        assert failed[0]["missing_ink_score"] > 0


@pytest.mark.parametrize(("case", "code"), [
    ("corner", "MISSING_MARKER"), ("qr", "QR_UNREADABLE"), ("rogue", "UNTRUSTED_ISSUER"),
    ("bad_sig", "INVALID_SIGNATURE"), ("malformed", "INVALID_SIGNATURE"), ("fields", "INVALID_PAYLOAD"),
])
def test_early_exits(client_and_key, case, code):
    client, key = client_and_key
    signed = token(key)
    if case == "rogue":
        signed = token(Ed25519PrivateKey.generate(), "unknown")
    elif case == "bad_sig":
        signed = token(Ed25519PrivateKey.generate())
    elif case == "malformed":
        signed = "SS1.test.bad.!"
    elif case == "fields":
        signed = token(key, values={"id": "single"})
    page = sheet(None if case == "qr" else signed, omit="2" if case == "corner" else None)
    result = post(client, page)
    assert result["verdict_code"] == code
    assert result["fields"] == [] and result["crypto"]["signed_payload"] is None
    if case == "corner":
        assert "Bottom-Right marker missing" in result["confidence_notes"]


def test_upload_errors(client_and_key):
    client, _ = client_and_key
    url = "/api/v1/verify"
    assert client.post(url, files={"file": ("doc.txt", b"...", "text/plain")}).status_code == 415
    for mime in ("image/png", "application/pdf"):
        response = client.post(url, files={"file": ("bad", b"broken", mime)})
        assert response.json()["verdict"] == "UNREADABLE"
    with pymupdf.open() as doc:
        doc.new_page()
        doc.new_page()
        data = doc.tobytes()
    result = client.post(url, files={"file": ("two.pdf", data, "application/pdf")})
    assert result.json()["verdict_code"] == "PDF_PAGE"
