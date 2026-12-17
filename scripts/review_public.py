"""Inventory candidate static assets, check structure and flag private material."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import struct
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
PATTERNS = (
    re.compile(r"(?:/home/|/Users/|file://|[A-Z]:\\Users\\)", re.I),
    re.compile(r"(?:gh[pousr]_[a-z0-9]{20,}|github_pat_[a-z0-9_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)", re.I),
)
PRIVATE_KEYS = {"access_token", "api_key", "password", "secret", "conversation_id",
                "client_secret", "author_email", "local_path"}


def reject_constant(value):
    raise ValueError(f"Nonfinite JSON constant: {value}")


def structure(value):
    result = Counter()
    pending = [value]
    while pending:
        item = pending.pop()
        if isinstance(item, dict):
            result["objects"] += 1
            if PRIVATE_KEYS.intersection(item) or ("mapping" in item and "conversation_id" in item):
                raise ValueError("Private material schema found")
            pending.extend(item.values())
        elif isinstance(item, list):
            result["arrays"] += 1
            pending.extend(item)
        elif isinstance(item, str):
            result["strings"] += 1
            if any(pattern.search(item) for pattern in PATTERNS):
                raise ValueError("Private path or credential pattern found")
        elif item is None:
            result["nulls"] += 1
        else:
            result["numeric_or_boolean"] += 1
    return dict(result)


def png_chunks(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("Unexpected image encoding")
    cursor, chunks = 8, []
    while cursor < len(data):
        length, key = struct.unpack_from(">I4s", data, cursor)
        if key not in (b"IHDR", b"IDAT", b"IEND", b"sRGB", b"gAMA", b"pHYs", b"cHRM"):
            raise ValueError(f"Unreviewed PNG chunk: {key}")
        chunks.append(key.decode())
        cursor += 12 + length
    if cursor != len(data) or chunks[-1] != "IEND":
        raise ValueError("Truncated PNG")
    return sorted(set(chunks))


def main():
    rows = []
    for file in sorted(PUBLIC.rglob("*")):
        if file.is_symlink():
            raise ValueError("Symlink in candidate public assets")
        if not file.is_file():
            continue
        location = file.relative_to(ROOT).as_posix()
        data = file.read_bytes()
        row = {"path": location, "bytes": len(data), "sha256": sha256(data).hexdigest()}
        if file.suffix == ".json":
            payload = json.loads(data, parse_constant=reject_constant)
            row["shape"] = structure(payload)
            row["top_level_fields"] = sorted(payload)
            if file.parent.name == "models":
                row["source"] = "trusted local checkpoint derivative"
            elif file.name == "studies.json":
                row["source"] = "indexed experiment report excerpts, with per-report SHA-256 and section lines"
            else:
                row["source"] = f"website-handoff/{'data/' if 'data' in payload or 'scores' in payload else ''}{file.name}"
        elif file.suffix == ".png":
            row["png_chunks"] = png_chunks(data)
            row["source"] = "original GENESIS browser composition"
        elif file.suffix == ".svg":
            root = ElementTree.fromstring(data)
            tags = {node.tag.split("}")[-1] for node in root.iter()}
            if tags - {"svg", "style", "g", "path", "circle"}:
                raise ValueError("Unexpected SVG structure")
            row["source"] = "original procedural GENESIS mark"
        elif file.suffix == ".txt" and file.parent.name == "licenses":
            row["source"] = "installed dependency license notice"
        else:
            raise ValueError(f"Unreviewed candidate file type: {location}")
        rows.append(row)
    (ROOT / "docs/PUBLIC_ASSET_MANIFEST.json").write_text(
        json.dumps({"state": "candidate-awaiting-owner-approval", "files": rows}, indent=2) + "\n")
    print(f"Inspected {len(rows)} files, {sum(row['bytes'] for row in rows):,} bytes")


if __name__ == "__main__":
    main()
