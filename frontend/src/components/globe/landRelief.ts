import { BufferAttribute, BufferGeometry, Color, Mesh, MeshLambertMaterial, Vector3 } from 'three';

/** Radius three-globe draws the sphere at; altitudes are fractions of it. */
const GLOBE_RADIUS = 100;

/** How far even sea-level land stands out, so every continent has an edge. */
const PLINTH = 0.014;
/** Height per metre of elevation. True to scale is 1 / 6 371 000, so this is 70x exaggerated. */
const PER_METRE = 70 / 6_371_000;
const METRES_PER_STEP = 10;

const LOWLAND = new Color('#fbab18');
const HIGHLAND = new Color('#dc6803');
const HIGHLAND_METRES = 4500;

/** Decoded public/data/land-relief.png; see scripts/build-land-relief.py. */
export interface LandRelief {
  width: number;
  height: number;
  /** RGBA rows from the north pole down, starting at 180°W: red = share of land, green and blue = elevation (high, low byte). */
  pixels: Uint8ClampedArray;
}

export async function loadLandRelief(): Promise<LandRelief> {
  const res = await fetch('/data/land-relief.png');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const image = await createImageBitmap(await res.blob());
  const { width, height } = image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas is not available');
  context.drawImage(image, 0, 0);
  return { width, height, pixels: context.getImageData(0, 0, width, height).data };
}

/** Altitude of the land's surface at an elevation, as a fraction of the globe's radius. */
export function landAltitude(metres: number): number {
  return PLINTH + metres * PER_METRE;
}

const metresAt = ({ pixels }: LandRelief, i: number) =>
  (pixels[i * 4 + 1] * 256 + pixels[i * 4 + 2]) * METRES_PER_STEP;

/** Altitude of the drawn surface at a grid point; below zero is sea. */
function surfaceAt(relief: LandRelief, i: number): number {
  const share = relief.pixels[i * 4] / 255;
  // Crosses zero at the coastline and levels off just inland: a rounded cliff.
  const rise = Math.max(-0.5, Math.min(1, (share - 0.5) * 3));
  return rise * landAltitude(metresAt(relief, i));
}

/**
 * Altitude a marker needs to stand clear of the ground: the highest surface
 * within two thirds of a degree, so a port isn't buried in the cliff beside it. Zero at sea,
 * where islands too small for the map are.
 */
export function groundAt(relief: LandRelief, lat: number, lng: number): number {
  const { width, height } = relief;
  const row = Math.floor(((90 - lat) / 180) * height);
  const col = Math.floor(((lng + 180) / 360) * width);
  let highest = 0;
  for (let r = Math.max(0, row - 2); r <= Math.min(height - 1, row + 2); r++) {
    for (let c = col - 2; c <= col + 2; c++) {
      highest = Math.max(highest, surfaceAt(relief, r * width + ((c + width) % width)));
    }
  }
  return highest;
}

/** Unit vector in three-globe's coordinate system. */
function direction(lat: number, lng: number, out: Vector3): Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  return out.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
}

/**
 * The land as one sculpted surface, raised by its real elevation (exaggerated).
 * Sea dips just below the ocean sphere, which hides it and trims the coastline.
 */
export function buildLand(relief: LandRelief): Mesh<BufferGeometry, MeshLambertMaterial> {
  const { width, height } = relief;
  const positions = new Float32Array(width * height * 3);
  const colors = new Float32Array(width * height * 3);
  const isLand = new Uint8Array(width * height);
  const point = new Vector3();
  const color = new Color();

  for (let i = 0; i < width * height; i++) {
    const metres = metresAt(relief, i);
    const altitude = surfaceAt(relief, i);
    const lat = 90 - ((Math.floor(i / width) + 0.5) * 180) / height;
    const lng = (((i % width) + 0.5) * 360) / width - 180;
    direction(lat, lng, point).multiplyScalar(GLOBE_RADIUS * (1 + altitude)).toArray(positions, i * 3);
    color.lerpColors(LOWLAND, HIGHLAND, Math.min(1, metres / HIGHLAND_METRES)).toArray(colors, i * 3);
    isLand[i] = altitude > 0 ? 1 : 0;
  }

  // Two triangles per grid square, skipping open sea.
  const index: number[] = [];
  for (let row = 0; row < height - 1; row++) {
    for (let col = 0; col < width; col++) {
      const a = row * width + col;
      const b = row * width + ((col + 1) % width);
      const c = a + width;
      const d = b + width;
      if (isLand[a] || isLand[b] || isLand[c] || isLand[d]) index.push(a, c, b, b, c, d);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.raycast = () => {}; // never block hovering the cities
  return mesh;
}
