"""Produce cited excerpts for indexed study pages from reviewed relative report paths."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re

WEB = Path(__file__).resolve().parents[1]
HEADING = re.compile(r"^#{1,4}\s+(.+?)\s*$")
SECTIONS = re.compile(
    r"research question|motivation|hypothes|limitations?|control|result|method|setup|interpret|reproduc|protocol|ablation|conclu",
    re.I,
)
PRIVATE = re.compile(r"(?:/home/|/Users/|file://|[A-Z]:\\Users\\|github_pat_|private key|genesis\.json|\.ssh)", re.I)
INLINE_LINK = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")


def excerpts(text):
    lines = text.splitlines()
    headings = [(i, HEADING.match(line).group(1)) for i, line in enumerate(lines) if HEADING.match(line)]
    results = []
    for index, (start, title) in enumerate(headings):
        if not SECTIONS.search(title) or PRIVATE.search(title):
            continue
        stop = headings[index+1][0] if index+1<len(headings) else len(lines)
        paragraphs = []
        used = 0
        for group in re.split(r"\n\s*\n", "\n".join(lines[start+1:stop]).strip()):
            paragraph = group.strip()
            if not paragraph or PRIVATE.search(paragraph) or len(paragraph)>2600:
                continue
            paragraph = INLINE_LINK.sub(r"\1", paragraph).replace("**", "")
            if len(paragraph)+used>3200:
                break
            used += len(paragraph)
            paragraphs.append(paragraph)
        if paragraphs:
            results.append({"heading": title, "source_lines": [start+1, stop], "paragraphs": paragraphs})
        if len(results)>=8:
            break
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("research", type=Path)
    args = parser.parse_args()
    root = args.research.resolve(strict=True)
    index = json.loads((WEB/"public/data/EXPERIMENT_INDEX.json").read_bytes())
    reports = {}
    for item in index["items"]:
        name = item.get("report")
        if not name or name not in {f"experiments/{item['id']}/report.md", f"experiments/{item['id']}/README.md"}:
            continue
        path = root / name
        if not path.is_file() or path.is_symlink():
            continue
        data = path.read_bytes()
        sections = excerpts(data.decode("utf-8"))
        if sections:
            reports[item["id"]] = {"path": name, "sha256": sha256(data).hexdigest(), "sections": sections}
    output = WEB/"public/data/studies.json"
    output.write_text(json.dumps({"schema_version": "1.0", "reports": reports}, ensure_ascii=False, indent=2)+"\n")
    print(f"Prepared cited excerpts for {len(reports)} reports")


if __name__ == "__main__":
    main()
