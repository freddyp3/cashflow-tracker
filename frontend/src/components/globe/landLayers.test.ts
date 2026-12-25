/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { groundAt, layerAltitude, layerColors, type LandLayer } from './landLayers';

const layers: LandLayer[] = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/data/land-layers.json'), 'utf8'),
);

describe('land layers', () => {
  it('stack from sea level up, each with its own colours', () => {
    expect(layers[0].metres).toBe(0);
    layers.slice(1).forEach((l, i) => expect(l.metres).toBeGreaterThan(layers[i].metres));
    layers.forEach((_, i) => expect(layerColors(i).top).toBeDefined());
  });

  it.each([
    ['Tibetan Plateau, 5000 m', 33, 88, 4300],
    ['Altiplano, 3900 m', -18, -68, 3000],
    ['Greenland ice cap, 3200 m', 73, -40, 3000],
    ['Netherlands', 52.3, 5.5, 0],
    ['Amazon basin', -4, -62, 0],
  ])('puts %s on the right layer', (_, lat, lng, metres) => {
    expect(groundAt(layers, lat, lng)).toBe(layerAltitude(metres));
  });

  it('stands coastal cities on the land beside them, and mid-ocean places at sea level', () => {
    expect(groundAt(layers, 25.76, -80.19)).toBe(layerAltitude(0)); // Miami
    expect(groundAt(layers, 30, -40)).toBe(0);
  });

  it('leaves holes out of a layer', () => {
    const square = (r: number): [number, number][] => [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]];
    const ring: LandLayer = { metres: 0, geometry: { type: 'MultiPolygon', coordinates: [[square(20), square(10)]] } };
    expect(groundAt([ring], 0, 0)).toBe(0);
    expect(groundAt([ring], 0, 15)).toBe(layerAltitude(0));
  });
});
