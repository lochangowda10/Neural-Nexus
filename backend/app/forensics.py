"""Compare each signed value with both OCR and spatially aligned ink evidence."""
import base64
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from rapidocr_onnxruntime import RapidOCR

FONT_DIR = Path(__file__).resolve().parents[1] / "assets" / "fonts"
OPEN_KERNEL = np.ones((3, 3), np.uint8)
TOLERANCE_KERNEL = np.ones((5, 5), np.uint8)


def data_uri(image, extension):
    ok, encoded = cv2.imencode("." + extension, image)
    if not ok:
        raise RuntimeError("Could not encode forensic evidence")
    mime = "jpeg" if extension == "jpg" else extension
    return f"data:image/{mime};base64," + base64.b64encode(encoded).decode("ascii")


@lru_cache(maxsize=8)
def font_for(name, size):
    return ImageFont.truetype(str(FONT_DIR / name), size)


class FieldDoesNotFit(ValueError):
    pass


def reference_image(value, field, layout):
    _, _, width, height = field["bbox"]
    img = Image.new("L", (width, height), 255)
    draw = ImageDraw.Draw(img)
    font = font_for(layout["font"], field["font_size"])
    origin = tuple(field["text_offset"])
    bounds = draw.textbbox(origin, value, font=font, anchor="lt")
    if bounds[0] < 0 or bounds[1] < 0 or bounds[2] > width or bounds[3] > height:
        raise FieldDoesNotFit("Signed field exceeds its printable area")
    draw.text(origin, value, fill=0, font=font, anchor="lt")
    return np.asarray(img)


def ink_mask(gray):
    background = cv2.GaussianBlur(gray, (51, 51), 0)
    normalized = cv2.divide(gray, np.maximum(background, 1), scale=255)
    ink = cv2.adaptiveThreshold(normalized, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                cv2.THRESH_BINARY_INV, 21, 12)
    return cv2.morphologyEx(ink, cv2.MORPH_OPEN, OPEN_KERNEL)


def align_reference(reference, captured):
    margin = 8
    padded = cv2.copyMakeBorder(captured, margin, margin, margin, margin,
                                cv2.BORDER_CONSTANT, value=0)
    scores = cv2.matchTemplate(padded, reference, cv2.TM_CCORR_NORMED)
    # Prefer smaller displacements when repeated patterns have identical scores.
    yy, xx = np.indices(scores.shape)
    scores -= (abs(xx-margin) + abs(yy-margin)) * 1e-7
    _, _, _, (x, y) = cv2.minMaxLoc(scores)
    transform = np.float32([[1, 0, x-margin], [0, 1, y-margin]])
    return cv2.warpAffine(reference, transform, captured.shape[::-1])


def largest_cluster(mask):
    count, _, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    return int(stats[1:, cv2.CC_STAT_AREA].max()) if count > 1 else 0


@lru_cache(maxsize=1)
def ocr_engine():
    return RapidOCR(intra_op_num_threads=2, inter_op_num_threads=1)


def read_line(padded):
    # Locate captured ink independently of the signed text before line recognition.
    large = cv2.resize(padded, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    gray = cv2.cvtColor(large, cv2.COLOR_BGR2GRAY)
    x, y, w, h = cv2.boundingRect(ink_mask(gray))
    if not w or not h:
        return ""
    line = large[max(0, y-8):y+h+8, max(0, x-8):x+w+8]
    words, _ = ocr_engine()(line, use_det=False, use_cls=False)
    return str(words[0][0]).strip() if words and words[0][1] >= 0.5 else ""


def within_one_edit(a, b):
    if len(a) > len(b):
        return within_one_edit(b, a)
    if len(b) - len(a) > 1:
        return False
    if len(a) == len(b):
        return sum(x != y for x, y in zip(a, b)) <= 1
    index = next((i for i, ch in enumerate(a) if ch != b[i]), len(a))
    return a[index:] == b[index+1:]


def analyze_field(page, key, expected, layout):
    field = layout["fields"][key]
    x, y, w, h = field["bbox"]
    crop = page[y:y+h, x:x+w]
    observed = read_line(page[max(0, y-15):y+h+15, max(0, x-15):x+w+15])
    expected_img = reference_image(expected, field, layout)
    captured = ink_mask(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY))
    reference = align_reference(ink_mask(expected_img), captured)
    foreign = captured & ~cv2.dilate(reference, TOLERANCE_KERNEL)
    missing = reference & ~cv2.dilate(captured, TOLERANCE_KERNEL)
    ink_area = max(1, cv2.countNonZero(reference))
    extra = cv2.countNonZero(foreign) / ink_area
    lost = cv2.countNonZero(missing) / ink_area
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    color = cv2.inRange(hsv, (0, 66, 0), (179, 255, 199))
    thresholds = layout.get("ink_thresholds", {})
    pen = largest_cluster(color) >= thresholds.get("color_cluster", 12)
    ink_limit = thresholds.get("cluster", 16)
    ratio_limit = thresholds.get("ratio", 0.035)
    extra_flag = largest_cluster(foreign) >= ink_limit or extra > ratio_limit
    lost_flag = largest_cluster(missing) >= ink_limit or lost > ratio_limit
    match = observed == expected
    if key in {"n", "p"}:
        actual, signed = ("".join(c for c in v.upper() if c.isalnum())
                          for v in (observed, expected))
        match = bool(actual) and (actual == signed or
                (extra == lost == 0 and not pen and within_one_edit(actual, signed)))
    reasons = []
    if not match:
        reasons.append(f"OCR read {observed!r}, signed value is {expected!r}.")
    if extra_flag:
        reasons.append("Additional ink detected.")
    if lost_flag:
        reasons.append("Expected ink is missing.")
    if pen:
        reasons.append("Colored ink cluster detected.")
    overlay = crop.copy()
    overlay[foreign != 0] = (46, 46, 255)
    overlay[missing != 0] = (0, 191, 255)
    width, height = layout["canvas"]
    return {
        "key": key, "label": field["label"], "status": "TAMPERED" if reasons else "PASS",
        "bbox_norm": [x/width, y/height, w/width, h/height],
        "expected_value": expected, "observed_ocr": observed, "ocr_match": match,
        "foreign_ink_score": round(extra, 5), "missing_ink_score": round(lost, 5),
        "pen_color_detected": pen, "reason": " ".join(reasons) or "OCR and ink checks passed.",
        "crop_captured_b64": data_uri(crop, "png"), "crop_expected_b64": data_uri(expected_img, "png"),
        "crop_diff_b64": data_uri(overlay, "png"),
    }
