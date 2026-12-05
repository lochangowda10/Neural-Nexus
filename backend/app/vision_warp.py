"""Decode one sheet, locate its four markers, and map it to the layout canvas."""
import io
import warnings

import cv2
import numpy as np
import pymupdf
from PIL import Image, ImageOps, UnidentifiedImageError
from pillow_heif import register_heif_opener

register_heif_opener()
MAX_SIDE = 2000
MAX_PIXELS = 32_000_000
CORNER_NAMES = ("Top-Left", "Top-Right", "Bottom-Right", "Bottom-Left")


class Unreadable(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def read_page(data, media_type):
    if media_type == "application/pdf":
        try:
            with pymupdf.open(stream=data, filetype="pdf") as doc:
                if not doc.is_pdf or doc.needs_pass or len(doc) != 1:
                    raise Unreadable("PDF_PAGE", "Upload one unlocked certificate page.")
                page = doc[0]
                longest = max(page.rect.width, page.rect.height)
                if longest <= 0 or page.rect.is_empty or page.rect.is_infinite:
                    raise Unreadable("PDF_PAGE", "The PDF page has invalid dimensions.")
                scale = min(150 / 72, MAX_SIDE / longest)
                pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale),
                                      colorspace=pymupdf.csRGB, alpha=False)
                rgb = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, 3)
                return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        except Unreadable:
            raise
        except (RuntimeError, ValueError, pymupdf.FileDataError, cv2.error) as exc:
            raise Unreadable("INVALID_FILE", "Upload a readable single-page PDF.") from exc

    try:
        with warnings.catch_warnings(), Image.open(io.BytesIO(data)) as page:
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            if page.format not in {"JPEG", "PNG", "HEIF"}:
                raise Unreadable("INVALID_FILE", "Upload a JPEG, PNG, HEIC, or PDF.")
            if page.width * page.height > MAX_PIXELS:
                raise Unreadable("IMAGE_SIZE", "Resize the image to 32 megapixels or fewer.")
            page.draft("RGB", (MAX_SIDE, MAX_SIDE))
            page.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
            oriented = ImageOps.exif_transpose(page).convert("RGBA")
            paper = Image.new("RGB", oriented.size, "white")
            paper.paste(oriented, mask=oriented.getchannel("A"))
            return cv2.cvtColor(np.asarray(paper), cv2.COLOR_RGB2BGR)
    except Unreadable:
        raise
    except (UnidentifiedImageError, OSError, ValueError, EOFError,
            Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise Unreadable("INVALID_FILE", "The uploaded image could not be decoded.") from exc


def rectify(image, layout, geometry):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    detector = cv2.aruco.ArucoDetector(
        cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50),
        cv2.aruco.DetectorParameters(),
    )
    corners, ids, _ = detector.detectMarkers(gray)
    centers = {}
    detected = [] if ids is None else ids.ravel().tolist()
    geometry["aruco_detected_ids"] = sorted(set(detected))
    for marker_id, points in zip(detected, corners):
        if marker_id in centers:
            raise Unreadable("DUPLICATE_MARKER", "Frame a single sheet with four distinct markers.")
        centers[marker_id] = points.reshape(4, 2).mean(axis=0)
    missing = [name + " marker missing" for i, name in enumerate(CORNER_NAMES) if i not in centers]
    if missing:
        raise Unreadable("MISSING_MARKER", ". ".join(missing) + ".")
    src = np.float32([centers[i] for i in range(4)])
    if not cv2.isContourConvex(src) or cv2.contourArea(src) < 1000:
        raise Unreadable("INVALID_GEOMETRY", "Retake the photo with the entire sheet in view.")
    dst = np.float32([layout["marker_centers"][str(i)] for i in range(4)])
    matrix = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(image, matrix, tuple(layout["canvas"]),
                                 borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 255, 255))
    # Measure on printed markers so the amount of blank paper cannot dominate the score.
    half = layout["marker_size"] // 2
    warped_gray = cv2.cvtColor(warped, cv2.COLOR_BGR2GRAY)
    variances = []
    for cx, cy in dst.astype(int):
        patch = warped_gray[cy-half:cy+half, cx-half:cx+half]
        variances.append(cv2.Laplacian(patch, cv2.CV_32F).var())
    geometry["blur_score"] = round(float(np.median(variances)), 2)
    if geometry["blur_score"] < layout.get("min_blur_score", 35):
        raise Unreadable("BLURRY_IMAGE", "Refocus on the printed sheet and retake the photo.")
    return warped
