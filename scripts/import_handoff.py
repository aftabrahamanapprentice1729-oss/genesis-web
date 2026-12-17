"""Refresh named handoff exports from the separate local research checkout."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEXES = ("ARCHITECTURE_INDEX", "BENCHMARK_SUMMARY", "EXPERIMENT_INDEX", "RELEASE_MANIFEST", "TRACE_INDEX")


def reject_constant(value):
    raise ValueError(f"Nonfinite JSON constant: {value}")


def read_json(path):
    data = path.read_bytes()
    payload = json.loads(data, parse_constant=reject_constant)
    if not isinstance(payload, dict) or payload.get("schema_version") != "1.0":
        raise ValueError(f"Unsupported handoff schema in {path.name}")
    return data, payload


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("research", type=Path)
    args = parser.parse_args()
    root = args.research.resolve(strict=True)
    handoff = root / "website-handoff"
    source, index = read_json(handoff / "TRACE_INDEX.json")
    if len(index["datasets"]) != 36:
        raise ValueError("Expected precisely the 36 Research Preview recordings")
    assets = {name + ".json": read_json(handoff / (name + ".json"))[0] for name in INDEXES}
    for item in index["datasets"]:
        key = item["id"]
        if not all(part.isalnum() for part in key.split("-")) or item["file"] != f"data/{key}.json":
            raise ValueError("Unexpected recording path")
        data, payload = read_json(handoff / item["file"])
        source = payload.get("source")
        if source is not None and source != item["source"]:
            raise ValueError(f"Fingerprint metadata drift: {key}")
        origin = root / item["source"]["path"]
        if origin.is_file() and sha256(origin.read_bytes()).hexdigest() != item["source"]["sha256"]:
            raise ValueError(f"Original evidence differs from the pinned input: {key}")
        assets[key + ".json"] = data
    for name, content in assets.items():
        output = ROOT / "public/data" / name
        temporary = output.with_suffix(".tmp")
        temporary.write_bytes(content)
        temporary.replace(output)
    print(f"Imported {len(assets)} exact handoff files")


if __name__ == "__main__":
    main()
