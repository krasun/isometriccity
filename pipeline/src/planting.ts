/**
 * Greenery the crown finder (canopy.ts) leaves out, for regions with the preset `landCover` (scene.ts): one plant per
 * block of measured canopy (maquis and trees under 3 m, gaps between crowns), shrubs through the scrub, and olive and
 * fruit trees in the groves a surface model did not survey. All in ENU metres.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { COVER, RAISED_FLAG, type Cover } from "./opencover.ts";

type P2 = [number, number];
interface Feature { k: string; r?: P2[][]; l?: P2[]; w?: number }
/** Canopy height in cm above bare earth per m-metre cell, row 0 = south (written by ground.ts). */
export interface Canopy { x0: number; y0: number; w: number; h: number; m: number; cm: Uint16Array }

const hash = (a: number, b: number) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };

/** Canopy on a 2 m grid where at least two of the four 1 m cover cells are raised and green; `above`: surface − terrain. */
export function canopyGrid(c: Cover, above: (x: number, y: number) => number): Canopy {
  const m = 2, s = Math.round(m / c.m), w = Math.floor(c.w / s), h = Math.floor(c.h / s), cm = new Uint16Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let n = 0;
    for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) if (c.cls[(j * s + b) * c.w + i * s + a] === RAISED_FLAG + COVER.green) n++;
    if (n < 2) continue;
    const v = above(c.x0 + (i + 0.5) * m, c.y0 + (j + 0.5) * m);
    if (Number.isFinite(v) && v > 1.2) cm[j * w + i] = Math.min(65535, Math.round(v * 100));
  }
  return { x0: c.x0, y0: c.y0, w, h, m, cm };
}

export function saveCanopy(dir: string, g: Canopy) {
  writeFileSync(join(dir, "canopy.bin"), Buffer.from(g.cm.buffer, g.cm.byteOffset, g.cm.byteLength));
  writeFileSync(join(dir, "canopy.json"), JSON.stringify({ x0: g.x0, y0: g.y0, w: g.w, h: g.h, m: g.m }));
}
export function loadCanopy(dir: string): Canopy | null {
  const bin = join(dir, "canopy.bin"), meta = join(dir, "canopy.json");
  if (!existsSync(bin) || !existsSync(meta)) return null;
  const b = readFileSync(bin);
  return { ...JSON.parse(readFileSync(meta, "utf8")), cm: new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
}

/** One plant per `step`-metre block of canopy (≥ 2 canopy cells): [x, y, height m] at its tallest cell. */
export function canopyFill(g: Canopy, step = 4): Array<[number, number, number]> {
  const n = Math.max(1, Math.round(step / g.m)), out: Array<[number, number, number]> = [];
  for (let bj = 0; bj < g.h; bj += n) for (let bi = 0; bi < g.w; bi += n) {
    let cells = 0, top = 0, ti = 0, tj = 0;
    for (let j = bj; j < Math.min(g.h, bj + n); j++) for (let i = bi; i < Math.min(g.w, bi + n); i++) {
      const v = g.cm[j * g.w + i];
      if (!v) continue;
      cells++;
      if (v > top) { top = v; ti = i; tj = j; }
    }
    if (cells < 2) continue;
    const jx = hash(ti, tj * 3) - 0.5, jy = hash(tj, ti * 5) - 0.5; // off the lattice, within the cell
    out.push([g.x0 + (ti + 0.5 + jx) * g.m, g.y0 + (tj + 0.5 + jy) * g.m, top / 100]);
  }
  return out;
}

function inside([x, y]: P2, rings: P2[][]) {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
/** Points of a grid aligned to angle `a` (spacing du along, dv across) inside the rings. */
function grid(rings: P2[][], a: number, du: number, dv: number, fn: (p: P2, i: number, j: number) => void) {
  const pts = rings[0], cx = pts.reduce((t, p) => t + p[0], 0) / pts.length, cy = pts.reduce((t, p) => t + p[1], 0) / pts.length;
  const span = Math.max(...pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy)));
  const [ux, uy, vx, vy] = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)];
  for (let j = Math.floor(-span / dv); j * dv <= span; j++) for (let i = Math.floor(-span / du); i * du <= span; i++) {
    const p: P2 = [cx + ux * i * du + vx * j * dv, cy + uy * i * du + vy * j * dv];
    if (inside(p, rings)) fn(p, i, j);
  }
}
const longestEdge = (r: P2[]) => {
  let a = 0, best = 0;
  for (let i = 1; i < r.length; i++) { const d = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); if (d > best) { best = d; a = Math.atan2(r[i][1] - r[i - 1][1], r[i][0] - r[i - 1][0]); } }
  return a;
};

/**
 * Shrubs through the scrub, olive and fruit trees in the groves where the survey has no data (`surveyed` false):
 * [x, y, crown radius, height, kind] with kind 0 shrub, 2 olive, 3 fruit tree.
 */
export function plantedTrees(feats: Feature[], surveyed: (x: number, y: number) => boolean, blocked: (x: number, y: number) => boolean) {
  const out: Array<[number, number, number, number, number]> = [];
  for (const f of feats) if (f.r && (f.k === "scrub" || f.k === "olive" || f.k === "orchard")) {
    const step = f.k === "scrub" ? 11 : f.k === "olive" ? 8 : 6; // shrub clumps; olive and fruit tree spacing
    grid(f.r, longestEdge(f.r[0]), step, step, (p, i, j) => {
      const h = hash(i * 31 + Math.round(p[0]), j * 17 + Math.round(p[1]));
      if (blocked(p[0], p[1])) return;
      if (f.k === "scrub") { if (h < 0.35) out.push([p[0] + (h - 0.2) * 6, p[1] + hash(j, i) * 4, 1.2 + h * 2, 1.3 + h * 2, 0]); return; }
      if (surveyed(p[0], p[1]) || h < 0.08) return; // the survey already measured the real ones
      out.push([p[0], p[1], f.k === "olive" ? 1.8 + h * 0.6 : 1.6 + h * 0.5, f.k === "olive" ? 2.8 + h : 2.5 + h, f.k === "olive" ? 2 : 3]);
    });
  }
  return out;
}

const OPEN_LINES = new Set(["street", "highway", "lane", "dirtroad", "path", "steps", "cycle", "plaza", "rail", "stream", "river", "ditch"]);
const OPEN_AREAS = new Set(["sea", "water", "pool", "paving", "parking", "piazza", "pitch", "track", "sand", "railbed", "bluetrack"]);
/** Where no plant may stand: on streets, paths, rails and streams (at their width + 1 m), paving, water and sand. */
export function groundBlocker(feats: Feature[]): (x: number, y: number) => boolean {
  const CELL = 20, cells = new Map<string, Array<{ l?: P2[]; w?: number; r?: P2[][] }>>();
  const add = (x0: number, y0: number, x1: number, y1: number, it: { l?: P2[]; w?: number; r?: P2[][] }) => {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++)
      (cells.get(`${i}_${j}`) ?? cells.set(`${i}_${j}`, []).get(`${i}_${j}`)!).push(it);
  };
  for (const f of feats) {
    if (f.l && OPEN_LINES.has(f.k)) for (let s = 1; s < f.l.length; s++) {
      const [a, b] = [f.l[s - 1], f.l[s]], m = (f.w ?? 3) / 2 + 1;
      add(Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, { l: [a, b], w: f.w ?? 3 });
    }
    if (f.r && OPEN_AREAS.has(f.k) && f.k !== "sea") {
      const xs = f.r[0].map((p) => p[0]), ys = f.r[0].map((p) => p[1]);
      add(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), { r: f.r });
    }
  }
  const sea = feats.filter((f) => f.k === "sea" && f.r).map((f) => f.r!);
  return (x, y) => {
    for (const it of cells.get(`${Math.floor(x / CELL)}_${Math.floor(y / CELL)}`) ?? []) {
      if (it.r && inside([x, y], it.r)) return true;
      if (it.l) {
        const [a, b] = it.l, dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < it.w! / 2 + 1) return true;
      }
    }
    return sea.some((r) => inside([x, y], r));
  };
}
