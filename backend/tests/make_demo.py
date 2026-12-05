"""Create local smoke-test inputs for the verifier using an ephemeral signing key."""
import json
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from .test_verify import VALUES, sheet, token


def main():
    directory = Path(__file__).resolve().parents[1] / ".demo"
    directory.mkdir(exist_ok=True)
    key = Ed25519PrivateKey.generate()
    public = key.public_key().public_bytes_raw().hex()
    registry = {"test": {"name": "Local smoke test issuer", "public_key": public}}
    dataset_registry = directory.parents[1] / "test-data" / "registry.json"
    if dataset_registry.is_file():
        registry.update(json.loads(dataset_registry.read_text(encoding="utf-8")))
    (directory / "registry.json").write_text(json.dumps(registry), encoding="utf-8")
    signed = token(key)
    sheet(signed).save(directory / "genuine.png")
    sheet(signed, printed={**VALUES, "g": "8.14"}).save(directory / "altered.png")
    print(f"Created two sample sheets and their matching public registry in {directory}")


if __name__ == "__main__":
    main()
