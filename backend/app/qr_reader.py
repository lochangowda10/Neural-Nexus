"""Read a QR only from the designated area of the rectified sheet."""
import cv2
import zxingcpp

from .vision_warp import Unreadable


def read_token(page, bbox):
    x, y, w, h = bbox
    crop = page[max(0, y-25):y+h+25, max(0, x-25):x+w+25]
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)[1]
    for candidate in (gray, binary):
        results = zxingcpp.read_barcodes(candidate, formats=zxingcpp.BarcodeFormat.QRCode)
        if len(results) > 1:
            raise Unreadable("AMBIGUOUS_QR", "Multiple codes found in the certificate QR box.")
        if results and results[0].valid:
            return results[0].bytes
    try:
        token, _, _ = cv2.QRCodeDetector().detectAndDecode(gray)
        if token:
            return token.encode("utf-8")
    except (cv2.error, UnicodeError):
        pass
    raise Unreadable("QR_UNREADABLE", "Keep the QR square sharp, fully visible, and free of glare.")
