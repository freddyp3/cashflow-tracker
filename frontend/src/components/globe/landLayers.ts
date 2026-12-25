/** Thickness of the lowest layer, as a fraction of the globe's radius. */
const BASE = 0.016;
/** Extra height per metre of elevation. True to scale is 1 / 6 371 000, so this is 70x exaggerated. */
const PER_METRE = 70 / 6_371_000;

/** Lowland to peaks. */
const TOPS = ['#fdb833', '#fba31c', '#f78d0c', '#ef7606', '#e06002'];
const SIDES = ['#e08e0b', '#dc7f08', '#d56d05', '#c95a04', '#b84a02'];

type Ring = [number, number][];

/** One sheet of the land: everything above `metres`. From scripts/build-land-relief.py. */
export interface LandLayer {
  metres: number;
  geometry: { type: 'MultiPolygon'; coordinates: Ring[][] };
}

export async function loadLandLayers(): Promise<LandLayer[]> {
  const res = await fetch('/data/land-layers.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Altitude of a layer's top, as a fraction of the globe's radius. */
export function layerAltitude(metres: number): number {
  return BASE + metres * PER_METRE;
}

export const layerColors = (index: number) => ({ top: TOPS[index], side: SIDES[index] });

function insideRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const covers = (layer: LandLayer, lng: number, lat: number) =>
  layer.geometry.coordinates.some(
    ([outer, ...holes]) => insideRing(lng, lat, outer) && !holes.some((hole) => insideRing(lng, lat, hole)),
  );

/** Room a marker needs around it, in degrees, so it isn't half buried by the step beside it. */
const CLEARANCE = 0.7;

/** Altitude for a marker to stand on: the highest layer under or right beside it, or 0 at sea. */
export function groundAt(layers: LandLayer[], lat: number, lng: number): number {
  for (const layer of [...layers].reverse()) {
    for (const dLat of [0, -CLEARANCE, CLEARANCE]) {
      for (const dLng of [0, -CLEARANCE, CLEARANCE]) {
        if (covers(layer, lng + dLng, lat + dLat)) return layerAltitude(layer.metres);
      }
    }
  }
  return 0;
}
