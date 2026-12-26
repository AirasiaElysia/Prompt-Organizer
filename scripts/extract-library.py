#!/usr/bin/env python3
"""Extract non-adult tag categories from the uploaded Prompt Forge HTML."""

from __future__ import annotations

import json
import re
from pathlib import Path

HTML = Path("/cursor/stores/bc-9229607d-98db-4b8f-b3b2-0f942c53652e/uploads/提示词生成器.html")
OUT = Path(__file__).resolve().parents[1] / "src" / "seed" / "forge-library.json"

BLOCK = re.compile(
    r"""\{\s*id:\s*["']([^"']+)["']\s*,\s*name:\s*["']([^"']+)["']\s*,\s*icon:\s*["']([^"']*)["']\s*,\s*tags:\s*`([^`]*)`""",
    re.S,
)

SKIP_TAGS = {"nsfw", "explicit", "sensitive"}


def main() -> None:
    text = HTML.read_text(encoding="utf-8")
    categories = []
    seen = set()
    for cat_id, name, icon, tags in BLOCK.findall(text):
        if cat_id.startswith("nsfw"):
            continue
        items = []
        for raw in tags.splitlines():
            line = raw.strip()
            if not line:
                continue
            if "|" in line:
                en, zh = line.split("|", 1)
            else:
                en, zh = line, ""
            en, zh = en.strip(), zh.strip()
            key = en.lower()
            if not en or key in seen or key in SKIP_TAGS:
                continue
            seen.add(key)
            items.append({"en": en, "zh": zh})
        if items:
            categories.append({"id": cat_id, "name": name, "icon": icon or "•", "tags": items})
    OUT.write_text(json.dumps({"categories": categories}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {len(categories)} categories, {sum(len(c['tags']) for c in categories)} tags to {OUT}")


if __name__ == "__main__":
    main()
