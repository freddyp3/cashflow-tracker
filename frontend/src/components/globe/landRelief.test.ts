import { Vector3 } from 'three';
import { buildLand, groundAt, landAltitude, type LandRelief } from './landRelief';

/** 36×18 map (10° squares) of sea, with land painted on by the callback: [share of land, elevation step]. */
function map(paint: (lat: number, lng: number) => [number, number] | null): LandRelief {
  const [width, height] = [36, 18];
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const [share, step] = paint(85 - row * 10, col * 10 - 175) ?? [0, 0];
      pixels.set([share, step >> 8, step & 255, 255], (row * width + col) * 4);
    }
  }
  return { width, height, pixels };
}

describe('land relief', () => {
  it('raises sea-level land above the ocean, and higher ground further, in proportion', () => {
    expect(landAltitude(0)).toBeGreaterThan(0);
    expect(landAltitude(4000) - landAltitude(2000)).toBeCloseTo(landAltitude(2000) - landAltitude(0));
  });

  it('finds the ground height at a place, and sea level away from land', () => {
    const relief = map((lat, lng) => (lng > 0 && lng < 60 && lat > 0 ? [255, 300] : null)); // 300 steps = 3000 m
    expect(groundAt(relief, 35, 25)).toBeCloseTo(landAltitude(3000));
    expect(groundAt(relief, -45, -120)).toBe(0);
  });

  it('stands a coastal marker clear of the higher ground next to it', () => {
    const relief = map((_, lng) => (lng > 0 && lng < 60 ? [255, 0] : null));
    expect(groundAt(relief, 0, -5)).toBeCloseTo(landAltitude(0));
  });

  it('places land in three-globe coordinates and draws only squares that touch land', () => {
    const relief = map((lat, lng) => (lat === 5 && lng === 5 ? [255, 0] : null));
    const { geometry } = buildLand(relief);
    expect(geometry.index!.count).toBe(4 * 6);

    const position = geometry.getAttribute('position');
    const top = new Vector3();
    let peak = 0;
    for (let i = 0; i < position.count; i++) {
      const p = new Vector3().fromBufferAttribute(position, i);
      if (p.length() > peak) { peak = p.length(); top.copy(p); }
    }
    expect(peak).toBeCloseTo(100 * (1 + landAltitude(0)));
    // three-globe puts lat 0, lng 0 on +z and east on +x.
    expect(top.z).toBeGreaterThan(95);
    expect(top.x).toBeGreaterThan(0);
    expect(top.y).toBeGreaterThan(0);
  });
});
