"""Offline Ed25519 signing and registry generator aligned with app.trust."""
from __future__ import annotations

import base64
import json
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

TOKEN_VERSION = "SS1"
BACKEND_DIR = Path(__file__).resolve().parents[1]
KEYS_DIR = BACKEND_DIR / "keys"
DEFAULT_REGISTRY_PATH = KEYS_DIR / "issuer_registry.json"


def b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def load_private_key(pem_path: Path) -> Ed25519PrivateKey:
    key = serialization.load_pem_private_key(pem_path.read_bytes(), password=None)
    if not isinstance(key, Ed25519PrivateKey):
        raise TypeError(f"Expected Ed25519PrivateKey in {pem_path}")
    return key


def sign_payload(payload: dict[str, str], kid: str, private_key: Ed25519PrivateKey) -> str:
    """Sign canonical 6-field payload into SS1.<kid>.<b64p>.<b64s>."""
    payload_bytes = json.dumps(
        payload,
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode("utf-8")
    b64p = b64url_encode(payload_bytes)
    signing_input = f"{TOKEN_VERSION}.{kid}.{b64p}".encode("utf-8")
    sig_bytes = private_key.sign(signing_input)
    b64s = b64url_encode(sig_bytes)
    return f"{TOKEN_VERSION}.{kid}.{b64p}.{b64s}"


def init_demo_keys(keys_dir: Path = KEYS_DIR) -> None:
    """Generate trusted BMSCE keypair, untrusted rogue keypair, and flat issuer_registry.json."""
    keys_dir.mkdir(parents=True, exist_ok=True)

    trusted_priv_path = keys_dir / "bmsce_reg_2026_private.pem"
    rogue_priv_path = keys_dir / "rogue_attacker_01_private.pem"
    registry_path = keys_dir / "issuer_registry.json"

    if not trusted_priv_path.exists():
        trusted_priv = Ed25519PrivateKey.generate()
        trusted_priv_path.write_bytes(
            trusted_priv.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.NoEncryption(),
            )
        )
    else:
        trusted_priv = load_private_key(trusted_priv_path)

    if not rogue_priv_path.exists():
        rogue_priv = Ed25519PrivateKey.generate()
        rogue_priv_path.write_bytes(
            rogue_priv.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.NoEncryption(),
            )
        )

    pub_hex = trusted_priv.public_key().public_bytes_raw().hex()
    registry = {
        "bmsce_reg_2026": {
            "name": "B.M.S. College of Engineering — Office of Controller of Examinations",
            "public_key": pub_hex,
        }
    }
    registry_path.write_text(json.dumps(registry, indent=2), encoding="utf-8")
    print(f"Initialized keys and registry in {keys_dir}")


if __name__ == "__main__":
    init_demo_keys()
