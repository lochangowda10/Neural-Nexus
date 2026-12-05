"""Bounded forensic narrative explainer (strictly grounded in deterministic gate output)."""
from __future__ import annotations

import json
import os
from typing import Any
from urllib.request import Request, urlopen


def build_explanation(
    verdict: str,
    verdict_code: str,
    notes: str,
    action: str,
    crypto: dict[str, Any],
    fields: list[dict[str, Any]],
) -> dict[str, str]:
    """Generate a grounded forensic summary; uses optional Groq/OpenRouter key with deterministic fallback."""
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        return {
            "source": "template",
            "summary": _deterministic_summary(verdict, verdict_code, notes, crypto, fields),
            "recommended_action": action,
        }

    facts = {
        "verdict": verdict,
        "verdict_code": verdict_code,
        "issuer_id": crypto.get("issuer_id"),
        "issuer_name": crypto.get("issuer_name"),
        "issuer_trusted": crypto.get("issuer_trusted"),
        "signature_valid": crypto.get("signature_valid"),
        "tampered_fields": [
            {
                "label": f["label"],
                "expected": f["expected_value"],
                "observed_ocr": f["observed_ocr"],
                "foreign_ink_score": f["foreign_ink_score"],
                "missing_ink_score": f["missing_ink_score"],
                "pen_color_detected": f["pen_color_detected"],
            }
            for f in fields
            if f.get("status") == "TAMPERED"
        ],
    }

    payload = json.dumps(
        {
            "model": "llama-3.1-8b-instant",
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are a forensic document analyst. Summarize ONLY the provided verified JSON facts "
                        "into JSON keys 'summary' (2 concise sentences) and 'recommended_action' (1 concise sentence). "
                        "Never invent dates, names, or claims not present in the input."
                    ),
                },
                {"role": "user", "content": json.dumps(facts)},
            ],
        }
    ).encode("utf-8")

    try:
        req = Request(
            "https://api.groq.com/openai/v1/chat/completions",
            data=payload,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        with urlopen(req, timeout=2.5) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            content = json.loads(body["choices"][0]["message"]["content"])
            summary = str(content.get("summary", "")).strip()
            rec = str(content.get("recommended_action", "")).strip()
            if summary and rec:
                return {"source": "llm", "summary": summary, "recommended_action": rec}
    except Exception:
        pass

    return {
        "source": "template",
        "summary": _deterministic_summary(verdict, verdict_code, notes, crypto, fields),
        "recommended_action": action,
    }


def _deterministic_summary(
    verdict: str,
    verdict_code: str,
    notes: str,
    crypto: dict[str, Any],
    fields: list[dict[str, Any]],
) -> str:
    if verdict == "VERIFIED":
        issuer = crypto.get("issuer_name") or crypto.get("issuer_id") or "pinned issuer"
        return (
            f"Ed25519 signature verified against {issuer}. "
            f"All {len(fields)} printed fields match the signed QR manifest in both OCR and ink-mask residual checks."
        )
    if verdict == "ALTERED":
        tampered = [f for f in fields if f.get("status") == "TAMPERED"]
        parts = [
            f"{f['label']} (signed '{f['expected_value']}', observed '{f['observed_ocr'] or 'unreadable'}')"
            for f in tampered
        ]
        return (
            f"Cryptographic signature is valid ({crypto.get('issuer_id')}), proving the QR originated from an issued document. "
            f"However, physical tampering was detected on {len(tampered)} field(s): {', '.join(parts)}."
        )
    if verdict_code == "CERTIFICATE_REVOKED":
        return notes
    return notes
