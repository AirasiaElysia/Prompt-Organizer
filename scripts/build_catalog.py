#!/usr/bin/env python3
"""Build the offline catalog from danbooru-diffusion-prompt-builder data.

Excludes tags, characters, presets, embeddings, and images that depict or
sexualize minors. Adult NSFW tags are kept.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
SRC = Path("/tmp/ddpb")
OUT_DATA = ROOT / "data"
OUT_IMAGES = OUT_DATA / "images"

# Explicit minor / child-sexualization tags and aliases.
BLOCKED_TAGS = {
    "loli",
    "lolicon",
    "shota",
    "shotacon",
    "child",
    "children",
    "kids",
    "kid",
    "toddler",
    "infant",
    "oppai loli",
    "aged down",
    "de-aged",
    "teenage",
    "teen",
    "adolescent",
    "minigirl",
    "mini girl",
    "kindergarten uniform",
    "kemonomimi mode",
    "female child",
    "male child",
    "toddlercon",
    "young girl",
    "young boy",
    "little girl",
    "little boy",
    "school uniform",
    "serafuku",
    "sailor",
    "sailor dress",
    "sailor collar",
    "sailor shirt",
    "sailor hat",
    "gym uniform",
    "buruma",
    "school swimsuit",
    "competition school swimsuit",
    "uwabaki",
    "diaper",
    "randoseru",
    "meiji schoolgirl uniform",
}

# Preview images inspected and judged to depict minors.
BLOCKED_IMAGES = {
    "705c8e477aa38ccada24d62ae06a4f8c34e372f26de9da0b16cac822f149663d",  # loli
    "ce4e41332a0c5485a4413e8a7854bdb0150364ed7828f59036cb170d6aceebbc",  # child
    "788009411a8f77777d22c7cd5b3e62c01bd5db117b956c75ccdfe6a3f26d2605",  # oppai loli
    "c00ccbef8547a29c41ea250f9476439fcfa70a0fa1047804a5312ecf54335368",  # teenage
    "9709ebe89f0b8d8e8d550847607ae9cd13210ac5a964b31388bcf633739f7cba",  # adolescent
    "cdad8fd269b3605f364adfcb7a5605cb9d71fffaa56978a5924dda4b18506083",  # kindergarten
    "477bf54e3502fe8d7f0591dee1e25d3386d00bcc6c9a939dca4336f6ae730936",  # kemonomimi mode
    "c034c34cf134bea43b4767567ed1122d4015b4dbe5ea6b18054ad94878d37ab7",  # minigirl
    "7bce93563b5ed107cd401b724701441b32b5ffb7002928612f4b171174c435c3",  # school uniform
    "ff8c01eb912e4e65cf644c1da990b4a284380377ae28dd81a498bf80fd96df65",  # serafuku
    "95747ca2bf895174c6a64798a6894f01e4a4fda02e326890f478e5c608493636",  # school swimsuit
}

# Characters who are canonically minors or child-presenting.
BLOCKED_CHARACTERS = {
    "abe nana",
    "afuro terumi",
    "aida mana",
    "aino megumi",
    "aino minako",
    "aisaka taiga",
    "aisha landar",
    "akagi miria",
    "akashi (azur lane)",
    "akatsuki kirika",
    "akaza akari",
    "akemi homura",
    "aki (girls und panzer)",
    "aki minoriko",
    "aki shizuha",
    "akiyama mio",
    "akiyama yukari",
    "akizuki ryo",
    "akuma homura",
    "alice cartelet",
    "alice margatroid (pc-98)",
    "alisa (girls und panzer)",
    "alisa ilinichina amiella",
    "alpaca suri (kemono friends)",
}

# Fashion terms such as gothic lolita / lolita fashion are adult clothing styles.
SAFE_FASHION = {
    "gothic lolita",
    "wa lolita",
    "lolita fashion",
    "lolita hairband",
    "lolita",
    "gothloli",
}

MINOR_TEXT = re.compile(
    r"(?:\bloli\b|\bshota\b|\blolicon\b|\bshotacon\b|\boppai loli\b|"
    r"\btoddler\b|\bunderage\b|正太|幼女|幼男|未成年)",
    re.I,
)


def image_path(hash_: str) -> Path:
    return SRC / "public" / "images" / hash_[:2] / f"{hash_}.webp"


def blocked_blob(*parts: object) -> bool:
    blob = " ".join(str(p) for p in parts if p)
    return bool(MINOR_TEXT.search(blob))


def copy_image(hash_: str | None, copied: set[str]) -> str | None:
    if not hash_ or hash_ in BLOCKED_IMAGES:
        return None
    src = image_path(hash_)
    if not src.exists():
        return None
    dest_dir = OUT_IMAGES / hash_[:2]
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{hash_}.webp"
    if hash_ not in copied:
        shutil.copy2(src, dest)
        copied.add(hash_)
    return f"images/{hash_[:2]}/{hash_}.webp"


def load_yaml(path: Path):
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def build_tags(copied: set[str], excluded: list[dict]) -> tuple[list[dict], list[dict]]:
    categories = []
    tags = []
    for path in sorted((SRC / "data" / "tags").rglob("*.yaml")):
        data = load_yaml(path)
        cat_name = data.get("name") or path.stem
        cat_path = list(data.get("category") or [])
        cat_restricted = bool(data.get("restricted"))
        cat_id = "/".join([*cat_path, cat_name])
        kept = 0
        for key, meta in (data.get("content") or {}).items():
            if not isinstance(meta, dict):
                continue
            aliases = list(meta.get("alias") or [])
            name_zh = meta.get("name") or key
            fashion = key.lower() in SAFE_FASHION or any(
                a.lower() in SAFE_FASHION for a in aliases
            )
            blocked = (
                key.lower() in BLOCKED_TAGS
                or key.lower() in BLOCKED_CHARACTERS
                or any(a.lower() in BLOCKED_TAGS for a in aliases)
                or (
                    not fashion
                    and blocked_blob(key, name_zh, meta.get("description"), *aliases)
                )
            )
            if blocked:
                excluded.append(
                    {
                        "kind": "tag",
                        "key": key,
                        "name": name_zh,
                        "category": cat_id,
                        "reason": "minor-related tag, alias, or character",
                    }
                )
                continue
            image_hash = meta.get("image")
            image = copy_image(image_hash, copied)
            if image_hash and image is None and image_hash in BLOCKED_IMAGES:
                excluded.append(
                    {
                        "kind": "image",
                        "key": key,
                        "name": name_zh,
                        "category": cat_id,
                        "reason": "preview image depicts a minor; tag kept without image",
                    }
                )
            restricted = bool(meta.get("restricted") or cat_restricted)
            if key == "gradient background":
                restricted = True
            tags.append(
                {
                    "key": key,
                    "name": name_zh,
                    "aliases": aliases,
                    "description": meta.get("description") or "",
                    "wikiURL": meta.get("wikiURL") or "",
                    "image": image,
                    "restricted": restricted,
                    "categoryId": cat_id,
                    "categoryName": cat_name,
                    "categoryPath": cat_path,
                }
            )
            kept += 1
        if kept:
            categories.append(
                {
                    "id": cat_id,
                    "name": cat_name,
                    "path": cat_path,
                    "restricted": cat_restricted,
                    "count": kept,
                    "source": str(path.relative_to(SRC / "data" / "tags")),
                }
            )
    return categories, tags


def build_presets(copied: set[str], excluded: list[dict]) -> list[dict]:
    groups = []
    for path in sorted((SRC / "data" / "presets").rglob("*.yaml")):
        data = load_yaml(path)
        items = []
        for name, meta in (data.get("content") or {}).items():
            tags = list(meta.get("content") or [])
            blob = " ".join([name, meta.get("description") or "", *map(str, tags)])
            if blocked_blob(blob) or any(
                str(t).split(":")[0].strip().lower() in BLOCKED_TAGS for t in tags
            ):
                excluded.append(
                    {
                        "kind": "preset",
                        "key": name,
                        "reason": "preset contains minor-related tags",
                    }
                )
                continue
            previews = []
            for h in meta.get("preview") or []:
                img = copy_image(h, copied)
                if img:
                    previews.append(img)
            items.append(
                {
                    "name": name,
                    "description": meta.get("description") or "",
                    "tags": tags,
                    "previews": previews,
                }
            )
        if items:
            groups.append(
                {
                    "name": data.get("name") or path.stem,
                    "category": list(data.get("category") or []),
                    "description": data.get("description") or "",
                    "restricted": bool(data.get("restricted")),
                    "items": items,
                }
            )
    return groups


def build_embeddings(excluded: list[dict]) -> list[dict]:
    items = []
    src_root = SRC / "data" / "embeddings"
    if not src_root.exists():
        return items
    for path in sorted(src_root.rglob("*.yaml")):
        data = load_yaml(path)
        suggest = list(data.get("suggestPositive") or []) + list(
            data.get("suggestNegative") or []
        )
        blob = " ".join(
            [
                str(data.get("prompt") or ""),
                str(data.get("name") or ""),
                str(data.get("description") or ""),
                *map(str, suggest),
            ]
        )
        if blocked_blob(blob) or any(str(t).lower() in BLOCKED_TAGS for t in suggest):
            excluded.append(
                {
                    "kind": "embedding",
                    "key": data.get("prompt") or path.stem,
                    "name": data.get("name"),
                    "reason": "embedding recommends minor-related tags",
                }
            )
            continue
        payload = data.get("payloadHash")
        image = None
        if payload:
            # embedding previews live under public/embeddings/<hh>/<hash>.png or webp
            for ext in (".png", ".webp", ".jpg"):
                candidate = SRC / "public" / "embeddings" / payload[:2] / f"{payload}{ext}"
                if candidate.exists():
                    dest_dir = OUT_DATA / "embeddings" / payload[:2]
                    dest_dir.mkdir(parents=True, exist_ok=True)
                    dest = dest_dir / candidate.name
                    shutil.copy2(candidate, dest)
                    image = f"embeddings/{payload[:2]}/{candidate.name}"
                    break
        items.append(
            {
                "prompt": data.get("prompt"),
                "name": data.get("name"),
                "author": data.get("author") or "",
                "description": data.get("description") or "",
                "category": list(data.get("category") or []),
                "restricted": bool(data.get("restricted")),
                "suggestPositive": list(data.get("suggestPositive") or []),
                "suggestNegative": list(data.get("suggestNegative") or []),
                "image": image,
            }
        )
    return items


def build_hypernetworks(copied: set[str], excluded: list[dict]) -> list[dict]:
    items = []
    src_root = SRC / "data" / "hypernetworks"
    if not src_root.exists():
        return items
    for path in sorted(src_root.rglob("*.yaml")):
        data = load_yaml(path)
        suggest = list(data.get("suggestPositive") or []) + list(
            data.get("suggestNegative") or []
        )
        blob = " ".join(
            [
                str(data.get("prompt") or ""),
                str(data.get("name") or ""),
                str(data.get("description") or ""),
                *map(str, suggest),
            ]
        )
        if blocked_blob(blob) or any(str(t).lower() in BLOCKED_TAGS for t in suggest):
            excluded.append(
                {
                    "kind": "hypernetwork",
                    "key": data.get("prompt") or path.stem,
                    "name": data.get("name"),
                    "reason": "hypernetwork recommends minor-related tags",
                }
            )
            continue
        preview = data.get("previewHash")
        items.append(
            {
                "prompt": data.get("prompt"),
                "name": data.get("name"),
                "author": data.get("author") or "",
                "description": data.get("description") or "",
                "category": list(data.get("category") or []),
                "restricted": bool(data.get("restricted")),
                "suggestPositive": list(data.get("suggestPositive") or []),
                "suggestNegative": list(data.get("suggestNegative") or []),
                "image": copy_image(preview, copied) if preview else None,
                "payloadURL": data.get("payloadURL") or "",
            }
        )
    return items


def main() -> None:
    if OUT_DATA.exists():
        shutil.rmtree(OUT_DATA)
    OUT_IMAGES.mkdir(parents=True)

    copied: set[str] = set()
    excluded: list[dict] = []
    categories, tags = build_tags(copied, excluded)
    presets = build_presets(copied, excluded)
    embeddings = build_embeddings(excluded)
    hypernetworks = build_hypernetworks(copied, excluded)

    catalog = {
        "source": "https://tags.novelai.dev/",
        "sourceRepo": "https://github.com/wfjsw/danbooru-diffusion-prompt-builder",
        "license": "AGPL-3.0",
        "categories": categories,
        "tags": tags,
        "presets": presets,
        "embeddings": embeddings,
        "hypernetworks": hypernetworks,
        "stats": {
            "categories": len(categories),
            "tags": len(tags),
            "tagsWithImages": sum(1 for t in tags if t["image"]),
            "restrictedTags": sum(1 for t in tags if t["restricted"]),
            "presets": sum(len(g["items"]) for g in presets),
            "embeddings": len(embeddings),
            "hypernetworks": len(hypernetworks),
            "imagesCopied": len(copied),
            "excluded": len(excluded),
        },
    }
    (OUT_DATA / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (OUT_DATA / "excluded.json").write_text(
        json.dumps(excluded, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(catalog["stats"], ensure_ascii=False, indent=2))
    print("excluded", len(excluded))


if __name__ == "__main__":
    main()
