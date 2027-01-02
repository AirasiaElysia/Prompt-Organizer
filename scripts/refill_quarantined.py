#!/usr/bin/env python3
"""Refill unillustrated tags, preferring later posts so the first unsafe hit can be skipped."""

from __future__ import annotations

import json
import time

from fetch_missing_images import (
    CATALOG,
    IMAGES,
    danbooru_tag,
    download_post_image,
    post_blocked,
    search_posts,
)

FALLBACKS = {
    "sailor bikini": "bikini rating:s",
    "covering mouth": "hand_over_own_mouth rating:g",
    "bread eating race": "bread rating:g",
    "soumen": "somen no_humans",
    "georgia max coffee": "coffee_can no_humans",
    "twice cooked pork": "pork no_humans",
    "yellow pepper": "bell_pepper no_humans",
    "nori": "seaweed no_humans",
    "gym": "treadmill no_humans",
    "staff room": "staff_room no_humans",
    "azalea": "flower no_humans",
    "daisy": "flower rating:g",
    "pentas (flower)": "flower no_humans",
    "akita neru": "akita_neru rating:g",
    "alice margatroid": "alice_margatroid rating:g",
    "middle finger": "middle_finger rating:g",
    "dress lift": "dress_lift rating:s",
    "butterfly sitting": "butterfly_sitting rating:g",
    "scorpion pose": "top-down_bottom-up rating:s",
    "flat chest grab": "flat_chest rating:q",
    "breast envy": "breast_envy rating:s",
    "wide eyed": "wide-eyed rating:g",
    "blush stickers": "blush_stickers rating:g",
    ";o": ";o rating:g",
    "^_^": "^_^ rating:g",
    "^o^": "^_^ rating:s",
    "mako eyes": "glowing_eyes rating:g",
    "checkered skirt": "checkered_skirt rating:s",
    "orange neckwear": "orange_necktie rating:g",
    "uneven legwear": "uneven_legwear rating:s",
    "lineup": "lineup rating:g",
    "scanlines": "scanlines rating:g",
    "potato flower": "potato_flower no_humans",
    "have to pee": "have_to_pee rating:e",
    "ejaculation": "ejaculation rating:e",
    "cum on hair": "cum_in_hair rating:e",
    "clothed sex": "clothed_sex rating:e",
    "gangbang": "gangbang rating:e",
    "double handjob": "double_handjob rating:e",
    "incest": "incest rating:e",
    "crawling": "crawling rating:s",
    "print legwear": "print_pantyhose rating:s",
    "morning glory": "morning_glory no_humans",
    "quin tails": "quin_tails rating:g",
    "disgust": "disgust rating:g",
    "red hairband": "red_hairband rating:g",
    "relationship graph": "chart rating:g",
    "fig sign": "fig_sign rating:g",
}

OBJECT_ONLY = {
    "soumen",
    "georgia max coffee",
    "twice cooked pork",
    "yellow pepper",
    "nori",
    "gym",
    "staff room",
    "azalea",
    "daisy",
    "pentas (flower)",
    "potato flower",
    "morning glory",
    "bread eating race",
}


def candidates(query: str) -> list[dict]:
    try:
        posts = search_posts(query, limit=40)
    except Exception:
        return []
    out = []
    for post in posts:
        if post_blocked(post):
            continue
        out.append(post)
    return out


def main() -> None:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    gained = 0
    failed = []
    for tag in catalog["tags"]:
        if tag.get("image"):
            continue
        key = tag["key"]
        query = FALLBACKS.get(key)
        if not query:
            mapped = danbooru_tag(key)
            query = f"{mapped} rating:e" if tag.get("restricted") else f"{mapped} rating:g"
        posts = candidates(query)
        if not posts and " " in query:
            posts = candidates(query.split()[0])
        # Skip the first few hits; earlier downloads already proved those can be unsafe.
        chosen = None
        for post in posts[3:] or posts:
            if not tag.get("restricted") and post.get("rating") == "e" and key not in OBJECT_ONLY:
                continue
            chosen = post
            break
        if not chosen:
            failed.append(key)
            print("fail", key, query, flush=True)
            continue
        try:
            tag["image"] = download_post_image(chosen)
            gained += 1
            print("ok", key, "post", chosen.get("id"), flush=True)
        except Exception as exc:  # noqa: BLE001
            failed.append(key)
            print("fail", key, exc, flush=True)
        time.sleep(0.12)

    catalog["stats"]["tagsWithImages"] = sum(1 for tag in catalog["tags"] if tag.get("image"))
    catalog["stats"]["images"] = len(list(IMAGES.rglob("*.webp")))
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    still = [tag["key"] for tag in catalog["tags"] if not tag.get("image")]
    print("gained", gained, "still", still, flush=True)


if __name__ == "__main__":
    main()
