/**
 * Industrial yards (preset industrialYards): what stands on the concrete round factories and warehouses, as AI
 * repaints of Stuttgart's estates draw it, but tidy: lorries backed onto the halls' long walls with room to manoeuvre
 * in front, a forklift by each run of doors, and blocks of stock (loaded pallets, mesh cages, racks, pipes, cable drums,
 * skips) spread over the free concrete within REACH m of the halls, with aisles between them, every block square to the
 * nearest hall.
 *
 * One plan per OSM industrial polygon for the whole area (scene.ts), so every tile draws the same yard. Free space
 * is a 1 m grid: inside the polygon and at least CLEAR m from buildings, roads, paths, rails, fences, tree crowns and
 * every area the ground paints over the concrete (car parks, lawns, …). The renderer draws each item as a sprite
 * from style/textures/yard-sprites.png in the heading nearest to its own (page/renderer.ts).
 */
import { type Piece, prism } from "./landmarks/shapes.ts";
type P2 = [number, number];
/** the ground features (ground/features.json) the plan needs: areas `r` (rings) and lines `l` (width `w`) */
export type YardFeature = { k: string; r?: P2[][]; l?: P2[]; w?: number };
/** x, y (ENU m), heading (deg, ccw from east: the item's front), kind (YARD_KINDS) */
export type YardItem = [number, number, number, number];

/** the last, "dock", is a loading door on a hall wall (geometry from dockPieces, guide lines on the ground), not a sprite */
export const YARD_KINDS = ["lorry", "boxtruck", "pallets", "rack", "skip", "forklift", "gitterbox", "pipes", "drums", "dock",
  // farm fields (preset crops, src/fields.ts; sprites in style/textures/field-sprites.png)
  "combine", "tractortrailer", "vinetractor", "tractorbaler", "bale", "silage", "squarebales", "hut"] as const;
/** the first kind drawn from the field sheet */
export const FIELD_KIND0 = 10;
const K = Object.fromEntries(YARD_KINDS.map((k, i) => [k, i])) as Record<(typeof YARD_KINDS)[number], number>;
/** length (along the heading), width, height (m) as the sprites are drawn: vehicles true size, yard stock and the
 *  forklift 1.6× (they read as stock at the map's scale, and the forklift must match the stock) */
export const YARD_SIZES: number[][] = [[16.5, 2.55, 4], [8.1, 2.5, 3.6], [5.92, 2.64, 2.4], [12.8, 1.92, 6.4], [6.4, 2.88, 2.4], [5.44, 1.76, 3.7], [1.98, 1.34, 3.1], [9.6, 2.56, 1.45], [5.76, 1.6, 2.56], [0.4, 3.4, 4.6],
  // farm: machines true size, bales and the stack 1.3× (they must read among the swaths at the map's scale)
  [9.2, 7.6, 4.1], [13, 2.5, 3], [3.4, 1.4, 2.3], [7.6, 2.6, 3], [1.56, 1.95, 1.95], [6.7, 1.63, 1.56], [3.12, 3.12, 3.51], [3.2, 3, 3.6]];

/** clearance of yard stock from buildings, roads and the yard's edge (m) */
const CLEAR = 2;
/** stock stands by the halls it belongs to: within this many metres of a hall's walls (an empty plot stays bare) */
const REACH = 30;
/** aisle between blocks of stock (m) */
const AISLE = 5;
/** area kinds the yard keeps: the landuse the concrete is drawn on; any other area inside is painted over it */
const BASE = new Set(["residential", "commercial", "industrial", "military", "railyard", "campus"]);

const area2 = (r: P2[]) => r.reduce((a, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return a + x * v - u * y; }, 0) / 2;

/** plans every industrial polygon of `features`; `footprints` all buildings [footprint, height, cover?], cover the ground
 *  every part of a building stands on when the footprint is only its largest part (LoD2: the roof triangles); a generated piece
 *  (hedges, sheds batched per 100 m cell, nets) passes an empty ring: it blocks with its cover but is never a hall; `crowns` [x, y, r] */
export function planYards(features: YardFeature[], footprints: Array<[P2[], number, P2[][]?]>, crowns: number[][]): YardItem[] {
  const box = (pts: P2[]) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
  const others = features.filter((f) => (f.r && !BASE.has(f.k)) || f.l).map((f) => ({ f, b: box(f.r ? f.r[0] : f.l!) }));
  const feet = footprints.filter(([r, , cover]) => (r.length >= 3 && Math.abs(area2(r)) >= 6) || cover?.length).map(([r, h, cover]) => ({ r, h, cover, b: box(cover ? cover.flat() : r), a: Math.abs(area2(r)) }));
  const out: YardItem[] = [];
  for (const f of features) if (f.k === "industrial" && f.r) {
    const b = box(f.r[0]);
    if ((b[2] - b[0]) * (b[3] - b[1]) > 4e6) continue; // a whole port or depot drawn as one polygon: too big for a 1 m grid
    const near = (q: number[]) => q[0] < b[2] + 20 && q[2] > b[0] - 20 && q[1] < b[3] + 20 && q[3] > b[1] - 20;
    out.push(...planYard(f.r, b, others.filter((o) => near(o.b)).map((o) => o.f), feet.filter((o) => near(o.b)), crowns.filter(([x, y, r]) => x + r > b[0] && x - r < b[2] && y + r > b[1] && y - r < b[3])));
  }
  return out;
}

function planYard(rings: P2[][], [bx0, by0, bx1, by1]: number[], others: YardFeature[], feet: Array<{ r: P2[]; h: number; a: number; cover?: P2[][] }>, crowns: number[][]): YardItem[] {
  let seed = (Math.round(rings[0][0][0] * 10) * 73856093) ^ (Math.round(rings[0][0][1] * 10) * 19349663);
  const rnd = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0) >>> 0) / 2 ** 32;
  // ---- grid: blocked cells, then each cell's distance (m) to the nearest blocked one
  const ox = Math.floor(bx0) - 1, oy = Math.floor(by0) - 1, nx = Math.ceil(bx1) - ox + 2, ny = Math.ceil(by1) - oy + 2;
  const blocked = new Uint8Array(nx * ny).fill(1);
  /** even-odd scanline fill of rings at cell centres: v into grid g */
  const fill = (rs: P2[][], g: Uint8Array, v: number, toggle = false) => {
    let ry0 = Infinity, ry1 = -Infinity;
    for (const r of rs) for (const [, y] of r) { ry0 = Math.min(ry0, y); ry1 = Math.max(ry1, y); }
    for (let j = Math.max(0, Math.floor(ry0 - oy)); j < Math.min(ny, Math.ceil(ry1 - oy) + 1); j++) {
      const cy = oy + j + 0.5, xs: number[] = [];
      for (const r of rs) for (let i = 0; i < r.length; i++) {
        const [ax, ay] = r[i], [cx, cyy] = r[(i + 1) % r.length];
        if ((ay > cy) !== (cyy > cy)) xs.push(ax + ((cy - ay) / (cyy - ay)) * (cx - ax));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let i = Math.max(0, Math.ceil(xs[k] - ox - 0.5)); i <= Math.min(nx - 1, Math.floor(xs[k + 1] - ox - 0.5)); i++) g[j * nx + i] = toggle ? g[j * nx + i] ^ 1 : v;
    }
  };
  fill(rings, blocked, 0);
  /** cells within `hw` m of the polyline */
  const stroke = (l: P2[], hw: number, g = blocked) => {
    for (let s = 0; s + 1 < l.length; s++) {
      const [ax, ay] = l[s], [cx, cy] = l[s + 1], ex = cx - ax, ey = cy - ay, L2 = ex * ex + ey * ey || 1, m = hw + 0.71;
      for (let j = Math.max(0, Math.floor(Math.min(ay, cy) - m - oy)); j <= Math.min(ny - 1, Math.ceil(Math.max(ay, cy) + m - oy)); j++)
        for (let i = Math.max(0, Math.floor(Math.min(ax, cx) - m - ox)); i <= Math.min(nx - 1, Math.ceil(Math.max(ax, cx) + m - ox)); i++) {
          const px = ox + i + 0.5, py = oy + j + 0.5, t = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / L2));
          if (Math.hypot(px - ax - t * ex, py - ay - t * ey) <= hw + 0.5) g[j * nx + i] = 1;
        }
    }
  };
  for (const o of others) {
    if (o.r) fill(o.r, blocked, 1);
    else if (o.l) stroke(o.l, o.k === "rail" ? 2 : (o.w ?? 0.6) / 2);
  }
  for (const { r, cover } of feet) { if (r.length) fill([r], blocked, 1); for (const t of cover ?? []) fill([t], blocked, 1); }
  for (const [x, y, r] of crowns) stroke([[x, y], [x, y]], r);
  // two-pass chamfer distance (1, √2) in metres
  const dist = new Float32Array(nx * ny);
  for (let i = 0; i < nx * ny; i++) dist[i] = blocked[i] ? 0 : 1e9;
  const D2 = Math.SQRT2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; let d = dist[k];
    if (i) d = Math.min(d, dist[k - 1] + 1);
    if (j) { d = Math.min(d, dist[k - nx] + 1); if (i) d = Math.min(d, dist[k - nx - 1] + D2); if (i < nx - 1) d = Math.min(d, dist[k - nx + 1] + D2); }
    dist[k] = d;
  }
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i; let d = dist[k];
    if (i < nx - 1) d = Math.min(d, dist[k + 1] + 1);
    if (j < ny - 1) { d = Math.min(d, dist[k + nx] + 1); if (i < nx - 1) d = Math.min(d, dist[k + nx + 1] + D2); if (i) d = Math.min(d, dist[k + nx - 1] + D2); }
    dist[k] = d;
  }
  const occ = new Uint8Array(nx * ny); // taken by placed items and their aisles or aprons
  const cell = (x: number, y: number) => { const i = Math.floor(x - ox), j = Math.floor(y - oy); return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i; };
  /** samples of a turned rectangle: centre c, unit axis u, half length hl, half width hw */
  const samples = (c: P2, u: P2, hl: number, hw: number, f: (k: number) => boolean) => {
    const nl = Math.max(1, Math.ceil((2 * hl) / 0.7)), nw = Math.max(1, Math.ceil((2 * hw) / 0.7));
    for (let a = 0; a <= nl; a++) for (let b = 0; b <= nw; b++) {
      const s = -hl + (2 * hl * a) / nl, t = -hw + (2 * hw * b) / nw, k = cell(c[0] + u[0] * s - u[1] * t, c[1] + u[1] * s + u[0] * t);
      if (!f(k)) return false;
    }
    return true;
  };
  const fits = (c: P2, u: P2, hl: number, hw: number, clear = CLEAR) => samples(c, u, hl, hw, (k) => k >= 0 && dist[k] >= clear && !occ[k]);
  const take = (c: P2, u: P2, hl: number, hw: number) => samples(c, u, hl, hw, (k) => { if (k >= 0) occ[k] = 1; return true; });

  // ---- halls: buildings standing in the yard, each with its axis (length-weighted edge direction, mod 90°)
  const halls = feet.filter(({ r, a }) => a >= 400 && r.some(([x, y]) => { const k = cell(x, y); return k >= 0 && !blocked[k] || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const q = cell(x + dx * 3, y + dy * 3); return q >= 0 && dist[q] > 0; }); }))
    .map(({ r, h, a }) => {
      let sx = 0, sy = 0;
      for (let i = 0; i < r.length; i++) { const [ax, ay] = r[i], [cx, cy] = r[(i + 1) % r.length], l = Math.hypot(cx - ax, cy - ay), t = Math.atan2(cy - ay, cx - ax) * 4; sx += l * Math.cos(t); sy += l * Math.sin(t); }
      return { r, a, h, axis: Math.atan2(sy, sx) / 4, ccw: area2(r) > 0 };
    });
  if (!halls.length) return [];
  // stock lines up with the nearest long straight edge: a hall wall or the yard's own boundary (a road, a fence)
  const edges: Array<{ a: P2; e: P2; len: number; dir: number }> = [];
  for (const r of [...halls.map((h) => h.r), ...rings]) for (let i = 0; i < r.length; i++) {
    const a = r[i], c = r[(i + 1) % r.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len >= 8) edges.push({ a, e: [(c[0] - a[0]) / len, (c[1] - a[1]) / len], len, dir: Math.atan2(c[1] - a[1], c[0] - a[0]) });
  }
  const axisAt = (p: P2) => {
    let best = Infinity, dir = halls[0].axis;
    for (const { a, e, len, dir: d } of edges) {
      const t = Math.max(0, Math.min(len, (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1])), q = Math.hypot(p[0] - a[0] - e[0] * t, p[1] - a[1] - e[1] * t);
      if (q < best) { best = q; dir = d; }
    }
    return dir;
  };

  const items: YardItem[] = [], placed: P2[] = [];
  const put = (x: number, y: number, dir: number, kind: number) => items.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(((((dir * 180) / Math.PI) % 360) + 360) % 360 * 10) / 10, kind]);

  // ---- docks: on the halls' long free walls, lorries backed on with an apron in front
  const ends: Array<{ a: P2; e: P2; n: P2; s0: number; s1: number }> = [];
  for (const h of [...halls].sort((p, q) => q.a - p.a)) {
    if (h.a < 900 || h.h < 5.5 || rnd() < 0.2) continue; // a door needs a wall over a lorry's height
    const walls: Array<{ a: P2; e: P2; n: P2; len: number; slots: number[] }> = [];
    for (let i = 0; i < h.r.length; i++) {
      const [ax, ay] = h.r[i], [cx, cy] = h.r[(i + 1) % h.r.length], len = Math.hypot(cx - ax, cy - ay);
      if (len < 14) continue;
      const e: P2 = [(cx - ax) / len, (cy - ay) / len], n: P2 = h.ccw ? [e[1], -e[0]] : [-e[1], e[0]];
      const slots: number[] = [];
      for (let s = 4; s <= len - 4; s += 4.5) {
        const L = YARD_SIZES[K.lorry][0], c: P2 = [ax + e[0] * s + n[0] * (1 + L / 2), ay + e[1] * s + n[1] * (1 + L / 2)];
        const apron: P2 = [c[0] + n[0] * (L / 2 + 7), c[1] + n[1] * (L / 2 + 7)];
        if (fits([c[0] + n[0] * 1, c[1] + n[1] * 1], n, L / 2 - 1, 1.6, 0.8) && fits(apron, n, 7, 2.2, 1)) slots.push(s);
      }
      if (slots.length) walls.push({ a: h.r[i], e, n, len, slots });
    }
    walls.sort((p, q) => q.slots.length - p.slots.length);
    for (const w of walls.slice(0, rnd() < 0.4 ? 2 : 1)) {
      // a run of adjacent free slots: doors along part of it, 1–3 lorries backed onto some of them
      const runs: number[][] = [];
      for (const s of w.slots) { const r = runs[runs.length - 1]; if (r && s - r[r.length - 1] < 4.6) r.push(s); else runs.push([s]); }
      const run = runs[Math.floor(rnd() * runs.length)], n = Math.min(run.length, 1 + Math.floor(rnd() * 3)), at = Math.floor(rnd() * (run.length - n + 1));
      const d0 = Math.max(0, at - Math.floor(rnd() * 3)), d1 = Math.min(run.length, at + n + Math.floor(rnd() * 3));
      ends.push({ a: w.a, e: w.e, n: w.n, s0: run[d0], s1: run[d1 - 1] });
      for (const s of run.slice(d0, d1)) {
        const Lt = YARD_SIZES[K.lorry][0], cl: P2 = [w.a[0] + w.e[0] * s + w.n[0] * (1 + Lt / 2), w.a[1] + w.e[1] * s + w.n[1] * (1 + Lt / 2)];
        put(w.a[0] + w.e[0] * s, w.a[1] + w.e[1] * s, Math.atan2(w.n[1], w.n[0]), K.dock);
        take([cl[0] + w.n[0] * (Lt / 2 + 8), cl[1] + w.n[1] * (Lt / 2 + 8)], w.n, 8, 3); // apron: no stock in front of a door
        take(cl, w.n, Lt / 2 + 1, 2.3);
      }
      for (const s of run.slice(at, at + n)) {
        const kind = rnd() < 0.65 ? K.lorry : K.boxtruck, L = YARD_SIZES[kind][0];
        const c: P2 = [w.a[0] + w.e[0] * s + w.n[0] * (1 + L / 2), w.a[1] + w.e[1] * s + w.n[1] * (1 + L / 2)];
        put(c[0], c[1], Math.atan2(w.n[1], w.n[0]), kind);
        placed.push(c);
      }
    }
  }
  // a forklift by each run of doors: parked along the wall just past the run's first free spot
  for (const { a, e, n, s0, s1 } of ends) {
    if (rnd() < 0.3) continue;
    const [L, W] = YARD_SIZES[K.forklift];
    search: for (const side of rnd() < 0.5 ? [1, -1] : [-1, 1]) for (let k = 0; k < 12; k++) for (const out of [0.5, 2, 4]) {
      const s = side > 0 ? s1 + 4 + L / 2 + k * 1.5 : s0 - 4 - L / 2 - k * 1.5, o = CLEAR + W / 2 + out;
      const c: P2 = [a[0] + e[0] * s + n[0] * o, a[1] + e[1] * s + n[1] * o];
      if (!fits(c, e, L / 2, W / 2, 1)) continue;
      put(c[0], c[1], Math.atan2(e[1] * side, e[0] * side), K.forklift);
      take(c, e, L / 2 + 1.5, W / 2 + 1.5); placed.push(c);
      break search;
    }
  }

  // ---- stock blocks, spread over the free concrete
  const reach = new Uint8Array(nx * ny);
  for (const h of halls) stroke([...h.r, h.r[0]], REACH, reach);
  let free = 0;
  for (let k = 0; k < nx * ny; k++) if (reach[k] && dist[k] >= CLEAR && !occ[k]) free++;
  const nBlocks = Math.round(free / 450); // one OSM polygon is often a whole estate: scale with its free concrete
  /** a block: its items in block coordinates (s along, t across, heading +0 or +90° from the block's axis), size */
  type Block = { its: Array<[number, number, number, number]>; hl: number; hw: number; wall: boolean };
  const row = (kind: number, n: number, rows: number, gap: number, turn = 0): Block => {
    const [l, w] = YARD_SIZES[kind], a = turn ? w : l, b = turn ? l : w, its: Block["its"] = [];
    const tl = n * a + (n - 1) * gap, tw = rows * b + (rows - 1) * gap;
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) its.push([-tl / 2 + a / 2 + i * (a + gap), -tw / 2 + b / 2 + j * (b + gap), turn, kind]);
    return { its, hl: tl / 2, hw: tw / 2, wall: false };
  };
  const BLOCKS: Array<[number, () => Block]> = [
    [3, () => row(K.pallets, 1 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 2), 0.4)],
    [1, () => { // pallets with a forklift facing them, forks in
      const p = row(K.pallets, 1 + Math.floor(rnd() * 2), 1, 0.4, 1), [fl, fw] = YARD_SIZES[K.forklift], gap = 0.6;
      const s = p.hl + gap + fl / 2;
      return { its: [...p.its.map(([a, b, t, k]) => [a - (fl + gap) / 2, b, t, k] as [number, number, number, number]), [s - (fl + gap) / 2, 0, 2, K.forklift]], hl: p.hl + (fl + gap) / 2, hw: Math.max(p.hw, fw / 2), wall: false };
    }],
    [2, () => row(K.gitterbox, 2 + Math.floor(rnd() * 4), 1 + Math.floor(rnd() * 2), 0.15)],
    [2, () => ({ ...row(K.rack, 1 + Math.floor(rnd() * 2), 1, 0.3), wall: true })],
    [1.5, () => row(K.pipes, 1, 1 + Math.floor(rnd() * 2), 0.5)],
    [1, () => row(K.drums, 1 + Math.floor(rnd() * 2), 1, 0.6)],
    [1.5, () => ({ ...row(K.skip, 1 + Math.floor(rnd() * 3), 1, 0.8, 1), wall: true })],
  ];
  const total = BLOCKS.reduce((a, [w]) => a + w, 0);
  // free cells to try, in a fixed shuffled order
  const cand: P2[] = [];
  for (let j = 0; j < ny; j += 2) for (let i = 0; i < nx; i += 2) { const k = j * nx + i; if (reach[k] && dist[k] >= CLEAR + 0.5 && !occ[k]) cand.push([ox + i + 0.5, oy + j + 0.5]); }
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  for (let n = 0; n < nBlocks; n++) {
    let r = rnd() * total, make = BLOCKS[0][1];
    for (const [w, f] of BLOCKS) if ((r -= w) <= 0) { make = f; break; }
    const blk = make();
    let best: { c: P2; u: P2; score: number } | null = null;
    for (let i = 0; i < 80 && cand.length; i++) { // fresh random spots for each block: the cost per block stays the same on a big estate
      const c = cand[Math.floor(rnd() * cand.length)];
      const a = axisAt(c);
      for (const q of rnd() < 0.5 ? [0, 1] : [1, 0]) {
        const t = a + (q * Math.PI) / 2, u: P2 = [Math.cos(t), Math.sin(t)];
        if (!fits(c, u, blk.hl, blk.hw)) continue;
        const k = cell(c[0], c[1]), spread = placed.length ? Math.min(...placed.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) : 50;
        // racks and skips stand by a wall: near the clearance line, along it
        const score = Math.min(spread, 60) - (blk.wall ? 4 * Math.max(0, dist[k] - CLEAR - blk.hw - 1) : 0) + rnd() * 3;
        if (!best || score > best.score) best = { c, u, score };
        break;
      }
    }
    if (!best) continue;
    const { c, u } = best, flip = rnd() < 0.5 ? Math.PI : 0, base = Math.atan2(u[1], u[0]);
    const m = flip ? -1 : 1; // the whole block turned half round: positions too, so a forklift keeps facing its pallets
    for (const [s0, t0, turn, kind] of blk.its) { const s = s0 * m, t = t0 * m; put(c[0] + u[0] * s - u[1] * t, c[1] + u[1] * s + u[0] * t, base + (turn * Math.PI) / 2 + flip, kind); }
    take(c, u, blk.hl + AISLE, blk.hw + AISLE);
    placed.push(c);
  }
  return items;
}

/** loading doors (YARD_KINDS "dock": x, y on the wall, heading out of it): a black rubber shelter standing off the wall,
 *  a grey sectional door in it (the cladding style draws its panel lines), a dark plinth with the dock leveller below */
export function dockPieces(items: YardItem[], ground: (x: number, y: number) => number): Piece[] {
  const look = (rgb: number[]) => ({ roof: rgb, wall: rgb, style: 4, bare: 3 as const });
  const mk = (x: number, y: number, rgb: number[]): Piece => ({ roof: [], wall: [], footprint: [[x - 2, y - 2], [x + 2, y - 2], [x + 2, y + 2], [x - 2, y + 2]], height: 5, base: ground(x, y), look: look(rgb) });
  const out: Piece[] = [];
  for (const [x, y, heading, kind] of items) {
    if (YARD_KINDS[kind] !== "dock") continue;
    const a = (heading * Math.PI) / 180, n: P2 = [Math.cos(a), Math.sin(a)], e: P2 = [-n[1], n[0]];
    const box = (p: Piece, out0: number, out1: number, w: number, z0: number, z1: number) =>
      prism(p, [[out0, -w / 2], [out1, -w / 2], [out1, w / 2], [out0, w / 2]].map(([s, t]) => [x + n[0] * s + e[0] * t, y + n[1] * s + e[1] * t] as P2), z0, z1);
    const shelter = mk(x, y, [0.13, 0.13, 0.14]), door = mk(x, y, [0.62, 0.64, 0.66]), plinth = mk(x, y, [0.36, 0.36, 0.37]);
    box(shelter, -0.2, 0.45, 3.4, 1.0, 4.6);
    box(door, -0.2, 0.5, 2.7, 1.25, 4.3);
    box(plinth, -0.2, 0.3, 3.4, 0, 1.0);
    out.push(shelter, door, plinth);
  }
  return out;
}
