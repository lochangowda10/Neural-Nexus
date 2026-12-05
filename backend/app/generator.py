"""Printable A4 certificate and 4-stage attack fixture generator."""
from __future__ import annotations

import json
from pathlib import Path

import cv2
import qrcode
from PIL import Image, ImageDraw, ImageFont

from app.crypto_core import KEYS_DIR, init_demo_keys, load_private_key, sign_payload

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
LAYOUT_PATH = REPO_ROOT / "shared" / "layout_spec.json"
FONTS_DIR = BACKEND_DIR / "assets" / "fonts"
OUTPUT_DIR = BACKEND_DIR / "output"


def load_layout(path: Path = LAYOUT_PATH) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def render_certificate_image(
    signed_payload: dict[str, str],
    token: str,
    printed_overrides: dict[str, str] | None = None,
    layout: dict | None = None,
) -> Image.Image:
    """Render canonical 1240x1754 A4 sheet matching backend forensics layout_spec.json."""
    cfg = layout or load_layout()
    printed = dict(signed_payload)
    if printed_overrides:
        printed.update(printed_overrides)

    width, height = [int(v) for v in cfg["canvas"]]
    page = Image.new("RGB", (width, height), "white")

    # 1. ArUco Corner Markers (DICT_4X4_50)
    dictionary = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    side = int(cfg["marker_size"])
    for key, (cx, cy) in cfg["marker_centers"].items():
        pattern = cv2.aruco.generateImageMarker(dictionary, int(key), side)
        page.paste(Image.fromarray(pattern), (int(cx) - side // 2, int(cy) - side // 2))

    # 2. QR Code (ECL-M, 4-module quiet zone)
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4)
    qr.add_data(token)
    qr.make(fit=True)
    qx, qy, qw, qh = [int(v) for v in cfg["qr_bbox"]]
    qr_img = qr.make_image(fill_color="black", back_color="white").convert("L").resize(
        (qw, qh), Image.Resampling.NEAREST
    )
    page.paste(qr_img, (qx, qy))

    # 3. Header & Labels (placed strictly outside the 15px pad of every field bbox)
    draw = ImageDraw.Draw(page)
    font_path = FONTS_DIR / cfg["font"]
    title_font = ImageFont.truetype(str(font_path), 28)
    sub_font = ImageFont.truetype(str(font_path), 20)
    label_font = ImageFont.truetype(str(font_path), 20)

    draw.text((width // 2, 95), "B.M.S. COLLEGE OF ENGINEERING", fill=(15, 23, 42), font=title_font, anchor="mm")
    draw.text((width // 2, 138), "OFFICE OF CONTROLLER OF EXAMINATIONS", fill=(71, 85, 105), font=sub_font, anchor="mm")
    draw.text((width // 2, 180), "PROVISIONAL ACADEMIC RECORD", fill=(15, 23, 42), font=sub_font, anchor="mm")
    draw.line([(200, 218), (width - 200, 218)], fill=(148, 163, 184), width=2)

    # 4. Verifiable Fields (exact font, size, offset, and anchor="lt")
    for key, field_cfg in cfg["fields"].items():
        bx, by, bw, bh = [int(v) for v in field_cfg["bbox"]]
        dx, dy = [int(v) for v in field_cfg["text_offset"]]
        f_size = int(field_cfg["font_size"])
        field_font = ImageFont.truetype(str(font_path), f_size)

        # Label sits 36px above bbox top edge (>15px crop pad clearance)
        draw.text((bx, by - 36), field_cfg["label"].upper(), fill=(100, 116, 139), font=label_font, anchor="lt")
        draw.text((bx + dx, by + dy), str(printed[key]), fill="black", font=field_font, anchor="lt")

    # 5. Footer attestation note (bottom-left, clear of QR and bottom markers)
    draw.line([(170, 1190), (width - 170, 1190)], fill=(148, 163, 184), width=2)
    draw.text((170, 1250), "SATYASEAL CRYPTOGRAPHIC SEAL", fill=(15, 23, 42), font=sub_font, anchor="lt")
    draw.text((170, 1292), "Ed25519 Offline Attestation", fill=(71, 85, 105), font=label_font, anchor="lt")
    draw.text((170, 1330), f"Doc Ref: {printed['id']}", fill=(71, 85, 105), font=label_font, anchor="lt")

    return page


def save_certificate_files(image: Image.Image, stem: str, out_dir: Path = OUTPUT_DIR) -> tuple[Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    png_path = out_dir / f"{stem}.png"
    pdf_path = out_dir / f"{stem}.pdf"
    image.save(png_path, format="PNG", dpi=(150, 150))
    image.save(pdf_path, format="PDF", resolution=150.0)
    return png_path, pdf_path


def generate_stage_fixtures(out_dir: Path = OUTPUT_DIR) -> list[Path]:
    init_demo_keys(KEYS_DIR)
    layout = load_layout()

    trusted_key = load_private_key(KEYS_DIR / "bmsce_reg_2026_private.pem")
    rogue_key = load_private_key(KEYS_DIR / "rogue_attacker_01_private.pem")

    base_payload = {
        "id": "BMS26-041",
        "n": "LOCHAN GOWDA T M",
        "u": "1BM25AD029",
        "p": "B.E. AI & DS",
        "g": "8.14",
        "d": "2026-12-05",
    }
    trusted_token = sign_payload(base_payload, "bmsce_reg_2026", trusted_key)

    rogue_payload = {
        "id": "FAKE-999",
        "n": "ROHAN SHARMA K",
        "u": "1BM25CS104",
        "p": "B.E. CSE",
        "g": "9.85",
        "d": "2026-12-05",
    }
    rogue_token = sign_payload(rogue_payload, "rogue_attacker_01", rogue_key)

    fixtures = [
        ("01_genuine_clean", base_payload, trusted_token, None),
        ("02_digital_cgpa_altered", base_payload, trusted_token, {"g": "9.14"}),
        ("03_qr_transplant_attack", base_payload, trusted_token, {"n": "ROHAN SHARMA K", "u": "1BM25CS104"}),
        ("04_rogue_issuer_attack", rogue_payload, rogue_token, None),
    ]

    generated: list[Path] = []
    for stem, payload, token, overrides in fixtures:
        img = render_certificate_image(payload, token, printed_overrides=overrides, layout=layout)
        png_path, pdf_path = save_certificate_files(img, stem, out_dir=out_dir)
        generated.extend([png_path, pdf_path])
        print(f"Generated {png_path.name} and {pdf_path.name}")
    return generated


if __name__ == "__main__":
    generate_stage_fixtures()
