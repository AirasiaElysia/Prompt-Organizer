#!/usr/bin/env python3
"""Fill remaining previews using current Danbooru equivalents of retired tags."""

from __future__ import annotations

import json
import time

from fetch_missing_images import (
    CATALOG,
    IMAGES,
    download_post_image,
    post_blocked,
    search_posts,
)

# Retired or ambiguous catalog keys mapped to a current, meaning-preserving query.
FALLBACKS = {
    "arm grab": "grabbing_another's_arm rating:g",
    "belly grab": "pinching_own_belly rating:s",
    "hand in panties": "hand_in_underwear rating:g",
    "lifted by another": "clothes_lift rating:s",
    "hands on ass": "hands_on_another's_ass rating:e",
    "toe-point": "tiptoes",
    "necking": "no_neck rating:g",
    "breast hold": "grabbing_own_breast rating:q",
    "breast poke": "poking_another's_breast rating:q",
    "breast slap": "slapping_breasts rating:s",
    "bikini lift": "bikini_top_lift rating:q",
    "dress grab": "clothes_grab rating:g",
    "sepia dress": "brown_dress rating:s",
    "half-dress": "dress_lift rating:s",
    "expressionless eyes": "empty_eyes rating:g",
    "wide eyed": "wide-eyed rating:g",
    "eyebrows visible through hair": "1girl face rating:g",
    "^o^": "^_^ rating:g",
    ">o<": ">_< rating:s",
    "=^=": "= _= rating:g",
    "=v=": "= _= rating:g",
    "mako eyes": "glowing_eyes rating:g",
    "amphibian eyes": "frog_eyes rating:g",
    "hair one side up": "one_side_up rating:g",
    "tied hair": "hair_tie rating:s",
    "girdling": "corset rating:s",
    "black neckwear": "black_necktie rating:s",
    "blue neckwear": "blue_necktie rating:g",
    "brown neckwear": "brown_necktie rating:g",
    "grey neckwear": "grey_necktie rating:g",
    "orange neckwear": "orange_necktie rating:g",
    "pink neckwear": "pink_necktie rating:g",
    "purple neckwear": "purple_necktie rating:g",
    "red neckwear": "red_necktie rating:g",
    "white neckwear": "white_necktie rating:g",
    "yellow neckwear": "yellow_necktie rating:g",
    "plaid neckwear": "plaid_necktie rating:g",
    "striped neckwear": "striped_necktie rating:g",
    "missing arms": "amputee rating:s",
    "brown legwear": "brown_pantyhose rating:s",
    "print legwear": "print_pantyhose rating:s",
    "red legwear": "red_pantyhose rating:g",
    "purple legwear": "purple_pantyhose rating:s",
    "grey legwear": "grey_pantyhose rating:g",
    "argyle legwear": "argyle_pantyhose rating:s",
    "ribbon-trimmed legwear": "ribbon-trimmed_thighhighs rating:q",
    "green legwear": "green_pantyhose rating:g",
    "vertical-striped legwear": "vertical-striped_pantyhose rating:g",
    "multicolored legwear": "multicolored_pantyhose rating:s",
    "ribbed legwear": "ribbed_thighhighs rating:g",
    "tang yuan": "tangyuan rating:g",
    "katsu": "tonkatsu rating:g",
    "cigarette candy": "candy_cigarette rating:g",
    "creme egg": "chocolate_egg rating:s",
    "tootsweets": "doughnut rating:s",
    "single scoop": "ice_cream rating:g",
    "intimate covering": "convenient_censoring rating:e",
    "non-intimate covering": "bar_censor rating:e",
    "cel shading": "cel_rendering rating:g",
    "worst quality": "lowres rating:g",
    "low quality": "jpeg_artifacts rating:g",
    "normal quality": "1girl rating:g",
    "flash": "flash rating:g",
    "archived file": "folder rating:g",
    "widescreen": "letterboxed rating:g",
    "book cover (medium)": "cover rating:q",
    "calligraphy pen (medium)": "calligraphy_brush rating:g",
    "illustrator (medium)": "adobe_illustrator rating:g",
    "theatre (medium)": "theater rating:g",
    "dipsacaceae": "flower rating:g",
    "lisianthus (flower)": "lisianthus rating:g",
    "marsh marigold": "marsh_marigold rating:s",
    "shaved pussy": "pussy -pubic_hair rating:q",
    "clothed masturbation": "masturbation_through_clothes rating:e",
    "cum on breast": "cum_on_breasts rating:e",
    "cock in thighhigh": "penis thighhighs rating:e",
    "moderate pubic hair": "female_pubic_hair rating:q",
    "fruit insertion": "food_insertion rating:e",
    "tamakericzx": "tamakeri rating:e",
}


def pick(query: str):
    posts = search_posts(query, limit=12)
    for post in posts:
        if post_blocked(post):
            continue
        return post
    return None


def main() -> None:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    gained = 0
    failed = []
    for tag in catalog["tags"]:
        if tag.get("image"):
            continue
        query = FALLBACKS.get(tag["key"])
        if not query:
            failed.append((tag["key"], "no-fallback"))
            continue
        try:
            post = pick(query)
            if not post and "necktie" in query:
                post = pick(query.replace("necktie", "neckwear"))
            if not post:
                failed.append((tag["key"], "no-safe-post"))
                continue
            tag["image"] = download_post_image(post)
            gained += 1
            print("ok", tag["key"], "->", query, flush=True)
        except Exception as exc:  # noqa: BLE001
            failed.append((tag["key"], str(exc)))
            print("fail", tag["key"], exc, flush=True)
        time.sleep(0.12)

    by_key = {tag["key"]: tag for tag in catalog["tags"]}
    for group in catalog["presets"]:
        for item in group["items"]:
            if item.get("previews"):
                continue
            previews = []
            if item["name"] == "星云天空":
                post = pick("nebula rating:g")
                if post:
                    previews.append(download_post_image(post))
            for tag_key in item.get("tags") or []:
                image = (by_key.get(tag_key) or {}).get("image")
                if image and image not in previews:
                    previews.append(image)
                if len(previews) >= 4:
                    break
            if previews:
                item["previews"] = previews

    catalog["stats"]["tagsWithImages"] = sum(1 for tag in catalog["tags"] if tag.get("image"))
    catalog["stats"]["images"] = len(list(IMAGES.rglob("*.webp")))
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    still = [tag["key"] for tag in catalog["tags"] if not tag.get("image")]
    print("gained", gained, "still", still, "failed", failed)


if __name__ == "__main__":
    main()
