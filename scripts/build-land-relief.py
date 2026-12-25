#!/usr/bin/env python3
"""Builds frontend/public/data/land-relief.png, the globe's raised land.

    pip install pillow numpy
    python3 scripts/build-land-relief.py <tiles-dir>

Outlines: Natural Earth 110m (scripts/data/countries-110m.json). Elevation:
the public Terrain Tiles dataset (https://registry.opendata.aws/terrain-tiles/),
zoom 4, saved in <tiles-dir> as <x>-<y>.png from
https://s3.amazonaws.com/elevation-tiles-prod/terrarium/4/<x>/<y>.png

Output: an equirectangular map, a third of a degree per pixel, north at the top
and 180°W at the left. Red is how much of the area is land (128 = the
coastline), lightly smoothed. Green and blue are the high and low byte of the
elevation in steps of 10 m, taken near the top of each area's terrain rather
than its average so that ridges and peaks survive.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
WIDTH, HEIGHT = 1080, 540
OVERSAMPLE = 4
TILES = 16
MERCATOR = TILES * 256
MAX_LAT = 85.05  # Web Mercator limit


def smooth(grid, sigma):
    """Gaussian blur that wraps around the antimeridian."""
    n = int(3 * sigma) + 1
    kernel = np.exp(-(np.arange(-n, n + 1) ** 2) / (2 * sigma**2))
    kernel /= kernel.sum()
    wide = np.pad(np.pad(grid, ((0, 0), (n, n)), mode="wrap"), ((n, n), (0, 0)), mode="edge")
    rows = np.apply_along_axis(np.convolve, 1, wide, kernel, "valid")
    return np.apply_along_axis(np.convolve, 0, rows, kernel, "valid")


def blocks(grid):
    return grid.reshape(HEIGHT, OVERSAMPLE, WIDTH, OVERSAMPLE)


def land_share():
    scale = WIDTH * OVERSAMPLE / 360
    image = Image.new("L", (WIDTH * OVERSAMPLE, HEIGHT * OVERSAMPLE))
    draw = ImageDraw.Draw(image)
    for feature in json.loads((ROOT / "scripts/data/countries-110m.json").read_text())["features"]:
        geometry = feature["geometry"]
        polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
        for outer, *_ in polygons:  # holes are other countries; no 110m lake is cut out
            draw.polygon([((lng + 180) * scale, (90 - lat) * scale) for lng, lat in outer], fill=1)
    return blocks(np.asarray(image, dtype=float)).mean(axis=(1, 3))


def elevation(tiles):
    grid = np.zeros((MERCATOR, MERCATOR))
    for x in range(TILES):
        for y in range(TILES):
            r, g, b = np.moveaxis(np.asarray(Image.open(tiles / f"{x}-{y}.png").convert("RGB"), dtype=float), 2, 0)
            grid[y * 256:(y + 1) * 256, x * 256:(x + 1) * 256] = r * 256 + g + b / 256 - 32768
    lat = np.radians(np.clip(90 - (np.arange(HEIGHT * OVERSAMPLE) + 0.5) * 180 / (HEIGHT * OVERSAMPLE), -MAX_LAT, MAX_LAT))
    rows = (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / np.pi) / 2 * MERCATOR
    cols = (np.arange(WIDTH * OVERSAMPLE) + 0.5) / (WIDTH * OVERSAMPLE) * MERCATOR
    # Sea floor and land below sea level sit at sea level.
    fine = np.maximum(grid, 0)[np.clip(rows.astype(int), 0, MERCATOR - 1)[:, None], cols.astype(int)]
    return np.percentile(blocks(fine), 85, axis=(1, 3))


def main():
    share = smooth(land_share(), 1.3) * 255
    steps = (elevation(Path(sys.argv[1])) / 10).round().astype(int)
    steps[share < 64] = 0  # open sea: nothing is drawn there
    pixels = np.stack([share.round().clip(0, 255), steps >> 8, steps & 255], axis=2).astype(np.uint8)
    path = ROOT / "frontend/public/data/land-relief.png"
    Image.fromarray(pixels).save(path, optimize=True)
    print(f"highest {steps.max() * 10} m, {path.stat().st_size // 1024} KB -> {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
