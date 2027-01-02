#!/usr/bin/env python3
"""Fetch adult-safe Danbooru previews for catalog items that have no image.

Skips posts tagged with minor-related terms. Does not add new tags.
"""

from __future__ import annotations

import hashlib
import io
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "data" / "catalog.json"
IMAGES = ROOT / "data" / "images"
PROGRESS = ROOT / "data" / "image-fetch-progress.json"
REPORT = ROOT / "data" / "image-fetch-report.json"

UA = "PromptOrganizer/1.1 (offline catalog builder)"
BLOCKED_POST_TAGS = {
    "loli",
    "lolicon",
    "shota",
    "shotacon",
    "child",
    "children",
    "kid",
    "kids",
    "toddler",
    "infant",
    "baby",
    "toddlercon",
    "aged_down",
    "de-aged",
    "minigirl",
    "oppai_loli",
    "young_girl",
    "young_boy",
    "little_girl",
    "little_boy",
    "kindergarten_uniform",
    "female_child",
    "male_child",
    "underage",
    "kodomo",
    "elementary_school",
    "child_on_child",
    "school_uniform",
    "serafuku",
    "sailor_dress",
    "sailor_collar",
    "sailor_shirt",
    "sailor_hat",
    "gym_uniform",
    "buruma",
    "school_swimsuit",
    "competition_school_swimsuit",
    "kindergarten_uniform",
    "uwabaki",
    "diaper",
    "randoseru",
    "school_hat",
    "meiji_schoolgirl_uniform",
}

SKIP_HYPER_AUTHOR_MARKERS = ("炼铜",)


def danbooru_tag(key: str) -> str:
    return key.strip().replace(" ", "_")


def request_json(url: str, retries: int = 4):
    last = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            last = exc
            if exc.code in {400, 401, 403, 404, 410, 422}:
                break
            time.sleep(1.2 * (attempt + 1))
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.2 * (attempt + 1))
    raise RuntimeError(f"request failed {url}: {last}")


def request_bytes(url: str, retries: int = 4) -> bytes:
    last = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=40) as resp:
                return resp.read()
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.2 * (attempt + 1))
    raise RuntimeError(f"download failed {url}: {last}")


def post_blocked(post: dict) -> bool:
    tags = set((post.get("tag_string") or "").split())
    if tags & BLOCKED_POST_TAGS:
        return True
    if post.get("is_banned") or post.get("is_deleted"):
        return True
    if not (post.get("large_file_url") or post.get("file_url") or post.get("preview_file_url")):
        return True
    return False


def search_posts(query: str, limit: int = 8) -> list[dict]:
    params = urllib.parse.urlencode({"tags": query, "limit": limit})
    url = f"https://danbooru.donmai.us/posts.json?{params}"
    data = request_json(url)
    if not isinstance(data, list):
        return []
    return data


def pick_post(key: str, restricted: bool) -> dict | None:
    tag = danbooru_tag(key)
    queries = []
    if restricted:
        queries = [f"{tag} rating:e", f"{tag} rating:q", f"{tag} rating:s", tag]
    else:
        queries = [f"{tag} rating:g", f"{tag} rating:s", f"{tag} rating:q"]
    seen = set()
    for query in queries:
        if query in seen:
            continue
        seen.add(query)
        try:
            posts = search_posts(query)
        except Exception:
            continue
        for post in posts:
            if post_blocked(post):
                continue
            if not restricted and post.get("rating") == "e":
                continue
            return post
        time.sleep(0.12)
    return None


def save_webp(raw: bytes) -> str:
    image = Image.open(io.BytesIO(raw))
    image = image.convert("RGB")
    image.thumbnail((420, 420))
    buf = io.BytesIO()
    image.save(buf, format="WEBP", quality=72, method=4)
    data = buf.getvalue()
    digest = hashlib.sha256(data).hexdigest()
    folder = IMAGES / digest[:2]
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{digest}.webp"
    if not path.exists():
        path.write_bytes(data)
    return f"images/{digest[:2]}/{digest}.webp"


def download_post_image(post: dict) -> str:
    urls = [
        post.get("large_file_url"),
        post.get("preview_file_url"),
        post.get("file_url"),
    ]
    last = None
    for url in urls:
        if not url:
            continue
        try:
            raw = request_bytes(url)
            return save_webp(raw)
        except Exception as exc:  # noqa: BLE001
            last = exc
    raise RuntimeError(last or "no image url")


def load_progress() -> dict:
    if PROGRESS.exists():
        return json.loads(PROGRESS.read_text(encoding="utf-8"))
    return {"tags": {}, "failed": {}}


def save_progress(progress: dict) -> None:
    PROGRESS.write_text(json.dumps(progress, ensure_ascii=False, indent=2), encoding="utf-8")


def fetch_one(tag: dict) -> tuple[str, str | None, str]:
    key = tag["key"]
    post = pick_post(key, bool(tag.get("restricted")))
    if not post:
        return key, None, "no-safe-post"
    try:
        rel = download_post_image(post)
    except Exception as exc:  # noqa: BLE001
        return key, None, f"download-error:{exc}"
    return key, rel, f"post:{post.get('id')}"


def assign_preset_previews(catalog: dict) -> int:
    by_key = {tag["key"]: tag for tag in catalog["tags"]}
    gained = 0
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
            if not previews:
                # Negative / quality presets: illustrate from the preset name via a related safe search.
                post = pick_post(item["name"], False)
                if post:
                    try:
                        previews = [download_post_image(post)]
                    except Exception:
                        previews = []
            if previews:
                item["previews"] = previews
                gained += 1
    return gained


def main() -> None:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    progress = load_progress()
    missing = [tag for tag in catalog["tags"] if not tag.get("image")]
    todo = [tag for tag in missing if tag["key"] not in progress["tags"] and tag["key"] not in progress["failed"]]
    print(f"missing {len(missing)} todo {len(todo)} cached {len(progress['tags'])}", flush=True)

    done = 0
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(fetch_one, tag): tag["key"] for tag in todo}
        for fut in as_completed(futures):
            key, rel, reason = fut.result()
            done += 1
            if rel:
                progress["tags"][key] = rel
            else:
                progress["failed"][key] = reason
            if done % 20 == 0 or done == len(todo):
                save_progress(progress)
                print(f"progress {done}/{len(todo)} ok {len(progress['tags'])} fail {len(progress['failed'])}", flush=True)
            time.sleep(0.05)

    save_progress(progress)

    gained = 0
    for tag in catalog["tags"]:
        if tag.get("image"):
            continue
        rel = progress["tags"].get(tag["key"])
        if rel:
            tag["image"] = rel
            gained += 1

    preset_gained = assign_preset_previews(catalog)

    hyper_gained = 0
    hyper_skipped = []
    for model in catalog["hypernetworks"]:
        if model.get("image"):
            continue
        author = model.get("author") or ""
        if any(marker in author for marker in SKIP_HYPER_AUTHOR_MARKERS):
            hyper_skipped.append(model["name"])
            continue
        post = pick_post(model.get("prompt") or model["name"], bool(model.get("restricted")))
        if not post:
            hyper_skipped.append(model["name"])
            continue
        try:
            model["image"] = download_post_image(post)
            hyper_gained += 1
        except Exception:
            hyper_skipped.append(model["name"])

    still_missing = [
        {"key": tag["key"], "name": tag["name"], "restricted": tag["restricted"], "reason": progress["failed"].get(tag["key"], "unknown")}
        for tag in catalog["tags"]
        if not tag.get("image")
    ]
    catalog["stats"]["tagsWithImages"] = sum(1 for tag in catalog["tags"] if tag.get("image"))
    catalog["stats"]["images"] = len(list(IMAGES.rglob("*.webp")))
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")

    report = {
        "tagsGainedImages": gained,
        "presetsGainedImages": preset_gained,
        "hypernetworksGainedImages": hyper_gained,
        "hypernetworksSkipped": hyper_skipped,
        "stillMissing": still_missing,
        "failed": progress["failed"],
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in report if k != "stillMissing" and k != "failed"}, ensure_ascii=False), flush=True)
    print(f"still missing {len(still_missing)}", flush=True)


if __name__ == "__main__":
    main()
