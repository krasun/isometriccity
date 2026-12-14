/**
 * A seaside town's props (preset townProps), placed from the ground features and osm-town.json (ENU):
 * boats moored along the pontoons, lido umbrellas in rows on the beaches, limestone blocks packed over the
 * scogliere, benches in the parks, market stalls, terraces of fans on the grandstands,
 * shop fronts with awnings on the facades, signs, flags and ambulances at public buildings.
 *
 * Models are triangles in one colour each (`Tri`); `PieceSink` gathers them into one piece per 100 m cell and colour.
 */
import { CLAD, type P2, type Piece } from "./landmarks/shapes.ts";

/** Tree kind (5th value of a crown) the renderer draws as a palm (page/trees.ts). */
export const PALM = 1000;
export type V3 = [number, number, number];
export type Tri = (a: V3, b: V3, c: V3, color: number[]) => void;
type Feature = { k: string; r?: P2[][]; l?: P2[]; w?: number };
type Tags = Record<string, string>;

/** Triangles into pieces: level faces looking up as roof, the rest as wall in both windings (any side may show). */
export class PieceSink {
  private cells = new Map<string, Piece & { top: number }>();
  constructor(private ground: (x: number, y: number) => number) {}
  tri: Tri = (a, b, c, color) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz);
    if (L < 1e-9) return;
    const p = this.cell(a, color);
    p.top = Math.max(p.top, a[2], b[2], c[2]);
    if (nz / L > 0.97) { p.roof.push(...a, ...b, ...c); return; }
    if (nz / L < -0.97) return; // undersides never show
    const v = (q: V3) => [q[0], q[1], q[2], Math.hypot(q[0] - a[0], q[1] - a[1]), q[2] - p.base];
    p.wall.push(...v(a), ...v(b), ...v(c), ...v(a), ...v(c), ...v(b));
  };
  private cell(a: V3, color: number[]) {
    const cx = Math.floor(a[0] / 100), cy = Math.floor(a[1] / 100), key = `${cx}_${cy}|${color.map((v) => v.toFixed(3))}`;
    let p = this.cells.get(key);
    if (!p) {
      const x = cx * 100, y = cy * 100, base = this.ground(x + 50, y + 50) - 40;
      p = { roof: [], wall: [], footprint: [[x, y], [x + 100, y], [x + 100, y + 100], [x, y + 100]], height: 0, base, top: base, look: { roof: color, wall: color, style: CLAD, bare: 3 } };
      this.cells.set(key, p);
    }
    return p;
  }
  pieces(): Piece[] {
    return [...this.cells.values()].map(({ top, ...p }) => ({ ...p, height: top - p.base }));
  }
}

// ---- model helpers ------------------------------------------------------------------------------------------
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const WHITE = rgb("#f6f4ef"), GLASS = rgb("#3a4a58"), METAL = rgb("#8a8f96");

/** Local frame at (x, y), ground z0, turned by `heading` (rad, ENU): (forward, side, up) → ENU. */
export function frame(x: number, y: number, z0: number, heading: number) {
  const fx = Math.cos(heading), fy = Math.sin(heading);
  return (f: number, s: number, h: number): V3 => [x + fx * f - fy * s, y + fy * f + fx * s, z0 + h];
}
export type Frame = ReturnType<typeof frame>;

/** A hexahedron from 8 corners (bottom 0–3, top 4–7, counter-clockwise from above). */
export function hexa(tri: Tri, c: V3[], color: number[]) {
  const q = (a: number, b: number, d: number, e: number) => { tri(c[a], c[b], c[d], color); tri(c[a], c[d], c[e], color); };
  q(4, 5, 6, 7); q(0, 3, 2, 1); q(0, 1, 5, 4); q(1, 2, 6, 5); q(2, 3, 7, 6); q(3, 0, 4, 7);
}
/** Box over forward [f0, f1], side [s0, s1], height [h0, h1]; the top narrowed by tf, ts. */
export function box(tri: Tri, P: Frame, f0: number, f1: number, s0: number, s1: number, h0: number, h1: number, color: number[], tf = 0, ts = 0) {
  hexa(tri, [P(f0, s0, h0), P(f1, s0, h0), P(f1, s1, h0), P(f0, s1, h0), P(f0 + tf, s0 + ts, h1), P(f1 - tf, s0 + ts, h1), P(f1 - tf, s1 - ts, h1), P(f0 + tf, s1 - ts, h1)], color);
}
/** Octagonal prism or cone: radius r0 at h0 to r1 at h1, faces in turn in `colors`. */
export function cone(tri: Tri, P: Frame, r0: number, r1: number, h0: number, h1: number, colors: number[][], cap = true) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, col = colors[i % colors.length];
    const A0 = P(Math.cos(a) * r0, Math.sin(a) * r0, h0), B0 = P(Math.cos(b) * r0, Math.sin(b) * r0, h0);
    const A1 = P(Math.cos(a) * r1, Math.sin(a) * r1, h1), B1 = P(Math.cos(b) * r1, Math.sin(b) * r1, h1);
    if (r1 > 0) { tri(A0, B0, B1, col); tri(A0, B1, A1, col); } else tri(A0, B0, A1, col);
    if (cap && r1 > 0) tri(P(0, 0, h1), A1, B1, col);
  }
}
/** An irregular block about `w` wide and `h` tall: corners jittered by `seed` (`spread`), the top scaled by `taper`. */
export function boulder(tri: Tri, P: Frame, w: number, h: number, color: number[], seed: number, spread = 0.6, taper = 0.65) {
  const j = (k: number) => 1 - spread / 2 + spread * (Math.abs(Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1);
  const r = w / 2, c: V3[] = [];
  for (let k = 0; k < 8; k++) {
    const top = k >= 4, q = k % 4, f = (q === 0 || q === 3 ? -r : r) * j(k), s = (q < 2 ? -r : r) * j(k + 8);
    c.push(P(top ? f * taper : f, top ? s * taper : s, top ? h * j(k + 16) : 0));
  }
  hexa(tri, c, color);
}

// ---- the props ----------------------------------------------------------------------------------------------
const HULLS = ["#ffffff", "#f4f1ea", "#2f6f9f", "#ffffff", "#b8432f", "#ffffff", "#3d7a4a", "#1f3a5a"].map(rgb);
const LIDOS = [["#ffffff", "#2f6f9f"], ["#ffffff", "#e0533d"], ["#f2c94c", "#ffffff"], ["#3d9a6a", "#ffffff"], ["#1f3a5a", "#ffffff"], ["#e88ca0", "#ffffff"]].map((p) => p.map(rgb));
/** shop awning, sign by trade: 0 food, 1 shop, 2 pharmacy, 3 bank, 4 café and bar, 5 ice cream */
const SHOPS = [["#c8453a", "#f1ede4"], ["#3d8a55", "#f1ede4"], ["#2fa84f", "#ffffff"], ["#2f5f9f", "#e9eef4"], ["#7a4a2f", "#f2e6c9"], ["#e88ca0", "#ffffff"]].map((p) => p.map(rgb));
/** civic sign board, mark: 0 hospital, 1 school, 2 police, 3 town hall and courts, 4 post, 5 station, 6 culture */
const CIVIC = [["#ffffff", "#d62828"], ["#2f5f9f", "#ffffff"], ["#1f2f5a", "#ffffff"], ["#d8cba8", "#8a6a2f"], ["#f2c21b", "#1f3f9a"], ["#ffffff", "#c8453a"], ["#7a2f3a", "#f2e6c9"]].map((p) => p.map(rgb));

function boat(tri: Tri, x: number, y: number, z: number, heading: number, L: number, k: number) {
  const W = Math.max(2.2, L * 0.34), H = frame(x, y, z, heading);
  hexa(tri, [H(-L / 2, -W / 2 * 0.8, -0.3), H(L / 2, -0.15, -0.3), H(L / 2, 0.15, -0.3), H(-L / 2, W / 2 * 0.8, -0.3),
    H(-L / 2, -W / 2, 0.9), H(L / 2, -0.2, 1.1), H(L / 2, 0.2, 1.1), H(-L / 2, W / 2, 0.9)], HULLS[k % HULLS.length]);
  box(tri, H, -L * 0.25, L * 0.12, -W * 0.3, W * 0.3, 0.9, 1.9, WHITE, 0.15, 0.1);
  box(tri, H, L * 0.04, L * 0.12, -W * 0.28, W * 0.28, 1.25, 1.85, GLASS);
  if (L > 11) box(tri, H, -0.08, 0.08, -0.08, 0.08, 0.9, L * 1.25, METAL);
}
function umbrella(tri: Tri, P: Frame, k: number) {
  const [c1, c2] = LIDOS[k % LIDOS.length];
  box(tri, P, -0.05, 0.05, -0.05, 0.05, 0, 2.2, WHITE);
  cone(tri, P, 1.35, 0, 2.05, 2.55, [c1, c2], false);
  cone(tri, P, 1.35, 1.25, 1.95, 2.05, [c1, c2], false);
}
/** a slide, two swings and a play hut round (x, y) */
export function playKit(tri: Tri, ground: (x: number, y: number) => number, x: number, y: number, a: number) {
  const at = (dx: number, dy: number, h: number) => frame(x + dx, y + dy, ground(x + dx, y + dy), h);
  const S = at(0, 0, a), posts = rgb("#2f6f9f"), chute = rgb("#e0533d");
  box(tri, S, -0.7, 0.7, -0.7, 0.7, 0, 1.6, rgb("#d9a23a"));
  cone(tri, S, 1.05, 0, 2.3, 3.0, [posts], false);
  for (const [f, s] of [[-0.65, -0.65], [0.65, -0.65], [0.65, 0.65], [-0.65, 0.65]]) box(tri, S, f - 0.07, f + 0.07, s - 0.07, s + 0.07, 1.6, 2.35, posts);
  hexa(tri, [S(0.7, -0.35, 1.5), S(3.8, -0.35, 0.15), S(3.8, 0.35, 0.15), S(0.7, 0.35, 1.5), S(0.7, -0.35, 1.62), S(3.8, -0.35, 0.27), S(3.8, 0.35, 0.27), S(0.7, 0.35, 1.62)], chute);
  for (const [d, turn] of [[8, 0], [-7, 1.2]]) {
    const W = at(Math.cos(a) * d, Math.sin(a) * d, a + turn), frameC = rgb("#3d7a4a"), seat = rgb("#e0533d");
    for (const s of [-1.7, 1.7]) for (const f of [-0.6, 0.6]) box(tri, W, f - 0.07, f + 0.07, s - 0.07, s + 0.07, 0, 2.3, frameC);
    box(tri, W, -0.08, 0.08, -1.8, 1.8, 2.25, 2.4, frameC);
    for (const s of [-0.8, 0.8]) box(tri, W, -0.25, 0.25, s - 0.25, s + 0.25, 0.5, 0.58, seat);
  }
  const C = at(-Math.sin(a) * 7, Math.cos(a) * 7, a);
  box(tri, C, -1.1, 1.1, -1.1, 1.1, 0, 1.4, rgb("#f2c94c"));
  cone(tri, C, 1.5, 0, 1.4, 2.4, [rgb("#c0392b")], false);
}
function grandstand(tri: Tri, P: Frame, L: number, D: number) {
  const rows = Math.max(3, Math.floor(D / 0.85)), concrete = rgb("#c9c4ba");
  const fans = ["#2f5f9f", "#ffffff", "#2f5f9f", "#f2f2f0", "#c0392b", "#e2b94b", "#1f2a36"].map(rgb);
  for (let k = 0; k < rows; k++) {
    const f1 = D / 2 - k * 0.85, f0 = f1 - 0.85, h = (k + 1) * 0.45;
    box(tri, P, f0, f1, -L / 2, L / 2, 0, h, concrete);
    for (let s = -L / 2 + 0.4; s < L / 2 - 0.3; s += 0.62) {
      const r = Math.abs(Math.sin(s * 12.9898 + k * 78.233) * 43758.5453) % 1;
      if (r <= 0.7) box(tri, P, f0 + 0.2, f0 + 0.6, s - 0.2, s + 0.2, h, h + 0.8, fans[Math.floor(r * 10) % fans.length]);
    }
  }
  const top = rows * 0.45 + 3.2, back = D / 2 - rows * 0.85;
  box(tri, P, back, back + D * 0.6, -L / 2 - 0.5, L / 2 + 0.5, top, top + 0.3, rgb("#e9e6df"));
  for (const s of [-L / 2, -L / 6, L / 6, L / 2]) box(tri, P, back + 0.1, back + 0.4, s - 0.15, s + 0.15, rows * 0.45, top, METAL);
}
function shopFront(tri: Tri, P: Frame, trade: number, width: number) {
  const w = Math.max(1.6, Math.min(width, 4.5)) / 2, [cloth, sign] = SHOPS[trade % SHOPS.length];
  box(tri, P, 0, 0.06, -w * 0.85, w * 0.85, 0.15, 2.4, GLASS);
  box(tri, P, 0, 1.3, -w, w, 2.62, 2.72, cloth);
  box(tri, P, 1.24, 1.32, -w, w, 2.35, 2.62, cloth);
  box(tri, P, 0, 0.1, -w * 0.7, w * 0.7, 2.95, 3.5, sign);
  if (trade === 2) { // the pharmacy's green cross sticking out of the wall
    box(tri, P, 0.1, 0.9, -0.06, 0.06, 3.0, 3.6, rgb("#2fa84f"));
    box(tri, P, 0.3, 0.7, -0.06, 0.06, 2.8, 3.8, rgb("#2fa84f"));
  }
}
function civicSign(tri: Tri, P: Frame, kind: number, width: number) {
  const w = Math.max(1.5, Math.min(width, 5)) / 2, [board, mark] = CIVIC[kind % CIVIC.length];
  box(tri, P, 0, 0.12, -w, w, 3.2, 4.0, board);
  if (kind === 0) { box(tri, P, 0.12, 0.16, -0.12, 0.12, 3.3, 3.9, mark); box(tri, P, 0.12, 0.16, -0.3, 0.3, 3.48, 3.72, mark); }
  else box(tri, P, 0.12, 0.15, -w * 0.8, w * 0.8, 3.5, 3.7, mark);
}
/** a flagpole: `eu` the European flag, else `colours` as vertical bands */
function flag(tri: Tri, P: Frame, eu: boolean, colours: string[]) {
  cone(tri, P, 0.06, 0.04, 0, 6.5, [METAL], false);
  if (eu) box(tri, P, -0.02, 0.02, 0.05, 1.55, 5.4, 6.4, rgb("#1f3f9a"));
  else colours.forEach((c, k) => box(tri, P, -0.02, 0.02, 0.05 + k * 0.5, 0.55 + k * 0.5, 5.4, 6.4, rgb(c)));
}
function ambulance(tri: Tri, P: Frame) {
  box(tri, P, -2.6, 2.6, -1.0, 1.0, 0.3, 2.4, WHITE);
  box(tri, P, -2.6, 2.6, -1.02, 1.02, 1.0, 1.3, rgb("#f08a24"));
  box(tri, P, 1.9, 2.55, -0.9, 0.9, 1.4, 2.1, GLASS);
  box(tri, P, 1.2, 1.8, -0.6, 0.6, 2.4, 2.55, rgb("#2f6fd8"));
}

// ---- placement ----------------------------------------------------------------------------------------------
/** Deterministic noise in [0, 1) from integers: the same layout on every run. */
export const hash = (a: number, b: number) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
export function inside([x, y]: P2, r: P2[]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
const insideAll = (p: P2, rings: P2[][]) => rings.filter((r) => inside(p, r)).length % 2 === 1;
const area = (r: P2[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const centroid = (r: P2[]): P2 => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
/** direction of a ring's longest edge (rows of stalls and umbrellas run along it) */
export function longestEdge(r: P2[]) {
  let a = 0, best = 0;
  for (let i = 1; i < r.length; i++) { const d = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); if (d > best) { best = d; a = Math.atan2(r[i][1] - r[i - 1][1], r[i][0] - r[i - 1][0]); } }
  return a;
}
/** points of a grid at angle `a` (spacing du along, dv across) inside the rings and the box [x0, y0, x1, y1] */
export function grid(rings: P2[][], a: number, du: number, dv: number, fn: (p: P2, i: number, j: number) => void,
  box = [-Infinity, -Infinity, Infinity, Infinity]) {
  const pts = rings[0], [cx, cy] = centroid(pts), span = Math.max(...pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy)));
  const [ux, uy, vx, vy] = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)];
  for (let j = Math.floor(-span / dv); j * dv <= span; j++) for (let i = Math.floor(-span / du); i * du <= span; i++) {
    const p: P2 = [cx + ux * i * du + vx * j * dv, cy + uy * i * du + vy * j * dv];
    if (p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3] && insideAll(p, rings)) fn(p, i, j);
  }
}
/** nearest segment of `lines` within `reach` (closed rings: their edges too), on a 25 m grid */
function segmentGrid(lines: P2[][], closed: boolean) {
  const CELL = 25, cells = new Map<string, Array<[P2, P2, number]>>();
  lines.forEach((l, id) => {
    for (let i = 0; i < (closed ? l.length : l.length - 1); i++) {
      const a = l[i], b = l[(i + 1) % l.length];
      for (let gx = Math.floor(Math.min(a[0], b[0]) / CELL); gx <= Math.floor(Math.max(a[0], b[0]) / CELL); gx++)
        for (let gy = Math.floor(Math.min(a[1], b[1]) / CELL); gy <= Math.floor(Math.max(a[1], b[1]) / CELL); gy++)
          (cells.get(`${gx}_${gy}`) ?? cells.set(`${gx}_${gy}`, []).get(`${gx}_${gy}`)!).push([a, b, id]);
    }
  });
  return (p: P2, reach: number) => {
    let best: { a: P2; b: P2; id: number; t: number; d: number } | null = null;
    const r = Math.ceil(reach / CELL);
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++)
      for (const [a, b, id] of cells.get(`${Math.floor(p[0] / CELL) + dx}_${Math.floor(p[1] / CELL) + dy}`) ?? []) {
        const ex = b[0] - a[0], ey = b[1] - a[1], L = ex * ex + ey * ey || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / L));
        const d = Math.hypot(p[0] - a[0] - t * ex, p[1] - a[1] - t * ey);
        if (d <= reach && (!best || d < best.d)) best = { a, b, id, t, d };
      }
    return best;
  };
}
/** counter-clockwise rings: the right of each edge is outside; `outward` the heading out of the wall a→b */
const ccw = (r: P2[]) => (area(r) > 0 ? r : r.slice().reverse());
const outward = (a: P2, b: P2) => Math.atan2(-(b[0] - a[0]), b[1] - a[1]);

function trade(t: Tags): number | null {
  if (t.amenity === "pharmacy") return 2;
  if (t.amenity === "bank") return 3;
  if (/^(cafe|bar|pub)$/.test(t.amenity ?? "")) return 4;
  if (t.amenity === "ice_cream" || t.shop === "ice_cream" || t.shop === "pastry") return 5;
  if (t.amenity === "restaurant" || t.amenity === "fast_food") return 0;
  return t.shop ? 1 : null;
}
type CivicKind = 0 | 1 | 2 | 3 | 4 | 5 | 6;
function civicKind(t: Tags): CivicKind | null {
  if (t.amenity === "hospital" || t.healthcare === "hospital") return 0;
  if (/^(school|kindergarten|college|university)$/.test(t.amenity ?? "")) return 1;
  if (t.amenity === "police") return 2;
  if (t.amenity === "townhall" || t.amenity === "courthouse" || t.office === "government") return 3;
  if (t.amenity === "post_office") return 4;
  if (t.building === "train_station" || t.railway === "station") return 5;
  if (/^(theatre|library|arts_centre)$/.test(t.amenity ?? "") || t.tourism === "museum") return 6;
  return null;
}

export interface TownContext {
  feats: Feature[];
  /** OSM elements of osm-town.json (`out geom`) */
  town: Array<{ type: string; lat?: number; lon?: number; geometry?: Array<{ lat: number; lon: number }>; center?: { lat: number; lon: number }; tags?: Tags }>;
  /** building footprints (ENU) */
  buildings: P2[][];
  built: (x: number, y: number) => boolean;
  ground: (x: number, y: number) => number;
  toEnu: (lon: number, lat: number) => P2;
  /** the area's extent (ENU x0, y0, x1, y1): props only inside */
  box: [number, number, number, number];
  /** extra quays boats moor along (ENU start, end): a breakwater mapped only as coastline */
  quays?: Array<[P2, P2]>;
  /** a market square on market day (ENU ring), its car bays left free (centre and radius) */
  market?: { ring: P2[]; free: [number, number, number] };
  /** the flag next to the European one at public buildings (vertical bands, hoist first) */
  flagColours: string[];
  /** a stadium point (ENU): the stand nearest its pitch gets a twin on the opposite side */
  stadium?: P2;
  /** where that twin stand's centre goes (default: opposite the mapped one) */
  standTwin?: P2;
}

/** The town's props as triangles into `tri`; returns counts per kind and the grandstand outlines (their buildings go). */
export function townProps(c: TownContext, tri: Tri): { counts: Record<string, number>; stands: P2[][] } {
  const counts: Record<string, number> = {}, n = (k: string) => { counts[k] = (counts[k] ?? 0) + 1; };
  const inBox = (p: P2) => p[0] >= c.box[0] && p[0] <= c.box[2] && p[1] >= c.box[1] && p[1] <= c.box[3];
  const sea = c.feats.filter((f) => f.k === "sea" && f.r).map((f) => f.r!);
  const wet = (p: P2) => sea.some((r) => insideAll(p, r));
  // marina: boats moored stern-to along both sides of every pontoon; quays only on their water side
  const quays: Feature[] = (c.quays ?? []).map(([a, b]) => ({ k: "pier", l: [a, b], w: 0 }));
  for (const f of [...c.feats, ...quays]) if (f.k === "pier" && f.l) for (let s = 1; s < f.l.length; s++) {
    const [a, b] = [f.l[s - 1], f.l[s]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (let d = 6; d < L - 3; d += 4.2) for (const side of [-1, 1]) {
      const len = 6 + hash(Math.round(d * 10), side + s * 11) * 8, off = (f.w ?? 3) / 2 + len / 2 + 0.6;
      const p: P2 = [a[0] + ux * d - uy * off * side, a[1] + uy * d + ux * off * side];
      if (!inBox(p) || !wet(p) || hash(Math.round(d), side * 31 + s) > 0.85) continue; // a few free berths
      boat(tri, p[0], p[1], Math.max(0, c.ground(p[0], p[1])), Math.atan2(ux * side, -uy * side), len, Math.floor(hash(Math.round(d * 3), s) * 8));
      n("boat");
    }
  }
  // lidos: umbrellas in rows parallel to the shore, 18–60 m back from the water, one colour per stretch
  const shore = sea.flatMap((rs) => rs.flatMap((r) => r.filter((_, i) => i % 2 === 0)));
  const nearSea = (p: P2) => shore.reduce((best, q) => Math.min(best, Math.hypot(q[0] - p[0], q[1] - p[1])), Infinity);
  const rocky = c.feats.filter((f) => f.k === "rocks" && f.r).map((f) => f.r!);
  for (const f of c.feats) if (f.k === "sand" && f.r) grid(f.r, longestEdge(f.r[0]), 4.5, 4.5, (p, i) => {
    const d = nearSea(p), stretch = Math.floor(i / 14); // a lido every ~60 m, free beach between some
    if (d < 18 || d > 60 || hash(stretch, 5) < 0.3 || c.built(p[0], p[1]) || rocky.some((r) => insideAll(p, r))) return;
    umbrella(tri, frame(p[0], p[1], c.ground(p[0], p[1]), 0), Math.floor(hash(stretch, 9) * 6));
    n("umbrella");
  }, c.box);
  // parks: benches on the lawns; not in a nature park (> 20 ha)
  for (const f of c.feats) if (f.k === "park" && f.r && Math.abs(area(f.r[0])) < 200_000) grid(f.r, 0.3, 17, 17, (p, i, j) => {
    const h = hash(i * 13, j * 7 + Math.round(p[0]));
    if (c.built(p[0], p[1])) return;
    if (h < 0.45) {
      const P = frame(p[0], p[1], c.ground(p[0], p[1]), hash(i, j) * Math.PI), wood = rgb("#8a5a35");
      box(tri, P, -0.9, 0.9, -0.25, 0.25, 0.42, 0.5, wood);
      box(tri, P, -0.9, 0.9, -0.3, -0.22, 0.5, 0.95, wood);
      for (const fw of [-0.75, 0.75]) box(tri, P, fw - 0.05, fw + 0.05, -0.25, 0.25, 0, 0.42, METAL);
      n("park bench");
    }
  }, c.box);
  // market day: rows of stalls (5 m along, 9 m across: aisles between), its car bays free
  if (c.market) {
    const { ring, free: [px, py, pr] } = c.market, a = longestEdge(ring);
    grid([ring], a, 5, 9, (p, i, j) => {
      if (c.built(p[0], p[1]) || Math.hypot(p[0] - px, p[1] - py) < pr + 4 || hash(i * 7, j * 13) > 0.85) return;
      const P = frame(p[0], p[1], c.ground(p[0], p[1]), a), cloth = ["#c8453a", "#2f6fa8", "#3d8a55", "#e0b23c", "#f1ede4", "#d9732f"].map(rgb)[Math.floor(hash(i, j * 5) * 6)];
      box(tri, P, -1.8, 1.8, -1.1, 1.1, 0, 0.9, rgb("#8a6a4a"));
      box(tri, P, -1.7, 1.7, -1, 1, 0.9, 1.1, ["#e05a3d", "#f2c94c", "#7fb069"].map(rgb)[Math.floor(hash(j * 3, i) * 3)]);
      for (const [fx, sd] of [[-2, -1.4], [2, -1.4], [-2, 1.4], [2, 1.4]]) box(tri, P, fx - 0.04, fx + 0.04, sd - 0.04, sd + 0.04, 0, 2.3, METAL);
      box(tri, P, -2.1, 2.1, -1.6, 1.6, 2.3, 2.75, cloth, 0, 1.5);
      n("market stall");
    }, c.box);
  }
  // scogliere: big near-cubic limestone blocks packed edge to edge, half sunk
  for (const r of rocky) grid(r, longestEdge(r[0]), 2.4, 2.4, (p, i, j) => {
    const h = hash(i * 7 + 3, j * 11 + Math.round(p[0])), s = (26 + hash(i, j * 3) * 8) / 10;
    if (c.built(p[0], p[1])) return;
    const x = p[0] + (h - 0.5) * 0.4, y = p[1] + (hash(j, i) - 0.5) * 0.4, tint = ["#d6cfbf", "#c4bba7", "#b8ae99", "#ddd6c8"].map(rgb)[Math.floor(h * 4)];
    boulder(tri, frame(x, y, Math.max(0, c.ground(x, y)) - s * 0.3, longestEdge(r[0]) + (h - 0.5) * 0.5), s, s * 0.85, tint, Math.round(x * 7 + y * 13), 0.25, 0.9);
    n("scogliera block");
  }, c.box);
  // grandstands (OSM building=grandstand): terraces facing the nearest pitch, full of fans
  const ringOf = (el: TownContext["town"][number]) => (el.geometry ?? []).map((q) => c.toEnu(q.lon, q.lat));
  const pitches = c.feats.filter((f) => f.k === "pitch" && f.r).map((f) => centroid(f.r![0]));
  const stands = c.town.filter((el) => el.tags?.building === "grandstand" && (el.geometry?.length ?? 0) >= 4).map(ringOf);
  if (c.stadium) {
    const [sx, sy] = c.stadium, centre = [...pitches].sort((p, q) => Math.hypot(p[0] - sx, p[1] - sy) - Math.hypot(q[0] - sx, q[1] - sy))[0];
    const host = stands.filter((q) => Math.hypot(centroid(q)[0] - centre[0], centroid(q)[1] - centre[1]) < 120)[0];
    if (host) {
      const mirrored = host.map((p): P2 => [2 * centre[0] - p[0], 2 * centre[1] - p[1]]), at = centroid(mirrored), to = c.standTwin ?? at;
      stands.push(mirrored.map((p): P2 => [p[0] + to[0] - at[0], p[1] + to[1] - at[1]]));
    }
  }
  for (const r of stands.filter((q) => inBox(centroid(q)))) {
    const a = longestEdge(r), [cx, cy] = centroid(r), len = Math.max(...r.map((p) => Math.abs((p[0] - cx) * Math.cos(a) + (p[1] - cy) * Math.sin(a)))) * 2;
    const depth = 2 * Math.max(...r.map((p) => Math.abs(-(p[0] - cx) * Math.sin(a) + (p[1] - cy) * Math.cos(a))));
    const pitch = [...pitches].sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy))[0] ?? [cx, cy + 1];
    const across = a + Math.PI / 2, toward = Math.cos(across) * (pitch[0] - cx) + Math.sin(across) * (pitch[1] - cy) > 0 ? across : across + Math.PI;
    grandstand(tri, frame(cx, cy, c.ground(cx, cy), toward), len, Math.max(6, depth));
    n("grandstand");
  }
  // shop fronts on the nearest facade (within 15 m, 3.5 m apart along a wall)
  const facade = segmentGrid(c.buildings.map(ccw), true), placed: Array<[number, P2]> = [];
  const pointOf = (el: TownContext["town"][number]): P2 | null => {
    if (el.type === "node") return c.toEnu(el.lon!, el.lat!);
    const g = el.geometry;
    return g?.length ? centroid(g.map((q) => c.toEnu(q.lon, q.lat))) : null;
  };
  for (const el of c.town) {
    const k = trade(el.tags ?? {}), p = el.type === "node" ? pointOf(el) : null;
    if (k === null || !p || !inBox(p)) continue;
    const f = facade(p, 15);
    if (!f) continue;
    const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), ux = (f.b[0] - f.a[0]) / len, uy = (f.b[1] - f.a[1]) / len;
    let t = f.t * len;
    for (const [id, q] of placed) if (id === f.id && Math.hypot(q[0] - (f.a[0] + ux * t), q[1] - (f.a[1] + uy * t)) < 3.5) t += 3.5;
    if (len < 2 || t > len - 0.8) continue;
    t = Math.max(0.8, t);
    const at: P2 = [f.a[0] + ux * t, f.a[1] + uy * t];
    placed.push([f.id, at]);
    shopFront(tri, frame(at[0], at[1], c.ground(at[0], at[1]), outward(f.a, f.b)), k, Math.min(4, len - 1));
    n("shop front");
  }
  // public buildings: a sign over the facade nearest a road, flags at schools, police and town hall, ambulances
  const roadLines = c.feats.filter((f) => f.l && ["street", "lane", "highway", "dirtroad"].includes(f.k)).map((f) => f.l!);
  const road = segmentGrid(roadLines, false), done = new Set<number>();
  for (const el of c.town) {
    const kind = civicKind(el.tags ?? {}), p = pointOf(el);
    if (kind === null || !p || !inBox(p)) continue;
    const site = el.type === "node" ? [[p[0] - 15, p[1] - 15], [p[0] + 15, p[1] - 15], [p[0] + 15, p[1] + 15], [p[0] - 15, p[1] + 15]] as P2[] : ringOf(el);
    let main = -1, best = 0;
    c.buildings.forEach((b, i) => { const a = Math.abs(area(b)); if (a > best && inside(centroid(b), site)) { best = a; main = i; } });
    if (main < 0 || done.has(main)) continue;
    done.add(main);
    const r = ccw(c.buildings[main]);
    let entrance: { a: P2; b: P2; d: number } | null = null;
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 4) return;
      const near = road([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 60), d = near ? near.d : Infinity;
      if (!entrance || d < entrance.d) entrance = { a, b, d };
    });
    if (!entrance) continue;
    const { a, b } = entrance as { a: P2; b: P2 }, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, h = outward(a, b);
    const at = (along: number, out: number): P2 => [(a[0] + b[0]) / 2 + ux * along + uy * out, (a[1] + b[1]) / 2 + uy * along - ux * out];
    const put = (q: P2, heading: number) => frame(q[0], q[1], c.ground(q[0], q[1]), heading);
    civicSign(tri, put(at(0, 0.03), h), kind, Math.min(5, len * 0.5));
    n("civic sign");
    if (kind === 1 || kind === 2 || kind === 3) {
      flag(tri, put(at(-1.2, 2.5), h), false, c.flagColours); flag(tri, put(at(1.2, 2.5), h), true, []);
      n("flagpole"); n("flagpole");
    }
    if (kind === 0) for (const s of [-3.2, 3.2]) { ambulance(tri, put(at(s, 7), Math.atan2(uy, ux))); n("ambulance"); }
  }
  return { counts, stands };
}

/** Distance from p to the segment a–b. */
export function segDist(p: P2, a: P2, b: P2) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
}

/**
 * A curved roof over `ring` (ENU), along its longest side: walls from `z0` to `eaves` (posts only when `open`),
 * a barrel vault rising `rise` m above them.
 */
export function vault(ring: P2[], z0: number, eaves: number, rise: number, open: boolean, wall: number[], roof: number[]): Piece[] {
  let a = 0, best = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d > best) { best = d; a = Math.atan2(q[1] - p[1], q[0] - p[0]); }
  }
  const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], us = ring.map((p) => p[0] * u[0] + p[1] * u[1]), vs = ring.map((p) => p[0] * v[0] + p[1] * v[1]);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const c: P2 = [((u0 + u1) / 2) * u[0] + ((v0 + v1) / 2) * v[0], ((u0 + u1) / 2) * u[1] + ((v0 + v1) / 2) * v[1]];
  const L = (u1 - u0) / 2, W = (v1 - v0) / 2, sink = new PieceSink(() => z0), P = frame(c[0], c[1], z0, a), h = eaves - z0;
  if (open) for (const f of [-L, -L / 3, L / 3, L]) for (const s of [-W, W]) box(sink.tri, P, f - 0.2, f + 0.2, s - 0.2, s + 0.2, 0, h, METAL);
  else box(sink.tri, P, -L, L, -W, W, 0, h, wall);
  const N = 12, arc = (k: number): [number, number] => { const t = Math.PI * (k / N); return [-Math.cos(t) * W, h + Math.sin(t) * rise]; };
  for (let k = 0; k < N; k++) {
    const [s0, z0k] = arc(k), [s1, z1k] = arc(k + 1);
    sink.tri(P(-L, s0, z0k), P(L, s0, z0k), P(L, s1, z1k), roof); sink.tri(P(-L, s0, z0k), P(L, s1, z1k), P(-L, s1, z1k), roof);
    sink.tri(P(-L, 0, h), P(-L, s0, z0k), P(-L, s1, z1k), open ? roof : wall); sink.tri(P(L, 0, h), P(L, s1, z1k), P(L, s0, z0k), open ? roof : wall);
  }
  return sink.pieces();
}
