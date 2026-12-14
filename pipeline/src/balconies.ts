import { box, frame, hash, type Tri } from "./townprops.ts";
import type { P2 } from "./landmarks/shapes.ts";

export interface Block { footprint: P2[]; base: number; height: number }

const FLOOR = 3, MIN_HEIGHT = 8.5, MIN_AREA = 90, MIN_WALL = 7, BAY = 3.6, DEPTH = 1.3, WIDTH = 2.5;
const SLAB = [0.84, 0.82, 0.77], RAIL = [0.36, 0.38, 0.4];

const signedArea = (r: P2[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** Balcony stacks on the open walls of blocks of flats (three storeys or more): a slab and a railing per floor. */
export function balconies(blocks: Block[], tri: Tri, built: (x: number, y: number) => boolean): number {
  let count = 0;
  for (const b of blocks) {
    const area = signedArea(b.footprint), floors = Math.min(6, Math.floor((b.height - 1) / FLOOR));
    if (b.height < MIN_HEIGHT || Math.abs(area) < MIN_AREA || floors < 2) continue;
    const ring = b.footprint, out = area > 0 ? 1 : -1;
    for (let i = 0; i < ring.length; i++) {
      const [a, c] = [ring[i], ring[(i + 1) % ring.length]], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < MIN_WALL) continue;
      const ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L, nx = uy * out, ny = -ux * out;
      const mid: P2 = [(a[0] + c[0]) / 2 + nx * (DEPTH + 1), (a[1] + c[1]) / 2 + ny * (DEPTH + 1)];
      if (built(mid[0], mid[1])) continue;
      const bays = Math.floor((L - 2) / BAY), heading = Math.atan2(uy, ux), seed = Math.round(a[0] * 7 + a[1] * 13);
      for (let k = 0; k < bays; k++) {
        if (hash(seed, k) < 0.45) continue;
        const f = 1 + k * BAY + (BAY - WIDTH) / 2, P = frame(a[0], a[1], b.base, heading), s0 = out > 0 ? -DEPTH : 0, s1 = out > 0 ? 0 : DEPTH;
        for (let floor = 1; floor <= floors; floor++) {
          if (floor > 1 && hash(seed + floor, k) < 0.15) continue;
          const z = floor * FLOOR + 0.2;
          box(tri, P, f, f + WIDTH, s0, s1, z - 0.18, z, SLAB);
          box(tri, P, f, f + WIDTH, out > 0 ? s0 : s1 - 0.05, out > 0 ? s0 + 0.05 : s1, z, z + 0.95, RAIL);
          count++;
        }
      }
    }
  }
  return count;
}
