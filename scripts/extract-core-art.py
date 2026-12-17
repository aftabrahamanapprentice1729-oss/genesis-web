"""Extract normalized component artwork from the creator's reference SVGs."""
import hashlib
import json
from pathlib import Path
import re
import sys
from xml.etree import ElementTree as ET

MODULES = {
    "ORIGINAL ADAM": "adam", "CHRONOS-128": "chronos", "EQUINOX": "equinox",
    "RATE — SENSORY STATE": "rate", "RATE-S63 — ASSOCIATIVE MEMORY": "memory",
}
output = {}
root = Path(sys.argv[1])
for name in ("AEON", "TRINITY"):
    content = (root / f"{name}.svg").read_bytes()
    assert content == (root / "website-handoff" / "assets" / f"{name}.svg").read_bytes()
    tree = ET.fromstring(content)
    artwork = {}
    for label, key in MODULES.items():
        units = []
        for node in tree.findall(".//{*}circle"):
            title = node.find("{*}title")
            if title is not None and title.text.startswith(label + " unit "):
                units.append((float(node.get("cx")), float(node.get("cy"))))
        if not units:
            continue
        x, y = zip(*units)
        cx = (min(x)+max(x))/2
        cy = (min(y)+max(y))/2
        radius = max(max(x)-min(x), max(y)-min(y))/2
        def normalized(value, center):
            return round((value-center)*43/radius, 1)
        positive, negative = [], []
        for node in tree.findall(".//{*}path"):
            path = node.get("d", "")
            if not re.fullmatch(r"M[-.0-9]+ [-.0-9]+ Q[-.0-9]+ [-.0-9]+ [-.0-9]+ [-.0-9]+", path):
                continue
            values = [float(number) for number in re.findall(r"-?[0-9.]+", path)]
            if any(abs(a-cx)>radius*1.17 or abs(b-cy)>radius*1.17 for a,b in zip(values[::2],values[1::2])):
                continue
            coords = [normalized(value, cx if i%2==0 else cy) for i,value in enumerate(values)]
            dest = negative if node.get("stroke") in ("#fb4767","#f43f5e") else positive
            dest.append("M{} {}Q{} {} {} {}".format(*coords))
        def sample(paths):
            return "".join(paths[::max(1,(len(paths)+143)//144)])
        artwork[key] = {"nodes":[[normalized(a,cx),normalized(b,cy)] for a,b in units],
                        "positive":sample(positive), "negative":sample(negative)}
    output["TRINITY-S" if name=="TRINITY" else name] = {
        "sha256": hashlib.sha256(content).hexdigest(), "modules":artwork,
    }

Path("src/architectures/reference-art.json").write_text(json.dumps(output,separators=(",",":"))+"\n")
