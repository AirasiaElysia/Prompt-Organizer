#!/usr/bin/env python3
"""Retry catalog items that still have no preview image."""

from __future__ import annotations

import json
import time
import urllib.parse
from pathlib import Path

from fetch_missing_images import (
    CATALOG,
    IMAGES,
    REPORT,
    danbooru_tag,
    download_post_image,
    pick_post,
    post_blocked,
    request_json,
    search_posts,
)

ROOT = Path(__file__).resolve().parents[1]


def tag_info(name: str) -> dict | None:
    params = urllib.parse.urlencode({"search[name]": name, "limit": 1})
    data = request_json(f"https://danbooru.donmai.us/tags.json?{params}")
    if isinstance(data, list) and data:
        return data[0]
    return None


def related_names(key: str, aliases: list[str]) -> list[str]:
    names = []
    for alias in aliases or []:
        names.append(danbooru_tag(alias))
    exact = danbooru_tag(key)
    try:
        params = urllib.parse.urlencode(
            {
                "search[name_matches]": exact + "*",
                "search[order]": "count",
                "limit": 8,
            }
        )
        rows = request_json(f"https://danbooru.donmai.us/tags.json?{params}")
    except Exception:
        rows = []
    for row in rows or []:
        name = row.get("name") or ""
        count = int(row.get("post_count") or 0)
        if count <= 0:
            continue
        if name == exact:
            continue
        # Only accept a more specific form of the same tag, not a different concept.
        if name.startswith(exact + "_") or name.startswith(exact + "_(") or name.startswith(exact + "("):
            names.append(name)
    # unique preserve order
    out = []
    for name in names:
        if name and name not in out:
            out.append(name)
    return out


def pick_from_names(names: list[str], restricted: bool):
    for name in names:
        post = pick_post(name.replace("_", " "), restricted)
        if post:
            return post, name
        # pick_post converts spaces to underscores, so pass the danbooru name via a fake key
        # by calling search directly if the name already uses underscores.
        queries = (
            [f"{name} rating:e", f"{name} rating:q", f"{name} rating:s", name]
            if restricted
            else [f"{name} rating:g", f"{name} rating:s", f"{name} rating:q"]
        )
        for query in queries:
            try:
                posts = search_posts(query)
            except Exception:
                continue
            for post in posts:
                if post_blocked(post):
                    continue
                if not restricted and post.get("rating") == "e":
                    continue
                return post, name
            time.sleep(0.08)
    return None, None


def main() -> None:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    missing = [tag for tag in catalog["tags"] if not tag.get("image")]
    print(f"retry {len(missing)}", flush=True)
    gained = 0
    failed = {}
    for i, tag in enumerate(missing, 1):
        key = tag["key"]
        post = None
        source = None
        # Prefer a still image: try more posts and rely on preview fallback.
        post = pick_post(key, bool(tag.get("restricted")))
        if post:
            source = key
        if not post:
            names = related_names(key, tag.get("aliases") or [])
            post, source = pick_from_names(names, bool(tag.get("restricted")))
        if not post:
            failed[key] = "no-safe-post"
        else:
            try:
                tag["image"] = download_post_image(post)
                gained += 1
            except Exception as exc:  # noqa: BLE001
                failed[key] = f"download-error:{exc}"
        if i % 20 == 0 or i == len(missing):
            print(f"retry {i}/{len(missing)} gained {gained} fail {len(failed)}", flush=True)

    # Presets still without previews.
    by_key = {item["key"]: item for item in catalog["tags"]}
    preset_gained = 0
    for group in catalog["presets"]:
        for item in group["items"]:
            if item.get("previews"):
                continue
            previews = []
            for tag_key in item.get("tags") or []:
                image = (by_key.get(tag_key) or {}).get("image")
                if image and image not in previews:
                    previews.append(image)
                if len(previews) >= 4:
                    break
            if previews:
                item["previews"] = previews
                preset_gained += 1

    still = [
        {"key": tag["key"], "name": tag["name"], "restricted": tag["restricted"], "reason": failed.get(tag["key"], "unknown")}
        for tag in catalog["tags"]
        if not tag.get("image")
    ]
    catalog["stats"]["tagsWithImages"] = sum(1 for tag in catalog["tags"] if tag.get("image"))
    catalog["stats"]["images"] = len(list(IMAGES.rglob("*.webp")))
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    report = {
        "retryGained": gained,
        "presetGained": preset_gained,
        "stillMissing": still,
        "failed": failed,
        "tagsWithImages": catalog["stats"]["tagsWithImages"],
        "tagsWithoutImages": len(still),
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in report if k not in ("stillMissing", "failed")}, ensure_ascii=False), flush=True)
    print("still", len(still), flush=True)
    for row in still[:40]:
        print(" ", row["key"], row["reason"], flush=True)


if __name__ == "__main__":
    main()
