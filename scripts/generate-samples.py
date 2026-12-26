#!/usr/bin/env python3
"""Generate simple sample preview PNGs without third-party libraries."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "seed" / "images"


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, width: int, height: int, pixels: list[tuple[int, int, int]]) -> None:
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for x in range(width):
            r, g, b = pixels[y * width + x]
            raw.extend((r, g, b))
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def lerp(a: int, b: int, t: float) -> int:
    return int(a + (b - a) * t)


def mix(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t))


def gradient(width: int, height: int, top: tuple[int, int, int], bottom: tuple[int, int, int], accent: tuple[int, int, int]) -> list[tuple[int, int, int]]:
    pixels: list[tuple[int, int, int]] = []
    cx, cy = width * 0.62, height * 0.38
    radius = min(width, height) * 0.28
    for y in range(height):
        for x in range(width):
            t = y / max(height - 1, 1)
            color = mix(top, bottom, t)
            dx, dy = x - cx, y - cy
            dist = (dx * dx + dy * dy) ** 0.5
            if dist < radius:
                glow = 1 - dist / radius
                color = mix(color, accent, glow * 0.55)
            pixels.append(color)
    return pixels


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    specs = {
        "quality.png": ((48, 36, 92), (18, 16, 38), (232, 196, 104)),
        "girl.png": ((92, 48, 86), (28, 18, 42), (244, 164, 196)),
        "cinematic.png": ((28, 42, 68), (10, 14, 24), (120, 176, 220)),
        "cyberpunk.png": ((42, 16, 64), (8, 8, 22), (80, 240, 220)),
        "anime.png": ((64, 84, 140), (24, 28, 52), (255, 214, 120)),
        "negative.png": ((64, 28, 28), (18, 12, 12), (220, 96, 96)),
        "portrait.png": ((72, 56, 48), (22, 18, 16), (236, 196, 156)),
        "landscape.png": ((36, 84, 92), (12, 28, 36), (164, 220, 176)),
    }
    width, height = 480, 320
    for name, colors in specs.items():
        write_png(OUT / name, width, height, gradient(width, height, *colors))
    print(f"wrote {len(specs)} images to {OUT}")


if __name__ == "__main__":
    main()
