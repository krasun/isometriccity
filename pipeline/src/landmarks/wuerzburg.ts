/**
 * Würzburg's hand-modelled landmarks (registries merged in landmarks.ts). The Rennweger Tor: Bavarian monument
 * D-6-63-000-448 (Wikidata Q41313246); its line, 14.6 m across the Rennweg at bearing 23°, is OSM way 1546929506.
 * It and its twin south of the corps de logis (OSM node Hofgarten-Tor) are stone archways (local knowledge; the
 * monument record's wrought-iron grilles are the Hofgarten's gates). Those, by Johann Georg Oegg, are pillar gates:
 * the Rennweg one at OSM node 57971964, the street one at the Hofgarten's south-west corner. Placed, turned and
 * spanned from the Bavarian DOP20 orthophoto.
 */
import type { Placed } from "../landmarks.ts";
import { beam, CLAD, lathe, type P2, type P3, type Piece, prism } from "./shapes.ts";

const SANDSTONE = [0.86, 0.79, 0.64], IRON = [0.16, 0.17, 0.18], GOLD = [0.86, 0.68, 0.3];

const pillarGate = (bearing: number, span: number, k = 1) => (c: P2, base: number): Piece[] => {
  const a = (bearing * Math.PI) / 180, u: P2 = [Math.sin(a), Math.cos(a)], v: P2 = [u[1], -u[0]];
  const at = (s: number, t: number): P2 => [c[0] + u[0] * s + v[0] * t, c[1] + u[1] * s + v[1] * t];
  const h = span / 2, box: P2[] = [at(-h - 2, -3), at(h + 2, -3), at(h + 2, 3), at(-h - 2, 3)];
  const mk = (rgb: number[], h: number): Piece => ({ roof: [], wall: [], footprint: box, height: h, base, look: { roof: rgb, wall: rgb, style: CLAD, bare: 3 } });
  const stone = mk(SANDSTONE, 9.5 * k), iron = mk(IRON, 7.5 * k), gold = mk(GOLD, 7.8 * k), w = h - 0.9;
  const square = (s: number, r: number) => [at(s - r, -r), at(s + r, -r), at(s + r, r), at(s - r, r)];
  for (const s of [-h + 0.9, h - 0.9]) {
    prism(stone, square(s, 0.95 * k), 0, 0.8 * k);
    prism(stone, square(s, 0.8 * k), 0.8 * k, 5.6 * k);
    prism(stone, square(s, 1.0 * k), 5.6 * k, 6.2 * k);
    lathe(stone, at(s, 0), ([[6.2, 0.7], [6.6, 0.55], [7.4, 0.6], [8.4, 0.4], [8.8, 0.45], [9.5, 0]] as Array<[number, number]>).map(([z, r]) => [z * k, r * k] as [number, number]), 10);
  }
  const p3 = (s: number, z: number): P3 => [...at(s, 0), z];
  const crest = (s: number) => (4.6 + 1.6 * Math.cos((s / (w + 0.1)) * (Math.PI / 2))) * k;
  for (let s = -w + 0.1; s <= w - 0.09; s += 0.7) beam(iron, p3(s, 0), p3(s, crest(s)), 0.09);
  for (const z of [0.35, 4.3]) beam(iron, p3(-w, z * k), p3(w, z * k), 0.12);
  for (let j = 0; j < 12; j++) { const s0 = -w + (2 * w * j) / 12, s1 = -w + (2 * w * (j + 1)) / 12; beam(iron, p3(s0, crest(s0)), p3(s1, crest(s1)), 0.14); }
  lathe(gold, at(0, 0), ([[6.2, 0.35], [6.9, 0.5], [7.5, 0.3], [7.8, 0]] as Array<[number, number]>).map(([z, r]) => [z * k, r] as [number, number]), 10);
  return [stone, iron, gold];
};

const archGate = (bearing: number, span: number) => (c: P2, base: number): Piece[] => {
  const a = (bearing * Math.PI) / 180, u: P2 = [Math.sin(a), Math.cos(a)], v: P2 = [u[1], -u[0]];
  const at = (s: number, t: number): P2 => [c[0] + u[0] * s + v[0] * t, c[1] + u[1] * s + v[1] * t];
  const h = span / 2, P = 1.8, r = h - P, spring = 4.2, top = spring + r + 1.6, d = 1.1;
  const box: P2[] = [at(-h - 1, -3), at(h + 1, -3), at(h + 1, 3), at(-h - 1, 3)];
  const stone: Piece = { roof: [], wall: [], footprint: box, height: top + 3, base, look: { roof: SANDSTONE, wall: SANDSTONE, style: CLAD, bare: 3 } };
  const rect = (s0: number, s1: number, t0: number, t1: number): P2[] => [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)];
  for (const s of [-1, 1]) {
    prism(stone, rect(s * h - (s > 0 ? P : 0), s * h + (s < 0 ? P : 0), -d, d), 0, top);
    prism(stone, rect(s * h - (s > 0 ? P + 0.2 : -0.2), s * h + (s < 0 ? P + 0.2 : -0.2), -d - 0.2, d + 0.2), top, top + 0.5);
    lathe(stone, at(s * (h - P / 2), 0), [[top + 0.5, 0.6], [top + 1.2, 0.5], [top + 1.6, 0.25], [top + 2.6, 0.35], [top + 3, 0]], 10);
  }
  for (let s = -r; s < r - 1e-6; s += 0.5) {
    const s1 = Math.min(r, s + 0.5), m = (s + s1) / 2;
    prism(stone, rect(s, s1, -d, d), spring + Math.sqrt(Math.max(0, r * r - m * m)), top);
  }
  prism(stone, rect(-h - 0.2, h + 0.2, -d - 0.2, d + 0.2), top, top + 0.5);
  return [stone];
};

export const PLACED: Placed[] = [
  { name: "Rennweger Tor (Oeggtor)", at: [49.7937047, 9.9385561], clear: 6, model: archGate(23.4, 14.6) },
  { name: "Hofgarten-Tor", at: [49.79215, 9.93775], clear: 6, model: archGate(49, 11.3) },
  { name: "Hofgarten gate on the Rennweg", at: [49.79335, 9.93984], clear: 4, model: pillarGate(108.7, 5, 0.75) },
  { name: "Hofgarten street gate", at: [49.79215, 9.93639], clear: 4, model: pillarGate(345, 7, 0.7) },
];
