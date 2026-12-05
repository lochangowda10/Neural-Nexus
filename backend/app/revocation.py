"""Lightweight certificate revocation registry for SatyaSeal."""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parents[1]
DEFAULT_REVOCATION_PATH = BACKEND_DIR / "keys" / "revoked_certs.json"
_LOCK = Lock()


def _revocation_path() -> Path:
    override = os.getenv("SATYASEAL_REVOCATIONS")
    return Path(override) if override else DEFAULT_REVOCATION_PATH


def _read_store() -> dict[str, dict[str, str]]:
    path = _revocation_path()
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _write_store(store: dict[str, dict[str, str]]) -> None:
    path = _revocation_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(store, indent=2), encoding="utf-8")


def list_revoked() -> dict[str, dict[str, str]]:
    with _LOCK:
        return _read_store()


def is_revoked(cert_id: str) -> dict[str, str] | None:
    key = cert_id.strip().upper()
    with _LOCK:
        store = _read_store()
        return store.get(key)


def revoke_cert(cert_id: str, reason: str = "Revoked by issuing authority") -> dict[str, Any]:
    key = cert_id.strip().upper()
    entry = {
        "cert_id": key,
        "reason": reason.strip() or "Revoked by issuing authority",
        "revoked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    with _LOCK:
        store = _read_store()
        store[key] = entry
        _write_store(store)
    return entry


def restore_cert(cert_id: str) -> bool:
    key = cert_id.strip().upper()
    with _LOCK:
        store = _read_store()
        removed = store.pop(key, None) is not None
        if removed:
            _write_store(store)
        return removed
