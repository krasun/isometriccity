import { CLAD, face, type P2, type P3, type Piece } from "./landmarks/shapes.ts";

type Way = { type: string; geometry?: Array<{ lat: number; lon: number }>; tags?: Record<string, string> };
const DARK = [0.2, 0.19, 0.18], STONE = [0.78, 0.74, 0.66];
const WIDTH: Record<string, number> = { service: 3.2, residential: 3.6, living_street: 3.2, pedestrian: 3, footway: 2.4, path: 2.4, steps: 2.2 };

function cross(a: P2, b: P2, c: P2, d: P2): P2 | null {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}

function archRing(c: P2, along: P2, w: number, spring: number, off: P2, z0: number): P3[] {
  const pts: P3[] = [];
  const at = (s: number, z: number): P3 => [c[0] + along[0] * s + off[0], c[1] + along[1] * s + off[1], z0 + z];
  pts.push(at(-w / 2, 0), at(w / 2, 0));
  for (let k = 0; k <= 8; k++) { const a = (Math.PI * k) / 8; pts.push(at((w / 2) * Math.cos(a), spring + (w / 2) * Math.sin(a))); }
  return pts;
}

export function passages(ways: Way[], toEnu: (lon: number, lat: number) => P2, ground: (x: number, y: number) => number,
  buildings: Array<{ footprint: P2[] }>, inside: (p: P2, ring: P2[]) => boolean): Piece[] {
  const out: Piece[] = [];
  for (const w of ways) {
    const t = w.tags ?? {};
    if (w.type !== "way" || t.tunnel !== "building_passage" || !t.highway || !(w.geometry?.length! >= 2)) continue;
    const line = w.geometry!.map((q) => toEnu(q.lon, q.lat));
    const width = Number(String(t.width ?? "").replace(",", ".")) || WIDTH[t.highway] || 2.6;
    const spring = Math.max(1.8, 4.2 - width / 2);
    for (const b of buildings) {
      const f = b.footprint;
      for (let i = 0; i < f.length; i++) {
        const A = f[i], B = f[(i + 1) % f.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        if (L < width) continue;
        for (let j = 1; j < line.length; j++) {
          const c = cross(line[j - 1], line[j], A, B);
          if (!c) continue;
          const along: P2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
          let n: P2 = [along[1], -along[0]];
          if (inside([c[0] + n[0] * 0.5, c[1] + n[1] * 0.5], f)) n = [-n[0], -n[1]];
          const z0 = ground(c[0], c[1]), back: P3 = [c[0] - n[0] * 2, c[1] - n[1] * 2, z0 + 1];
          const look = (rgb: number[]) => ({ roof: rgb, wall: rgb, style: CLAD, bare: 3 as const });
          const piece = (rgb: number[]): Piece => ({ roof: [], wall: [], footprint: [[c[0] - 4, c[1] - 4], [c[0] + 4, c[1] - 4], [c[0] + 4, c[1] + 4], [c[0] - 4, c[1] + 4]], height: spring + width, base: z0, look: look(rgb) });
          const frame = piece(STONE), hole = piece(DARK);
          face(frame, archRing(c, along, width + 0.9, spring, [n[0] * 0.06, n[1] * 0.06], 0), [back[0], back[1], 1]);
          face(hole, archRing(c, along, width, spring, [n[0] * 0.1, n[1] * 0.1], 0), [back[0], back[1], 1]);
          out.push(frame, hole);
        }
      }
    }
  }
  return out;
}
