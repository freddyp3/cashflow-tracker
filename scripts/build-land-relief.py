#!/usr/bin/env python3
"""Builds frontend/public/data/land-layers.json, the globe's layered land.

    pip install pillow numpy contourpy shapely
    python3 scripts/build-land-relief.py <tiles-dir>

Outlines: Natural Earth 110m (scripts/data/countries-110m.json). Elevation:
the public Terrain Tiles dataset (https://registry.opendata.aws/terrain-tiles/),
zoom 4, saved in <tiles-dir> as <x>-<y>.png from
https://s3.amazonaws.com/elevation-tiles-prod/terrarium/4/<x>/<y>.png

Output: like a paper-cut relief map, one layer for all land and one for the land
above each of LEVELS, as [{"metres": m, "geometry": GeoJSON MultiPolygon}].
Outlines are smoothed and specks dropped so the shapes stay bold.
"""
import json
import sys
from pathlib import Path

import contourpy
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import MultiPolygon, Polygon, mapping

ROOT = Path(__file__).resolve().parent.parent
LEVELS = [700, 1700, 3000, 4300]
WIDTH, HEIGHT = 1080, 540
OVERSAMPLE = 4
TILES = 16
MERCATOR = TILES * 256
BOUNDS = Polygon([(-180, -89.5), (180, -89.5), (180, 89.5), (-180, 89.5)])
MAX_LAT = 85.05  # Web Mercator limit


def blur(line, sigma):
    """Gaussian blur; the result is shorter by the kernel's reach at each end."""
    n = int(3 * sigma) + 1
    kernel = np.exp(-(np.arange(-n, n + 1) ** 2) / (2 * sigma**2))
    return np.convolve(line, kernel / kernel.sum(), "valid")


def smooth(grid, sigma):
    """Gaussian blur of even size on the ground: wider in longitude towards the poles."""
    out = np.empty_like(grid)
    for i, row in enumerate(grid):
        stretch = 1 / max(0.12, np.cos(np.radians(90 - (i + 0.5) * 180 / HEIGHT)))
        n = int(3 * sigma * stretch) + 1
        out[i] = blur(np.pad(row, n, mode="wrap"), sigma * stretch)
    n = int(3 * sigma) + 1
    return np.apply_along_axis(lambda col: blur(np.pad(col, n, mode="edge"), sigma), 0, out)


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
    return blocks(fine).mean(axis=(1, 3))


def outline(grid, level, min_area, tolerance):
    """The area where grid > level, as polygons in degrees."""
    lng = -180 + (np.arange(WIDTH + 2) - 0.5) * 360 / WIDTH
    lat = 90 - (np.arange(HEIGHT) + 0.5) * 180 / HEIGHT
    wrapped = np.pad(grid, ((0, 0), (1, 1)), mode="wrap")
    generator = contourpy.contour_generator(lng, lat, wrapped, fill_type=contourpy.FillType.OuterOffset)
    shapes = []
    for points, offsets in zip(*generator.filled(level, np.inf)):
        rings = [points[i:j] for i, j in zip(offsets[:-1], offsets[1:])]
        shape = Polygon(rings[0], [r for r in rings[1:] if Polygon(r).area > min_area]).buffer(0)
        shape = shape.intersection(BOUNDS).simplify(tolerance)
        for part in getattr(shape, "geoms", [shape]):
            # Degrees shrink towards the poles; compare true sizes.
            if part.geom_type == "Polygon" and not part.is_empty and part.area * np.cos(np.radians(part.centroid.y)) > min_area:
                shapes.append(part)
    return MultiPolygon(shapes)


def main():
    share = smooth(land_share(), 1.1)
    metres = smooth(elevation(Path(sys.argv[1])) * (share > 0.5), 2.2)
    layers = [(0, outline(share, 0.5, 0.6, 0.06))] + [(m, outline(metres, m, 4, 0.08)) for m in LEVELS]
    data = json.dumps([{"metres": m, "geometry": mapping(g)} for m, g in layers], separators=(",", ":"))
    data = json.dumps(json.loads(data, parse_float=lambda x: round(float(x), 2)), separators=(",", ":"))
    path = ROOT / "frontend/public/data/land-layers.json"
    path.write_text(data + "\n")
    print(", ".join(f"{m} m: {len(g.geoms)} shapes" for m, g in layers), f"{len(data) // 1024} KB")


if __name__ == "__main__":
    main()
