#!/usr/bin/env python3
"""Retry unillustrated catalog items with stricter adult-only, no-school filters."""

from __future__ import annotations

import json
import time
from pathlib import Path

from fetch_missing_images import (
    CATALOG,
    IMAGES,
    danbooru_tag,
    download_post_image,
    post_blocked,
    search_posts,
)

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "data" / "image-retry-safe-report.json"

# Danbooru anonymous search allows at most two tags, so safety is enforced
# client-side in post_blocked() rather than with negative query tags.

OBJECT_ONLY = {
    "baby bottle",
    "okosama lunch",
    "classroom",
    "gym",
    "gym storeroom",
    "staff room",
    "running track",
    "paper child",
    "popsicle stick",
    "pringles",
    "georgia max coffee",
    "calpis",
}

SKIP_TAGS = {"sailor"}

FALLBACKS = {
    "costume switch": "alternate_costume",
    "aircraft carrier oni": "aircraft_carrier_oni",
    "akita neru": "akita_neru",
    "alastor (shakugan no shana)": "alastor_(shakugan_no_shana)",
    "alice margatroid": "alice_margatroid",
    "alphonse elric": "alphonse_elric",
    "middle finger": "middle_finger",
    "adjusting legwear": "adjusting_clothes",
    "carrying under arm": "carrying",
    "clothes lift": "clothes_lift",
    "holding panties": "holding_underwear",
    "holding underwear": "holding_underwear",
    "tying": "tying_hair",
    "hands on another's face": "hand_on_another's_cheek",
    "hands on own knees": "hands_on_own_knees",
    "double v": "double_v",
    "pinky swear": "pinky_swear",
    "pointing at viewer": "pointing_at_viewer",
    "shaka sign": "shaka_sign",
    "fig sign": "fig_sign",
    "shocker (gesture)": "shocker_(gesture)",
    "yokozuwari": "yokozuwari",
    "head tilt": "head_tilt",
    "butterfly sitting": "butterfly_sitting",
    "crawling": "crawling",
    "scorpion pose": "scorpion_pose",
    "split": "split",
    "pigeon pose": "pigeon_pose",
    "standing split": "standing_split",
    "bra removed": "bra_removed",
    "breast padding": "breast_padding",
    "puffy nipples": "puffy_nipples",
    "small nipples": "small_nipples",
    "arm under breasts": "arm_under_breasts",
    "flat chest grab": "flat_chest",
    "hand under shirt": "hand_under_clothes",
    "breast envy": "breast_envy",
    "pointy breasts": "pointy_breasts",
    "cinderella bust": "large_breasts",
    "rei no himo": "sarashi",
    "tawawa challenge": "tawawa_challenge",
    "sailor bikini": "sailor_bikini",
    "stile uniform": "maid",
    "volleyball uniform": "volleyball_uniform",
    "sepia dress": "brown_dress",
    "print dress": "print_dress",
    "tennis dress": "tennis_uniform",
    "upshirt": "shirt_lift",
    "turn pale": "pale_skin",
    "fang out": "fang",
    "cheek-to-cheek": "cheek-to-cheek",
    "covering mouth": "covering_mouth",
    "expressionless eyes": "empty_eyes",
    "wide eyed": "wide-eyed",
    "blush stickers": "blush_stickers",
    "disgust": "disgust",
    "pensive": "pensive",
    "crazy smile": "crazy_smile",
    "wavy mouth": "wavy_mouth",
    "3:": "3:",
    ":t": ":t",
    ";o": ";o",
    "(-3-)": "closed_eyes",
    "o_o": "o_o",
    "^_^": "^_^",
    "^o^": "^_^",
    "dot mouth": "dot_mouth",
    "mako eyes": "glowing_eyes",
    "quad drills": "twin_drills",
    "very long hair": "very_long_hair",
    "short twintails": "short_twintails",
    "bald girl": "bald",
    "pixie cut": "pixie_cut",
    "quin tails": "quin_tails",
    "heart hair ornament": "heart_hair_ornament",
    "red hairband": "red_hairband",
    "musical note hair ornament": "musical_note_hair_ornament",
    "bat hair ornament": "bat_hair_ornament",
    "wa lolita": "wa_lolita",
    "interracial": "interracial",
    "skirt": "skirt",
    "trefoil": "clover_hair_ornament",
    "checkered skirt": "checkered_skirt",
    "skirt suit": "skirt_suit",
    "neckerchief": "neckerchief",
    "pentacle": "pentagram",
    "necktie removed": "necktie_removed",
    "brown neckwear": "brown_necktie",
    "orange neckwear": "orange_necktie",
    "v-neck": "v-neck",
    "checkered neckwear": "checkered_necktie",
    "bad anatomy": "bad_anatomy",
    "stirrup legwear": "stirrup_legwear",
    "boots": "boots",
    "white legwear": "white_pantyhose",
    "uneven legwear": "uneven_legwear",
    "print legwear": "print_pantyhose",
    "ribbed legwear": "ribbed_thighhighs",
    "fur-trimmed legwear": "fur-trimmed_thighhighs",
    "two-tone legwear": "two-tone_legwear",
    "collared jacket": "collared_jacket",
    "cat cutout": "cat_cutout",
    "mall": "mall",
    "bread eating race": "bread_in_mouth",
    "japari bun": "japari_bun",
    "melon bread": "melon_bread",
    "arare": "arare_(food)",
    "senbei": "senbei",
    "black spaghetti": "spaghetti",
    "soumen": "somen",
    "rice on face": "rice",
    "marmalade": "marmalade",
    "cheese": "cheese",
    "baby bottle": "baby_bottle",
    "yogurt": "yogurt",
    "georgia max coffee": "coffee_can",
    "calpis": "calpis",
    "green tea": "green_tea",
    "orangette": "orange_peel",
    "corn dog": "corn_dog",
    "okosama lunch": "okosama_lunch",
    "narutomaki": "narutomaki",
    "omelet": "omelet",
    "ribs (food)": "ribs",
    "gunkanmaki": "gunkanmaki",
    "tofu": "tofu",
    "twice cooked pork": "twice-cooked_pork",
    "scrambled egg": "scrambled_egg",
    "kamaboko": "kamaboko",
    "turkey": "turkey_(food)",
    "anmitsu (dessert)": "anmitsu_(dessert)",
    "opera cake": "opera_cake",
    "tootsweets": "doughnut",
    "country ma'am": "cookie",
    "pocky": "pocky",
    "toppo": "toppo",
    "muffin": "muffin",
    "popsicle": "popsicle",
    "popsicle stick": "popsicle_stick",
    "pringles": "pringles",
    "umaibou": "umaibou",
    "red bean paste": "red_bean_paste",
    "peanut": "peanut",
    "pepper": "bell_pepper",
    "yellow pepper": "yellow_bell_pepper",
    "radish": "radish",
    "daikon": "daikon",
    "nori": "nori",
    "sweet potato": "sweet_potato",
    "messy room": "messy_room",
    "classroom": "classroom",
    "fitting room": "fitting_room",
    "gym": "gym",
    "gym storeroom": "gym_storeroom",
    "laboratory": "laboratory",
    "staff room": "staff_room",
    "rope bridge": "rope_bridge",
    "running track": "running_track",
    "username": "signature",
    "non-intimate covering": "bar_censor",
    "rounded corners": "border",
    "relationship graph": "chart",
    "fake scrollbar": "user_interface",
    "lineup": "lineup",
    "bloom": "bloom",
    "depth of field": "depth_of_field",
    "emphasis lines": "emphasis_lines",
    "multiple monochrome": "monochrome",
    "scanlines": "scanlines",
    "error": "error",
    "dvd cover": "cover",
    "fake screenshot": "fake_screenshot",
    "paper child": "paper",
    "multiple views": "multiple_views",
    "disc (medium)": "cd",
    "pastel color": "pastel_colors",
    "azalea": "azalea",
    "daisy": "daisy",
    "hydrangea": "hydrangea",
    "morning glory": "morning_glory",
    "pentas (flower)": "pentas",
    "potato flower": "potato_flower",
    "rhododendron": "rhododendron",
    "qingxin flower": "flower",
    "savannah": "savannah",
    "rain": "rain",
    "anus": "anus",
    "have to pee": "have_to_pee",
    "penis": "penis",
    "testicles": "testicles",
    "ejaculation": "ejaculation",
    "cum on hair": "cum_in_hair",
    "caught": "caught",
    "walk-in": "walk-in",
    "faceless male": "faceless_male",
    "artificial vagina": "artificial_vagina",
    "sex": "sex",
    "clothed sex": "clothed_sex",
    "happy sex": "happy_sex",
    "leg lock": "leg_lock",
    "missionary": "missionary",
    "girl on top": "girl_on_top",
    "gangbang": "gangbang",
    "perineum": "perineum",
    "urethra": "urethra",
    "crotch seam": "crotch_seam",
    "gaping": "gaping",
    "double handjob": "double_handjob",
    "penis grab": "penis_grab",
    "x-ray": "x-ray",
    "wooden horse": "wooden_horse",
    "anal beads": "anal_beads",
    "pillory": "pillory",
    "crotch rope": "crotch_rope",
    "futanari": "futanari",
    "incest": "incest",
    "bestiality": "bestiality",
    "voyeurism": "voyeurism",
    "rape": "rape",
}


def pick(query: str) -> dict | None:
    try:
        posts = search_posts(query, limit=20)
    except Exception:
        return None
    for post in posts:
        if post_blocked(post):
            continue
        return post
    return None


def queries_for(tag: dict) -> list[str]:
    key = tag["key"]
    mapped = FALLBACKS.get(key, danbooru_tag(key))
    restricted = bool(tag.get("restricted"))
    category = tag.get("categoryId") or ""
    object_only = key in OBJECT_ONLY or category.startswith("人文景观/食物") or category.startswith("人文景观/位置")
    queries = []
    if object_only:
        queries.extend(
            [
                f"{mapped} no_humans",
                f"{mapped} food_focus",
            ]
        )
        return queries
    if restricted:
        queries.extend(
            [
                f"{mapped} rating:e",
                f"{mapped} rating:q",
                mapped,
            ]
        )
    else:
        queries.extend(
            [
                f"{mapped} rating:g",
                f"{mapped} rating:s",
                f"{mapped} rating:q",
                f"{mapped} no_humans",
            ]
        )
    return queries


def pick_for_tag(tag: dict) -> dict | None:
    for query in queries_for(tag):
        post = pick(query)
        if post:
            if not tag.get("restricted") and post.get("rating") == "e":
                continue
            return post
        time.sleep(0.08)
    return None


def fill_models(catalog: dict) -> dict:
    gained = {"embeddings": 0, "hypernetworks": 0}
    skipped = {"embeddings": [], "hypernetworks": []}
    for kind in ("embeddings", "hypernetworks"):
        for model in catalog[kind]:
            if model.get("image"):
                continue
            prompt = (model.get("prompt") or model.get("name") or "").strip()
            name = (model.get("name") or "").strip()
            queries = []
            for raw in (prompt, name):
                token = danbooru_tag(raw.split("/")[0].split("@")[0])
                if token:
                    queries.append(token)
                    queries.append(f"{token} rating:s")
            post = None
            for query in queries:
                post = pick(query)
                if post:
                    break
                time.sleep(0.08)
            if not post:
                skipped[kind].append(model.get("name"))
                continue
            try:
                model["image"] = download_post_image(post)
                gained[kind] += 1
                print("model ok", kind, model.get("name"), flush=True)
            except Exception as exc:  # noqa: BLE001
                skipped[kind].append(f"{model.get('name')}:{exc}")
    return {"gained": gained, "skipped": skipped}


def main() -> None:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    missing = [tag for tag in catalog["tags"] if not tag.get("image") and tag["key"] not in SKIP_TAGS]
    print(f"retry safe {len(missing)}", flush=True)
    gained = 0
    failed = {}
    for i, tag in enumerate(missing, 1):
        post = pick_for_tag(tag)
        if not post:
            failed[tag["key"]] = "no-safe-post"
        else:
            try:
                tag["image"] = download_post_image(post)
                gained += 1
            except Exception as exc:  # noqa: BLE001
                failed[tag["key"]] = f"download-error:{exc}"
        if i % 5 == 0 or i == len(missing):
            print(f"retry {i}/{len(missing)} gained {gained} fail {len(failed)}", flush=True)
        time.sleep(0.1)

    model_report = fill_models(catalog)
    catalog["stats"]["tagsWithImages"] = sum(1 for tag in catalog["tags"] if tag.get("image"))
    catalog["stats"]["images"] = len(list(IMAGES.rglob("*.webp")))
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    still = [
        {"key": tag["key"], "name": tag["name"], "restricted": tag["restricted"], "reason": failed.get(tag["key"], "skipped" if tag["key"] in SKIP_TAGS else "unknown")}
        for tag in catalog["tags"]
        if not tag.get("image")
    ]
    report = {
        "retryGained": gained,
        "stillMissing": still,
        "failed": failed,
        "models": model_report,
        "tagsWithImages": catalog["stats"]["tagsWithImages"],
        "tagsWithoutImages": len(still),
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in report if k not in ("stillMissing", "failed")}, ensure_ascii=False), flush=True)
    print("still", len(still), flush=True)
    for row in still:
        print(" ", row["key"], row["reason"], flush=True)


if __name__ == "__main__":
    main()
