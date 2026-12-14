/**
 * Ground cover from open data (preset `landCover`, ground.ts): 1 m cells over an ENU rectangle, classed green, dry,
 * paved, water or sand from the summer NDVI median of Copernicus Sentinel-2 L2A (Earth Search, no account), its
 * true-colour saturation, ESA WorldCover 2021, the mapped water, sand and roads, and the source's surface model for
 * what stands above the ground. The cover then corrects the OSM ground (correctGround) and finds bare rock (cliffs).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bilinear, loadRaster, nearest, openCog, readWindow, saveRaster, type Raster } from "./cog.ts";
import { RAW } from "./paths.ts";
import { tracePolygons } from "./trace.ts";
import { toUtm } from "./utm.ts";

type P2 = [number, number];
type ToLl = (x: number, y: number) => [number, number];
/** Height above sea level at (lat, lon); NaN off the survey. */
export type Sampler = (lat: number, lon: number) => number;
interface Feature { k: string; r?: P2[][]; l?: P2[]; w?: number }

export const COVER = { unknown: 0, green: 1, dry: 2, paved: 3, water: 4, sand: 5 } as const;
/** Added to the class where the surface model stands above bare earth (trees, buildings): 9 = green and raised. */
export const RAISED_FLAG = 8;
/** Row 0 is the south edge (y0); cell (i, j) covers [x0 + i·m, x0 + (i+1)·m) × [y0 + j·m, …). */
export interface Cover { x0: number; y0: number; w: number; h: number; m: number; cls: Uint8Array }

export interface OpenParams {
  /** NDVI at or above which open ground is green */ green: number;
  /** raised cells: NDVI at or above which they are canopy whatever their shape */ canopy: number;
  /** raised cells: NDVI at or above which a rough (non-planar) surface is canopy */ rough: number;
  /** raised cells: largest second difference (m over 2 m) along the flatter axis that still counts as a roof plane */ flatTol: number;
  /** open ground: Sentinel-2 true-colour saturation (max - min, sRGB) below which it is paved, not dry */ grey: number;
}
export const OPEN_PARAMS: OpenParams = { green: 0.75, canopy: 0.75, rough: 0.7, flatTol: 1, grey: 80 };

const RAISED = 1.2; // m above bare earth: trees, buildings, cars; not ground
const PAVED_LINES = new Set(["street", "highway", "lane", "plaza", "path", "steps", "cycle", "crossing", "platform", "rail"]);
const PAVED_AREAS = new Set(["paving", "parking", "piazza", "platform", "track"]);
const WATER = new Set(["sea", "water", "pool"]);
const SAND = new Set(["sand", "beach"]);

// ---- Sentinel-2 summer medians (cached under data/raw/sentinel2) --------------------------------------
const STAC = "https://earth-search.aws.element84.com/v1/search";
const YEARS = [2020, 2021, 2022, 2023, 2024];
/** Scene classification classes that are no ground evidence: no data, saturated, cloud shadow, clouds, cirrus. */
const SCL_BAD = new Set([0, 1, 3, 8, 9, 10]);
const BANDS: Record<string, string> = { blue: "B02", green: "B03", red: "B04", nir: "B08", scl: "SCL" };
const zoneOf = ([, w, , e]: number[]) => Math.floor(((w + e) / 2 + 180) / 6) + 1;

/** One clear summer scene: its band COGs (by Earth Search asset name) and the L2A scale and offset. */
interface Scene { id: string; href: Record<string, string>; scale: number; offset: number }

/** The clearest summer scenes (Jun – mid Sep 2020–2024) of the one MGRS tile that holds the bbox most often. */
async function scenes([s, w, n, e]: number[]): Promise<Scene[]> {
  const items: any[] = [];
  for (const y of YEARS) {
    const q = new URLSearchParams({
      collections: "sentinel-2-l2a", bbox: [w, s, e, n].join(","), datetime: `${y}-06-01T00:00:00Z/${y}-09-15T23:59:59Z`, limit: "100",
      query: JSON.stringify({ "eo:cloud_cover": { lt: 10 }, "s2:nodata_pixel_percentage": { lt: 20 } }),
    });
    const r = await fetch(`${STAC}?${q}`);
    if (!r.ok) throw new Error(`stac ${r.status}: ${(await r.text()).slice(0, 200)}`);
    items.push(...((await r.json()) as { features: any[] }).features.map((f) => ({ ...f, year: y })));
  }
  // one tile, so every scene shares the UTM grid the median is taken on
  const count = new Map<string, number>();
  for (const f of items) count.set(f.properties["grid:code"], (count.get(f.properties["grid:code"]) ?? 0) + 1);
  const tile = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  const out: Scene[] = [];
  for (const y of YEARS) {
    const clear = items.filter((f) => f.year === y && f.properties["grid:code"] === tile).sort((a, b) => a.properties["eo:cloud_cover"] - b.properties["eo:cloud_cover"]);
    for (const f of clear.slice(0, 4)) { // the clearest few per summer: enough for a robust median
      const band = f.assets.red["raster:bands"]?.[0] ?? {};
      out.push({ id: f.id, href: Object.fromEntries(Object.keys(BANDS).map((k) => [k, f.assets[k].href])), scale: band.scale ?? 1e-4, offset: band.offset ?? 0 });
    }
  }
  return out;
}

async function cachedWindow(file: string, url: string, box: number[]): Promise<Raster> {
  if (existsSync(file)) return loadRaster(file, readFileSync);
  const r = await readWindow(await openCog(url), box);
  saveRaster(file, r, writeFileSync);
  return r;
}

/** Per-pixel median over the clear summer scenes on the Sentinel-2 10 m UTM grid of `value` (NaN skips a pixel). */
async function summerMedian(bbox: number[], name: string, bands: string[], value: (refl: number[]) => number): Promise<Raster> {
  const dir = join(RAW, "sentinel2");
  mkdirSync(dir, { recursive: true });
  const key = bbox.map((v) => v.toFixed(4)).join("_"), file = join(dir, `${name}-median_${key}.f32`);
  if (existsSync(file)) return loadRaster(file, readFileSync);
  const [s, w, n, e] = bbox, zone = zoneOf(bbox), corners = [[s, w], [s, e], [n, w], [n, e]].map(([la, lo]) => toUtm(la, lo, zone));
  const utm = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))];
  const list = await scenes(bbox);
  if (!list.length) throw new Error("sentinel-2: no clear summer scenes found");
  const stack: Float32Array[] = [];
  let grid: Raster | null = null;
  for (const sc of list) {
    const rs = await Promise.all(bands.map((b) => cachedWindow(join(dir, `${sc.id}_${BANDS[b]}_${key}.f32`), sc.href[b], utm)));
    const scl = await cachedWindow(join(dir, `${sc.id}_SCL_${key}.f32`), sc.href.scl, utm);
    const g = grid ??= rs[0], v = new Float32Array(g.w * g.h).fill(NaN);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x;
      if (rs.some((r) => !r.v[i]) || SCL_BAD.has(nearest(scl, g.x0 + (x + 0.5) * g.dx, g.y0 - (y + 0.5) * g.dy))) continue;
      v[i] = value(rs.map((r) => r.v[i] * sc.scale + sc.offset));
    }
    stack.push(v);
  }
  const out: Raster = { ...grid!, v: new Float32Array(grid!.w * grid!.h) };
  const vals: number[] = [];
  for (let i = 0; i < out.v.length; i++) {
    vals.length = 0;
    for (const v of stack) if (!Number.isNaN(v[i])) vals.push(v[i]);
    vals.sort((a, b) => a - b);
    out.v[i] = vals.length ? vals[vals.length >> 1] : NaN;
  }
  saveRaster(file, out, writeFileSync);
  console.log(`  sentinel-2: summer ${name} median of ${list.length} scenes`);
  return out;
}

/** Median summer NDVI. The L2A offset takes dark water below 0: a red floor keeps black sea from reading as NDVI 1. */
const ndviMedian = (bbox: number[]) =>
  summerMedian(bbox, "ndvi", ["red", "nir"], ([r, n]) => { const R = Math.max(0.01, r), N = Math.max(0, n); return (N - R) / (N + R); });

/** Median summer true colour as display sRGB 0…255 per channel (2.5× reflectance gain, sRGB gamma). */
async function rgbMedian(bbox: number[]): Promise<[Raster, Raster, Raster]> {
  const srgb = (refl: number) => 255 * Math.min(1, Math.max(0, 2.5 * refl)) ** (1 / 2.2);
  return [await summerMedian(bbox, "red", ["red"], ([v]) => srgb(v)),
    await summerMedian(bbox, "green", ["green"], ([v]) => srgb(v)), await summerMedian(bbox, "blue", ["blue"], ([v]) => srgb(v))];
}

// ---- ESA WorldCover 2021 (10 m, lat/lon; cached under data/raw/worldcover) -------------------------
const WC_BUILT = 50;

/** WorldCover class rasters over a lat/lon bbox, one per 3° tile it touches. */
async function worldCover(bbox: number[]): Promise<Raster[]> {
  const dir = join(RAW, "worldcover");
  mkdirSync(dir, { recursive: true });
  const [s, w, n, e] = bbox, out: Raster[] = [];
  for (let lat = Math.floor(s / 3) * 3; lat <= n; lat += 3) for (let lon = Math.floor(w / 3) * 3; lon <= e; lon += 3) {
    const id = `${lat < 0 ? "S" : "N"}${String(Math.abs(lat)).padStart(2, "0")}${lon < 0 ? "W" : "E"}${String(Math.abs(lon)).padStart(3, "0")}`;
    const url = `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_${id}_Map.tif`;
    const key = bbox.map((v) => v.toFixed(4)).join("_");
    out.push(await cachedWindow(join(dir, `${id}_${key}.f32`), url, [w, s, e, n]));
  }
  return out;
}
const wcAt = (wc: Raster[], lat: number, lon: number) => {
  for (const r of wc) { const v = nearest(r, lon, lat); if (!Number.isNaN(v) && v > 0) return v; }
  return 0;
};

// ---- classification ------------------------------------------------------------------------------
/** What one cell offers: summer NDVI, true-colour saturation (NaN without), WorldCover class, mapped class, LiDAR. */
interface CellInputs { ndvi: number; sat: number; wc: number; mapped: number; raised: boolean; flat: boolean }

/** The open cover of one cell. */
function openClass(p: OpenParams, c: CellInputs): number {
  if (c.raised) {
    const green = c.ndvi >= p.canopy || (!c.flat && c.ndvi >= p.rough) || (Number.isNaN(c.ndvi) && !c.flat);
    return RAISED_FLAG + (green ? COVER.green : COVER.paved);
  }
  if (c.mapped === COVER.water || c.mapped === COVER.sand) return c.mapped;
  if (c.ndvi >= p.green) return COVER.green;
  if (c.mapped === COVER.paved || c.sat < p.grey) return COVER.paved;
  return Number.isNaN(c.sat) && c.wc === WC_BUILT ? COVER.paved : COVER.dry;
}

/** Second difference of a surface over 2 m along its flatter axis: roofs are planes (≈ 0), crowns are rough. */
const curvature = (z: (x: number, y: number) => number, x: number, y: number) => {
  const c = z(x, y);
  return Math.min(Math.abs(z(x + 2, y) + z(x - 2, y) - 2 * c), Math.abs(z(x, y + 2) + z(x, y - 2) - 2 * c));
};

/** Cells (grid indices) inside rings, even-odd, by scanline at cell centres. */
export function cells(c: Cover, rings: P2[][], fn: (i: number) => void) {
  const ys = rings.flat().map((p) => p[1]);
  const j0 = Math.max(0, Math.floor((Math.min(...ys) - c.y0) / c.m)), j1 = Math.min(c.h - 1, Math.ceil((Math.max(...ys) - c.y0) / c.m));
  for (let j = j0; j <= j1; j++) {
    const y = c.y0 + (j + 0.5) * c.m, xs: number[] = [];
    for (const r of rings) for (let a = 0, b = r.length - 1; a < r.length; b = a++)
      if (r[a][1] > y !== r[b][1] > y) xs.push(r[a][0] + ((y - r[a][1]) * (r[b][0] - r[a][0])) / (r[b][1] - r[a][1]));
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k] - c.x0) / c.m - 0.5)), i1 = Math.min(c.w - 1, Math.floor((xs[k + 1] - c.x0) / c.m - 0.5));
      for (let i = i0; i <= i1; i++) fn(j * c.w + i);
    }
  }
}

/** Cells within w/2 of a polyline. */
function stroke(c: Cover, l: P2[], w: number, fn: (i: number) => void) {
  const r = Math.max(0.5, w / 2) / c.m;
  for (let s = 1; s < l.length; s++) {
    const [ax, ay] = l[s - 1], [bx, by] = l[s], n = Math.ceil(Math.hypot(bx - ax, by - ay) / (c.m * 0.5)) + 1;
    for (let t = 0; t <= n; t++) {
      const cx = (ax + ((bx - ax) * t) / n - c.x0) / c.m, cy = (ay + ((by - ay) * t) / n - c.y0) / c.m;
      for (let j = Math.floor(cy - r); j <= Math.ceil(cy + r); j++) for (let i = Math.floor(cx - r); i <= Math.ceil(cx + r); i++)
        if (i >= 0 && j >= 0 && i < c.w && j < c.h && Math.hypot(i + 0.5 - cx, j + 0.5 - cy) <= r) fn(j * c.w + i);
    }
  }
}

/** Mapped class per cell: water and sand areas, paved areas, and roads at their width (later wins). */
function mappedGrid(c: Cover, features: Feature[]): Uint8Array {
  const g = new Uint8Array(c.w * c.h);
  for (const f of features) if (f.r && PAVED_AREAS.has(f.k)) cells(c, f.r, (i) => { g[i] = COVER.paved; });
  for (const f of features) if (f.l && PAVED_LINES.has(f.k)) stroke(c, f.l, f.w ?? 3, (i) => { g[i] = COVER.paved; });
  for (const f of features) if (f.r && SAND.has(f.k)) cells(c, f.r, (i) => { g[i] = COVER.sand; });
  for (const f of features) if (f.r && WATER.has(f.k)) cells(c, f.r, (i) => { g[i] = COVER.water; });
  return g;
}

/** 3×3 majority of the known classes: removes single-cell noise along roads and roof edges. */
function majority(cls: Uint8Array, w: number, h: number) {
  const out = new Uint8Array(cls), n = new Uint8Array(RAISED_FLAG * 2);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    n.fill(0);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n[cls[(y + dy) * w + x + dx]]++;
    let best = 0;
    for (let k = 1; k < n.length; k++) if (k !== RAISED_FLAG && (n[k] > n[best] || best === 0)) best = n[k] ? k : best;
    if (best && n[best] >= 5) out[y * w + x] = best;
  }
  return out;
}

/** Lat/lon bbox of an ENU rectangle (with its corners' spread). */
function llBox([X0, Y0, X1, Y1]: number[], toLl: ToLl): number[] {
  const c = [toLl(X0, Y0), toLl(X1, Y0), toLl(X0, Y1), toLl(X1, Y1)];
  return [Math.min(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[0])), Math.max(...c.map((q) => q[1]))];
}

/**
 * Open cover over an ENU rectangle at 1 m per cell (downloads Sentinel-2 and WorldCover on first use). Without a
 * surface model (`dtm`, `dsm` null) nothing is raised.
 */
export async function openCover(rect: number[], toLl: ToLl, features: Feature[], dtm: Sampler | null, dsm: Sampler | null, p = OPEN_PARAMS): Promise<Cover> {
  const bb = llBox(rect, toLl), pad = 0.002, box = [bb[0] - pad, bb[1] - pad, bb[2] + pad, bb[3] + pad], zone = zoneOf(box);
  const ndvi = await ndviMedian(box), rgb = await rgbMedian(box), wc = await worldCover(box);
  const [X0, Y0, X1, Y1] = rect, m = 1, w = Math.ceil((X1 - X0) / m), h = Math.ceil((Y1 - Y0) / m), cls = new Uint8Array(w * h);
  const c: Cover = { x0: X0, y0: Y0, w, h, m, cls };
  const mapped = mappedGrid(c, features), dsmAt = (x: number, y: number) => dsm ? dsm(...toLl(x, y)) : NaN;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = X0 + (i + 0.5) * m, y = Y0 + (j + 0.5) * m, [lat, lon] = toLl(x, y), [E, N] = toUtm(lat, lon, zone);
      const raised = !!dtm && !!dsm && dsm(lat, lon) - dtm(lat, lon) > RAISED; // NaN (sea, off survey) is never raised
      const col = rgb.map((r) => bilinear(r, E, N));
      cls[j * w + i] = openClass(p, { ndvi: bilinear(ndvi, E, N), sat: Math.max(...col) - Math.min(...col), wc: wcAt(wc, lat, lon),
        mapped: mapped[j * w + i], raised, flat: raised && curvature(dsmAt, x, y) < p.flatTol });
    }
    if (j % 256 === 0) process.stdout.write(`\r  open cover: ${j}/${h} rows`);
  }
  process.stdout.write("\n");
  return { ...c, cls: majority(cls, w, h) };
}

export function saveCover(file: string, c: Cover) {
  writeFileSync(`${file}.json`, JSON.stringify({ x0: c.x0, y0: c.y0, w: c.w, h: c.h, m: c.m }));
  writeFileSync(file, c.cls);
}
export function loadCover(file: string): Cover | null {
  if (!existsSync(file) || !existsSync(`${file}.json`)) return null;
  return { ...JSON.parse(readFileSync(`${file}.json`, "utf8")), cls: new Uint8Array(readFileSync(file)) };
}

// ---- corrections ---------------------------------------------------------------------------------
/** One step of 4-neighbour erosion (grow = false) or dilation (grow = true), in place. */
function morph(mask: Uint8Array, w: number, h: number, grow: boolean) {
  const prev = new Uint8Array(mask);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, n = prev[i - 1] + prev[i + 1] + prev[i - w] + prev[i + w];
    mask[i] = grow ? (prev[i] || n ? 1 : 0) : (prev[i] && n === 4 ? 1 : 0);
  }
  return mask;
}

const GREEN = new Set(["park", "scrub", "garden"]), PAVED = new Set(["paving", "parking", "piazza"]);
/** Mapped fields: the summer cover tells the harvested, bare ones from the green. */
const FIELDS = new Set(["farm", "meadow", "fallow", "pasture", "arable"]);
/** Broad landuse drawn as a base fill: the cover may add detail inside it. */
const BASE = new Set(["residential", "commercial", "industrial", "campus"]);
const URBAN = new Set(["residential", "commercial", "industrial"]);
/** New features: class, kind, smallest and largest area (m²). */
const ADD: Array<[number, string, number, number]> = [
  [COVER.green, "garden", 60, Infinity], [COVER.water, "pool", 8, 600], [COVER.dry, "dirt", 250, Infinity], [COVER.paved, "paving", 300, Infinity],
];

/** Correct the ground features in place from the cover; returns a one-line summary. */
export function correctGround(features: Feature[], c: Cover): string {
  // 1. relabel mapped areas the cover clearly contradicts
  const changed: Record<string, number> = {};
  for (const f of features) if (f.r && (GREEN.has(f.k) || PAVED.has(f.k) || FIELDS.has(f.k))) {
    const n = new Array(RAISED_FLAG * 2).fill(0);
    cells(c, f.r, (i) => n[c.cls[i]]++);
    const known = n[1] + n[2] + n[3] + n[4] + n[5];
    if (known < 30) continue;
    let k = f.k;
    if (GREEN.has(f.k) && n[COVER.paved] / known > 0.55) k = "paving";
    else if (f.k === "park" && n[COVER.dry] / known > 0.55) k = "scrub";
    else if (PAVED.has(f.k) && n[COVER.green] / known > 0.6) k = "park";
    else if (FIELDS.has(f.k) && n[COVER.dry] / known > 0.55) k = "arable";
    if (k !== f.k) { changed[`${f.k}->${k}`] = (changed[`${f.k}->${k}`] ?? 0) + 1; f.k = k; }
  }
  // 2. what the map already says: every specific area, and every road, path and rail at its width
  const covered = new Uint8Array(c.w * c.h), urban = new Uint8Array(c.w * c.h);
  for (const f of features) {
    if (f.r && !BASE.has(f.k)) cells(c, f.r, (i) => { covered[i] = 1; });
    if (f.r && URBAN.has(f.k)) cells(c, f.r, (i) => { urban[i] = 1; });
    if (f.l && f.k !== "shore") stroke(c, f.l, f.w ?? 3, (i) => { covered[i] = 1; });
  }
  // 3. what the cover shows in the gaps: gardens, pools, bare lots, paved yards
  const added: Record<string, number> = {};
  const toEnu = (p: number[]): P2 => [Math.round((c.x0 + p[0] * c.m) * 10) / 10, Math.round((c.y0 + p[1] * c.m) * 10) / 10];
  const area = (r: P2[]) => Math.abs(r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  for (const [cls, kind, min, max] of ADD) {
    const mask = new Uint8Array(c.w * c.h);
    for (let i = 0; i < mask.length; i++) mask[i] = c.cls[i] === cls && !covered[i] ? 1 : 0;
    // opening drops speckle and 1–2 cell strips; for gardens a closing then rounds the patches and fills gaps
    const r = cls === COVER.green ? 2 : cls === COVER.water ? 0 : 1;
    for (const grow of [...Array(r).fill(false), ...Array(r).fill(true)]) morph(mask, c.w, c.h, grow);
    if (cls === COVER.green) for (const grow of [true, true, false, false]) morph(mask, c.w, c.h, grow);
    for (let i = 0; i < mask.length; i++) if (covered[i]) mask[i] = 0; // the closing must not spill onto mapped areas
    for (const poly of tracePolygons(mask, c.w, c.h, Math.ceil(min / c.m ** 2))) {
      const rings = poly.map((ring) => ring.map(toEnu)), A = area(rings[0]);
      if (A < min || A > max) continue;
      // bare ground in town is a lot; out of town it is dry scrub
      const [cx, cy] = poly[0][0], k = kind === "dirt" && !urban[Math.min(c.h - 1, cy) * c.w + Math.min(c.w - 1, cx)] ? "scrub" : kind;
      features.push({ k, r: rings });
      added[k] = (added[k] ?? 0) + 1;
    }
  }
  return `relabelled ${JSON.stringify(changed)}, added ${JSON.stringify(added)}`;
}

/** Exposed rock: slopes steeper than 30° where the cover is bare (paved or dry), not vegetation. ENU rings. */
export function cliffs(c: Cover, ground: (x: number, y: number) => number): P2[][] {
  const STEP = 4, SLOPE = 0.58, MIN_M2 = 150; // m per block, tan 30°
  const n = Math.round(STEP / c.m), W = Math.floor(c.w / n), H = Math.floor(c.h / n), mask = new Uint8Array(W * H);
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    let bare = 0, all = 0;
    for (let j = by * n; j < (by + 1) * n; j++) for (let i = bx * n; i < (bx + 1) * n; i++) {
      const k = c.cls[j * c.w + i], cls = k & (RAISED_FLAG - 1);
      if (k >= RAISED_FLAG || cls === COVER.unknown) continue; // trees, roofs: no evidence
      all++;
      if (cls === COVER.paved || cls === COVER.dry) bare++;
    }
    if (all < (n * n) / 3 || bare < all * 0.6) continue;
    const x = c.x0 + (bx + 0.5) * STEP, y = c.y0 + (by + 0.5) * STEP;
    const gx = (ground(x + STEP, y) - ground(x - STEP, y)) / (2 * STEP), gy = (ground(x, y + STEP) - ground(x, y - STEP)) / (2 * STEP);
    if (Math.hypot(gx, gy) > SLOPE) mask[by * W + bx] = 1;
  }
  return tracePolygons(mask, W, H, Math.ceil(MIN_M2 / STEP ** 2)).map((poly) =>
    poly[0].slice(0, -1).map(([px, py]): P2 => [c.x0 + px * STEP, c.y0 + py * STEP]));
}
