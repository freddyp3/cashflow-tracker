#!/usr/bin/env python3
"""Builds frontend/public/data/land-relief.png, the globe's raised land.

    pip install pillow numpy
    python3 scripts/build-land-relief.py <tiles-dir>

Outlines: Natural Earth 110m (scripts/data/countries-110m.json). Elevation:
the public Terrain Tiles dataset (https://registry.opendata.aws/terrain-tiles/),
zoom 3, saved in <tiles-dir> as <x>-<y>.png from
https://s3.amazonaws.com/elevation-tiles-prod/terrarium/3/<x>/<y>.png

Output: an equirectangular map, half a degree per pixel, north at the top and
180°W at the left. Red is how much of the area is land (128 = the coastline);
green is elevation in steps of 25 m. Both are lightly smoothed.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
WIDTH, HEIGHT = 720, 360
OVERSAMPLE = 4
MERCATOR = 8 * 256
MAX_LAT = 85.05  # Web Mercator limit


def smooth(grid, sigma):
    """Gaussian blur that wraps around the antimeridian."""
    n = int(3 * sigma) + 1
    kernel = np.exp(-(np.arange(-n, n + 1) ** 2) / (2 * sigma**2))
    kernel /= kernel.sum()
    wide = np.pad(np.pad(grid, ((0, 0), (n, n)), mode="wrap"), ((n, n), (0, 0)), mode="edge")
    rows = np.apply_along_axis(np.convolve, 1, wide, kernel, "valid")
    return np.apply_along_axis(np.convolve, 0, rows, kernel, "valid")


def shrink(grid):
    return grid.reshape(HEIGHT, OVERSAMPLE, WIDTH, OVERSAMPLE).mean(axis=(1, 3))


def land_share():
    scale = WIDTH * OVERSAMPLE / 360
    image = Image.new("L", (WIDTH * OVERSAMPLE, HEIGHT * OVERSAMPLE))
    draw = ImageDraw.Draw(image)
    for feature in json.loads((ROOT / "scripts/data/countries-110m.json").read_text())["features"]:
        geometry = feature["geometry"]
        polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
        for outer, *_ in polygons:  # holes are other countries; no 110m lake is cut out
            draw.polygon([((lng + 180) * scale, (90 - lat) * scale) for lng, lat in outer], fill=1)
    return shrink(np.asarray(image, dtype=float))


def elevation(tiles):
    grid = np.zeros((MERCATOR, MERCATOR))
    for x in range(8):
        for y in range(8):
            r, g, b = np.moveaxis(np.asarray(Image.open(tiles / f"{x}-{y}.png").convert("RGB"), dtype=float), 2, 0)
            grid[y * 256:(y + 1) * 256, x * 256:(x + 1) * 256] = r * 256 + g + b / 256 - 32768
    lat = np.radians(np.clip(90 - (np.arange(HEIGHT * OVERSAMPLE) + 0.5) * 180 / (HEIGHT * OVERSAMPLE), -MAX_LAT, MAX_LAT))
    rows = (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / np.pi) / 2 * MERCATOR
    cols = (np.arange(WIDTH * OVERSAMPLE) + 0.5) / (WIDTH * OVERSAMPLE) * MERCATOR
    # Sea floor and land below sea level sit at sea level.
    return shrink(np.maximum(grid, 0)[np.clip(rows.astype(int), 0, MERCATOR - 1)[:, None], cols.astype(int)])


def main():
    red = smooth(land_share(), 1.2) * 255
    green = smooth(elevation(Path(sys.argv[1])), 0.8) / 25
    pixels = np.stack([red, green, np.zeros_like(red)], axis=2).round().clip(0, 255).astype(np.uint8)
    path = ROOT / "frontend/public/data/land-relief.png"
    Image.fromarray(pixels).save(path, optimize=True)
    print(f"highest {green.max() * 25:.0f} m, {path.stat().st_size // 1024} KB -> {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
