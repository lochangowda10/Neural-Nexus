"""Verification-only adapter for SS1 and the pinned local public-key registry."""
import base64
import binascii
import json
import re

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

FIELD_KEYS = ("id", "n", "u", "p", "g", "d")


class TrustFailure(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def decode_segment(segment):
    if not re.fullmatch(r"[A-Za-z0-9_-]+", segment):
        raise ValueError("Malformed base64url segment")
    raw = base64.urlsafe_b64decode(segment + "=" * (-len(segment) % 4))
    if base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii") != segment:
        raise ValueError("Noncanonical base64url encoding")
    return raw


def distinct_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate payload key")
        result[key] = value
    return result


def verify_token(raw_token, registry, crypto):
    crypto["qr_detected"] = True
    try:
        token = raw_token.decode("ascii")
        version, kid, packed, sig = token.split(".")
        if len(token) > 4096 or version != "SS1" or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", kid):
            raise ValueError("Unsupported token header")
        signature = decode_segment(sig)
        payload = decode_segment(packed)
        if len(signature) != 64:
            raise ValueError("Invalid signature length")
    except (UnicodeError, ValueError, binascii.Error) as exc:
        raise TrustFailure("INVALID_SIGNATURE", "The QR does not contain a valid SS1 token.") from exc

    crypto.update(token_version=version, issuer_id=kid, raw_token=token)
    if kid not in registry:
        raise TrustFailure("UNTRUSTED_ISSUER", "The signing issuer is absent from the pinned registry.")
    issuer = registry[kid]
    try:
        key = issuer["public_key"]
        key_bytes = bytes.fromhex(key) if re.fullmatch(r"[0-9A-Fa-f]{64}", key) else base64.b64decode(key, validate=True)
        public = Ed25519PublicKey.from_public_bytes(key_bytes)
        crypto.update(issuer_trusted=True, issuer_name=issuer["name"])
    except (ValueError, TypeError, KeyError) as exc:
        raise RuntimeError("Invalid server-side issuer registry entry") from exc
    try:
        public.verify(signature, token.rsplit(".", 1)[0].encode("ascii"))
    except InvalidSignature as exc:
        raise TrustFailure("INVALID_SIGNATURE", "The Ed25519 signature did not verify.") from exc

    crypto["signature_valid"] = True
    try:
        fields = json.loads(payload.decode("utf-8"), object_pairs_hook=distinct_keys)
        if not isinstance(fields, dict) or set(fields) != set(FIELD_KEYS):
            raise ValueError("Incorrect field set")
        for value in fields.values():
            if not isinstance(value, str) or not value.strip() or len(value) > 160 or not value.isprintable():
                raise ValueError("Invalid printable value")
    except (UnicodeError, ValueError, RecursionError) as exc:
        raise TrustFailure("INVALID_PAYLOAD", "The signed fields do not match the certificate layout.") from exc
    crypto["signed_payload"] = fields
    return fields
