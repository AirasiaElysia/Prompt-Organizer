#!/usr/bin/env python3
"""Extract Prompt Forge library, characters, and presets from the reference HTML."""

from __future__ import annotations

import json
import re
from pathlib import Path

HTML = Path("/cursor/stores/bc-9229607d-98db-4b8f-b3b2-0f942c53652e/uploads/提示词生成器.html")
SEED = Path(__file__).resolve().parents[1] / "src" / "seed"

BLOCK = re.compile(
    r"""\{\s*id:\s*["']([^"']+)["']\s*,\s*name:\s*["']([^"']+)["']\s*,\s*icon:\s*["']([^"']*)["']\s*,\s*tags:\s*`([^`]*)`""",
    re.S,
)
CHAR = re.compile(
    r'\{game:"([^"]*)",\s*gameTag:"([^"]*)",\s*name:"([^"]*)",\s*tag:"([^"]*)",\s*charZh:"([^"]*)",\s*auto:"([^"]*)"\}'
)
PRESET = re.compile(r'\{name:"([^"]+)",\s*desc:"([^"]*)",\s*tags:"([^"]*)"\}')

SKIP_TAGS = {"nsfw", "explicit", "sensitive"}
BANNED = re.compile(
    r"loli|shota|lolita|shotacon|child|children|toddler|underage|minor|萝莉|正太|幼女|小女孩|小朋友|儿童",
    re.I,
)
BANNED_EXACT = {
    "teen",
    "teenager",
    "schoolgirl",
    "schoolboy",
    "student",
    "青少年",
    "女学生",
    "学生",
}


def banned(*parts: str) -> bool:
    for part in parts:
        text = str(part or "").strip()
        if not text:
            continue
        if BANNED.search(text) or text.lower() in BANNED_EXACT or text in BANNED_EXACT:
            return True
    return False


def extract_library(text: str) -> list[dict]:
    categories = []
    seen = set()
    for cat_id, name, icon, tags in BLOCK.findall(text):
        items = []
        for raw in tags.splitlines():
            line = raw.strip()
            if not line:
                continue
            en, zh = (line.split("|", 1) + [""])[:2] if "|" in line else (line, "")
            en, zh = en.strip(), zh.strip()
            key = en.lower()
            if not en or key in seen or key in SKIP_TAGS or banned(en, zh):
                continue
            seen.add(key)
            items.append({"en": en, "zh": zh})
        if items:
            categories.append(
                {
                    "id": cat_id,
                    "name": name,
                    "icon": icon or "•",
                    "nsfw": cat_id.startswith("nsfw"),
                    "tags": items,
                }
            )
    return categories


def extract_characters(text: str) -> list[dict]:
    chars = []
    for game, game_tag, name, tag, char_zh, auto in CHAR.findall(text):
        if banned(game, name, tag, char_zh, auto):
            continue
        chars.append(
            {
                "game": game,
                "gameTag": game_tag,
                "name": name,
                "tag": tag,
                "charZh": char_zh,
                "auto": auto,
            }
        )
    return chars


def extract_presets(text: str) -> list[dict]:
    presets = []
    for name, desc, tags in PRESET.findall(text):
        if banned(name, desc, tags):
            continue
        presets.append({"name": name, "desc": desc, "tags": tags})
    return presets


def main() -> None:
    text = HTML.read_text(encoding="utf-8")
    categories = extract_library(text)
    characters = extract_characters(text)
    presets = extract_presets(text)
    (SEED / "forge-library.json").write_text(
        json.dumps({"categories": categories}, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (SEED / "forge-extras.json").write_text(
        json.dumps({"characters": characters, "presets": presets}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    nsfw = [c for c in categories if c["nsfw"]]
    print(
        f"library {len(categories)} cats / {sum(len(c['tags']) for c in categories)} tags; "
        f"nsfw {len(nsfw)} cats; chars {len(characters)}; presets {len(presets)}"
    )


if __name__ == "__main__":
    main()
