/**
 * Bayerische Vermessungsverwaltung open data (https://geodaten.bayern.de/opengeodata/, CC BY 4.0,
 * "Bayerische Vermessungsverwaltung – www.geodaten.bayern.de"), for regions with sources "bayern". Everything is
 * on the ETRS89/UTM32 grid (EPSG:25832), heights NHN (DHHN2016), served from download1/2.bayernwolke.de:
 *
 *   lod2    3D buildings with roof shapes, CityGML 1.0 in the AdV profile (the same schema as LGL's: ALKIS
 *           functions, roof types, measured heights), 2 km × 2 km tiles named by their south-west corner in km
 *           (even easting, even northing): a/lod2/citygml/<E>_<N>.gml; kept gzipped (≈ 10× smaller)
 *   dgm1    bare-earth terrain, 1 m, 1 km × 1 km float32 GeoTIFF (row 0 = north, nodata -9999): a/dgm/dgm1/<e>_<n>.tif
 *   trees   Einzelbäume: every tree of Bavaria found on the aerial survey (position, tree height, ground height), one
 *           GeoPackage per lot (≈ 40 × 26 km; Munich is lot 124028), a table per northing km "<N>_trees" with an
 *           R-tree; lots listed in Einzelbaumstandorte.kml
 *
 * Downloads go to data/raw/bayern/<product>/.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import sharp from "sharp";
import { crownRadii, type Crown } from "./canopy.ts";
import { fitBuilding } from "./fitroof.ts";
import { capOf, Footprints, notABuilding, type OsmOutline, osmKind } from "./gugik.ts";
import { LGL_LOD2, type Lod2Building, meshOf, type Surface } from "./lod2.ts";
import { boxTouchesOutline } from "./outline.ts";
import { RAW } from "./paths.ts";
import { fromUtm, toUtm } from "./utm.ts";

const DIR = join(RAW, "bayern");
const UA = { "User-Agent": "isometric-world/0.3 (open-data isometric map)" };
const HOSTS = ["https://download1.bayernwolke.de", "https://download2.bayernwolke.de"];
const LOTS = "https://geodaten.bayern.de/odd/m/8/baeume3d/kml/Einzelbaumstandorte.kml";

type Product = "lod2" | "dgm1" | "dop40" | "dom20";
/** tile size (km), remote path, local file of a tile by its south-west corner (km) */
const SPEC: Record<Product, { km: number; url: (e: number, n: number) => string; file: (e: number, n: number) => string }> = {
  lod2: { km: 2, url: (e, n) => `/a/lod2/citygml/${e}_${n}.gml`, file: (e, n) => join(DIR, "lod2", `${e}_${n}.gml.gz`) },
  dgm1: { km: 1, url: (e, n) => `/a/dgm/dgm1/${e}_${n}.tif`, file: (e, n) => join(DIR, "dgm1", `${e}_${n}.tif`) },
  dom20: { km: 1, url: (e, n) => `/a/dom20/DOM/32${e}_${n}_20_DOM.tif`, file: (e, n) => join(DIR, "dom20", `${e}_${n}.tif`) },
  dop40: { km: 1, url: (e, n) => `/a/dop40/data/32${e}_${n}.tif`, file: (e, n) => join(DIR, "dop40", `${e}_${n}.jpg`) },
};

/** UTM32 extent of a bbox [s, w, n, e]: [minE, minN, maxE, maxN] (m). */
function utmBox([s, w, n, e]: number[]) {
  const pts = [[s, w], [s, e], [n, w], [n, e]].map(([la, lo]) => toUtm(la, lo));
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}

/** South-west corners (km) of a product's tiles covering a bbox [s, w, n, e] and touching the region's outline. */
export function tiles(p: Product, bbox: number[]): Array<[number, number]> {
  const { km } = SPEC[p], [e0, n0, e1, n1] = utmBox(bbox).map((v) => v / 1000);
  const out: Array<[number, number]> = [];
  for (let E = Math.floor(e0 / km) * km; E < e1; E += km)
    for (let N = Math.floor(n0 / km) * km; N < n1; N += km) {
      const c = [[E, N], [E + km, N + km]].map(([e, n]) => fromUtm(e * 1000, n * 1000));
      if (boxTouchesOutline([c[0][0], c[0][1], c[1][0], c[1][1]])) out.push([E, N]);
    }
  return out;
}

/** GET with retries on either mirror; null on 404 (no tile there: outside Bavaria). */
async function get(path: string): Promise<Buffer | null> {
  for (let attempt = 1; ; attempt++) {
    const host = HOSTS[(attempt - 1) % HOSTS.length];
    try {
      const r = await fetch(host + path, { headers: UA, signal: AbortSignal.timeout(900_000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (err) {
      if (attempt === 6) throw new Error(`${host}${path}: ${(err as Error).message}`);
      await new Promise((res) => setTimeout(res, 3000 * attempt));
    }
  }
}

/** Download a product's tiles covering a bbox (skips ones already there), four at a time. */
export async function download(p: Product, bbox: number[]) {
  const spec = SPEC[p];
  mkdirSync(join(DIR, p), { recursive: true });
  const todo = tiles(p, bbox).filter(([e, n]) => !existsSync(spec.file(e, n)) && !existsSync(`${spec.file(e, n)}.none`));
  let done = 0;
  const total = todo.length;
  const worker = async () => {
    for (let t = todo.shift(); t; t = todo.shift()) {
      const [e, n] = t, file = spec.file(e, n), buf = await get(spec.url(e, n));
      done++;
      // a tile Bavaria doesn't have is remembered, so the next run doesn't ask again
      if (!buf) { writeFileSync(`${file}.none`, ""); console.log(`  ${p} ${e}_${n}: none (outside Bavaria?)`); continue; }
      // a temp name per process: two fetches of overlapping areas may download the same tile at once
      writeFileSync(`${file}.${process.pid}.tmp`, p === "lod2" ? gzipSync(buf) : p === "dop40" ? await sharp(buf).resize(4000, 4000).jpeg({ quality: 88 }).toBuffer() : buf);
      renameSync(`${file}.${process.pid}.tmp`, file);
      console.log(`  ${p} ${e}_${n} (${done}/${total})`);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

/** 1000×1000 float32 raster of a 1 km DGM1 cell, row 0 = north, NaN where missing. */
async function raster(e: number, n: number): Promise<Float32Array | null> {
  const file = SPEC.dgm1.file(e, n);
  if (!existsSync(file)) return null;
  const { data, info } = await sharp(file).extractChannel(0).raw({ depth: "float" }).toBuffer({ resolveWithObject: true });
  if (info.width !== 1000 || info.height !== 1000) throw new Error(`${file}: ${info.width}×${info.height}`);
  const out = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
  for (let i = 0; i < out.length; i++) if (out[i] < -1000) out[i] = NaN; // nodata -9999
  return out;
}

/** UTM32 DGM1 sampler over every 1 km cell touching a bbox: (east, north) -> height NHN (bilinear on 1 m pixel
 *  centres); the same contract as lgl.ts rasterSampler. */
export async function rasterSampler(_p: "dgm1", bbox: number[]) {
  const cells = new Map<string, Float32Array | null>();
  for (const [e, n] of tiles("dgm1", bbox)) cells.set(`${e}_${n}`, await raster(e, n));
  const px = (x: number, y: number) => {
    const e = Math.floor(x / 1000), n = Math.floor(y / 1000), c = cells.get(`${e}_${n}`);
    if (!c) return NaN;
    return c[(999 - Math.floor(y - n * 1000)) * 1000 + Math.floor(x - e * 1000)];
  };
  const at = (east: number, north: number) => {
    const fx = east - 0.5, fy = north - 0.5, ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const v00 = px(ix, iy), v10 = px(ix + 1, iy), v01 = px(ix, iy + 1), v11 = px(ix + 1, iy + 1);
    return (v00 * (1 - ax) + v10 * ax) * (1 - ay) + (v01 * (1 - ax) + v11 * ax) * ay;
  };
  return { at, px };
}

export function orthoChunks(bbox: number[]): Array<{ e: number; n: number; size: number; px: number; file: string }> {
  return tiles("dop40", bbox).filter(([e, n]) => existsSync(SPEC.dop40.file(e, n)))
    .map(([e, n]) => ({ e: e * 1000, n: n * 1000, size: 1000, px: 0.25, file: SPEC.dop40.file(e, n) }));
}

/** Every LoD2 CityGML document (2 km tile) touching a bbox, as text; parse with lod2.ts parseLod2 (its default
 *  source, LGL_LOD2, is the same AdV profile on the same grid and datum). */
export function* lod2Files(bbox: number[]): Generator<{ name: string; xml: string }> {
  for (const [e, n] of tiles("lod2", bbox)) {
    const file = SPEC.lod2.file(e, n);
    if (existsSync(file)) yield { name: `LoD2_32_${e}_${n}_2_BY.gml`, xml: gunzipSync(readFileSync(file)).toString("utf8") };
  }
}

/** The Einzelbäume lots (GeoPackage URL, lon/lat extent) whose extent overlaps a bbox [s, w, n, e]. */
async function lots(bbox: number[]) {
  const index = join(DIR, "trees", "lots.kml");
  if (!existsSync(index)) {
    mkdirSync(join(DIR, "trees"), { recursive: true });
    const r = await fetch(LOTS, { headers: UA });
    if (!r.ok) throw new Error(`${LOTS}: HTTP ${r.status}`);
    writeFileSync(index, Buffer.from(await r.arrayBuffer()));
  }
  const [s, w, n, e] = bbox, out: Array<{ name: string; url: string }> = [];
  for (const pm of readFileSync(index, "utf8").split(/<Placemark\b/).slice(1)) {
    const url = pm.match(/https:[^&"<\s]+_baeume\.gpkg/)?.[0];
    const pts = [...pm.matchAll(/<coordinates>([\s\S]*?)<\/coordinates>/g)].flatMap((m) => m[1].trim().split(/\s+/).map((t) => t.split(",").map(Number)));
    if (!url || !pts.length) continue;
    const lo = pts.map((p) => p[0]), la = pts.map((p) => p[1]);
    if (Math.max(...la) < s || Math.min(...la) > n || Math.max(...lo) < w || Math.min(...lo) > e) continue;
    out.push({ name: pm.match(/<name>([^<]*)/)?.[1] ?? url, url });
  }
  return out;
}

/** Download the Einzelbäume lots overlapping a bbox (skips ones already there; 200 MB – 1 GB each). */
export async function downloadTrees(bbox: number[]) {
  for (const { name, url } of await lots(bbox)) {
    const file = join(DIR, "trees", url.split("/").pop()!);
    if (existsSync(file)) continue;
    console.log(`  trees: lot ${name} (${url})`);
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(3_600_000) });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    writeFileSync(`${file}.${process.pid}.tmp`, Buffer.from(await r.arrayBuffer()));
    renameSync(`${file}.${process.pid}.tmp`, file);
  }
}

/** The points of a GeoPackage geometry (header with optional envelope, then WKB Point or MultiPoint, 2D or with z): x, y. */
function gpkgPoints(b: Uint8Array): Array<[number, number]> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const env = [0, 32, 48, 48, 64][(b[3] >> 1) & 7] ?? 0;
  const point = (o: number): [number, number] => { const le = b[o] === 1; return [v.getFloat64(o + 5, le), v.getFloat64(o + 13, le)]; };
  const o = 8 + env, le = b[o] === 1, type = v.getUint32(o + 1, le) % 1000;
  if (type === 1) return [point(o)];
  if (type !== 4) return [];
  // MultiPoint: count, then each point as its own WKB Point (with z: 8 more bytes per point)
  const n = v.getUint32(o + 5, le), out: Array<[number, number]> = [];
  for (let i = 0, q = o + 9; i < n; i++) {
    const dims = v.getUint32(q + 1, b[q] === 1) >= 1000 ? 3 : 2;
    out.push(point(q));
    q += 5 + 8 * dims;
  }
  return out;
}

/**
 * Tree crowns from Einzelbäume in a bbox [s, w, n, e] (UTM32 metres, like canopy.ts crowns): each tree's position
 * and measured height, its radius from its height and its neighbours (canopy.ts crownRadii). Trees standing inside
 * a building footprint (`blocked`, UTM32) are left out: the renderer stands every crown on the ground.
 */
export async function treeCrowns(bbox: number[], blocked: Array<Array<[number, number]>> = []): Promise<Crown[]> {
  const { DatabaseSync } = await import("node:sqlite");
  const [e0, n0, e1, n1] = utmBox(bbox), out: Crown[] = [];
  const seen = new Set<string>();
  for (const { url } of await lots(bbox)) {
    const file = join(DIR, "trees", url.split("/").pop()!);
    if (!existsSync(file)) { console.log(`  no ${file}: run fetch for the trees`); continue; }
    const db = new DatabaseSync(file, { readOnly: true });
    // the lots differ: a table per northing km ("5334_trees") or one for the lot ("Baumstandorte"), key fid or id, points or
    // multipoints; every geometry table is read through its R-tree
    const layers = db.prepare("SELECT table_name AS t, column_name AS c FROM gpkg_geometry_columns").all() as Array<{ t: string; c: string }>;
    for (const { t, c } of layers) {
      const N = /^(\d+)_trees$/.exec(t)?.[1];
      if (N && (Number(N) < Math.floor(n0 / 1000) || Number(N) > Math.floor(n1 / 1000))) continue; // a km row outside the area
      const pk = (db.prepare(`PRAGMA table_info("${t}")`).all() as Array<{ name: string; pk: number }>).find((col) => col.pk === 1)?.name ?? "fid";
      const rows = db.prepare(`SELECT t."${c}" AS g, t.baumhoehe AS h FROM "${t}" t JOIN "rtree_${t}_${c}" r ON r.id = t."${pk}"
        WHERE r.maxx >= ? AND r.minx <= ? AND r.maxy >= ? AND r.miny <= ?`).all(e0, e1, n0, n1) as Array<{ g: Uint8Array; h: number }>;
      for (const { g, h } of rows) for (const [e, n] of gpkgPoints(g)) {
        const k = `${e.toFixed(1)}_${n.toFixed(1)}`;
        if (!(h > 0) || seen.has(k) || e < e0 || e > e1 || n < n0 || n > n1) continue; // neighbouring lots may share their edge trees
        seen.add(k);
        out.push({ e, n, r: 0, h });
      }
    }
    db.close();
  }
  // building footprints in a 20 m hash: a tree inside one is dropped
  const cell = new Map<string, Array<{ r: Array<[number, number]>; b: number[] }>>();
  for (const r of blocked) {
    const xs = r.map((q) => q[0]), ys = r.map((q) => q[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    for (let x = Math.floor(b[0] / 20); x <= Math.floor(b[2] / 20); x++) for (let y = Math.floor(b[1] / 20); y <= Math.floor(b[3] / 20); y++) {
      const k = `${x}_${y}`; if (!cell.has(k)) cell.set(k, []); cell.get(k)!.push({ r, b });
    }
  }
  const onRoof = (c: Crown) => (cell.get(`${Math.floor(c.e / 20)}_${Math.floor(c.n / 20)}`) ?? [])
    .some(({ r, b }) => c.e >= b[0] && c.e <= b[2] && c.n >= b[1] && c.n <= b[3] && insideRing([c.e, c.n], r));
  return crownRadii(out.filter((c) => !onRoof(c)));
}

function insideRing([x, y]: [number, number], r: Array<[number, number]>) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

async function domCell(e: number, n: number): Promise<Float32Array | null> {
  const file = SPEC.dom20.file(e, n);
  if (!existsSync(file)) return null;
  const { data, info } = await sharp(file).extractChannel(0).raw({ depth: "float" }).toBuffer({ resolveWithObject: true });
  const v = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)), W = info.width, out = new Float32Array(2500 * 2500);
  for (let y = 0; y < 2500; y++) for (let x = 0; x < 2500; x++) {
    let m = -Infinity;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) m = Math.max(m, v[(2 * y + dy) * W + 2 * x + dx]);
    out[y * 2500 + x] = m < -1000 ? NaN : m;
  }
  return out;
}

export async function missingBuildings(have: Lod2Building[], osm: OsmOutline[], bbox: number[], geoid: number): Promise<Lod2Building[]> {
  const terrain = (await rasterSampler("dgm1", bbox)).at, cells = new Map<string, Float32Array | null>();
  const surface = (x: number, y: number) => {
    const c = cells.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`);
    if (!c) return NaN;
    return c[(2499 - Math.floor((y % 1000) / 0.4)) * 2500 + Math.floor((x % 1000) / 0.4)];
  };
  const index = new Footprints(), [e0, n0, e1, n1] = utmBox(bbox), added: Lod2Building[] = [];
  for (const b of have) for (const r of b.xy) index.add(r);
  const todo = osm.filter((o) => !notABuilding(o.tags)).map((o) => ({ o, ring: o.ring.map(([la, lo]) => toUtm(la, lo) as [number, number]) }))
    .filter(({ ring }) => { const c = ring[0]; return ring.length >= 4 && c[0] >= e0 && c[0] <= e1 && c[1] >= n0 && c[1] <= n1; })
    .sort((a, b) => Math.floor(a.ring[0][0] / 1000) - Math.floor(b.ring[0][0] / 1000) || Math.floor(a.ring[0][1] / 1000) - Math.floor(b.ring[0][1] / 1000));
  let unseen = 0;
  for (const { o, ring } of todo) {
    if (index.covered(ring) > 0.3) continue;
    const keys = new Set(ring.map(([x, y]) => `${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`));
    for (const k of keys) if (!cells.has(k)) { const [e, n] = k.split("_").map(Number); cells.set(k, await domCell(e, n)); }
    for (const k of [...cells.keys()]) if (cells.size > 6 && !keys.has(k)) cells.delete(k);
    const [kind] = osmKind(o.tags), storeys = parseInt(o.tags["building:levels"]) || 0;
    if (o.tags.building === "grandstand") {
      const m = terraced(o.id, ring, surface, terrain, geoid);
      if (m) { added.push(m); index.add(ring); }
      continue;
    }
    const f = fitBuilding(ring, { surface, terrain }, o.tags.man_made ? 60 : capOf(kind, storeys));
    if (!f) { unseen++; continue; }
    const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
    const m = meshOf(o.id, "", f.roofType, [], f.surfaces, fromUtm(c[0], c[1]), geoid, LGL_LOD2);
    if (!m) continue;
    Object.assign(m, { kind, ...(storeys ? { storeys } : {}) });
    added.push(m); index.add(ring);
  }
  console.log(`  missing buildings: +${added.length} OSM outlines fitted to DOM20 (${unseen} without a roof in it)`);
  return added;
}

export async function standHeights(pts: Array<[number, number]>, r: number, bbox: number[]): Promise<number[]> {
  const terrain = (await rasterSampler("dgm1", bbox)).at, cells = new Map<string, Float32Array | null>(), out: number[] = [];
  for (const [e, n] of pts) {
    let top = -Infinity;
    for (let y = n - r; y <= n + r; y += 0.4) for (let x = e - r; x <= e + r; x += 0.4) {
      const k = `${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`;
      if (!cells.has(k)) { const [ce, cn] = k.split("_").map(Number); cells.set(k, await domCell(ce, cn)); }
      const c = cells.get(k);
      if (c) top = Math.max(top, c[(2499 - Math.floor((y % 1000) / 0.4)) * 2500 + Math.floor((x % 1000) / 0.4)]);
    }
    out.push(top - terrain(e, n));
  }
  return out;
}

function terraced(id: string, ring: Array<[number, number]>, surface: (x: number, y: number) => number, terrain: (x: number, y: number) => number, geoid: number): Lod2Building | null {
  const inRing = (x: number, y: number) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > y) !== (ring[j][1] > y) && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  let xx = 0, xy = 0, yy = 0;
  for (const [x, y] of ring) { xx += (x - cx) ** 2; xy += (x - cx) * (y - cy); yy += (y - cy) ** 2; }
  const t = 0.5 * Math.atan2(2 * xy, xx - yy), u = [Math.cos(t), Math.sin(t)], v = [-u[1], u[0]];
  const loc = ring.map(([x, y]) => [(x - cx) * u[0] + (y - cy) * u[1], (x - cx) * v[0] + (y - cy) * v[1]]);
  const [a0, a1] = [Math.min(...loc.map((q) => q[0])), Math.max(...loc.map((q) => q[0]))], [b0, b1] = [Math.min(...loc.map((q) => q[1])), Math.max(...loc.map((q) => q[1]))];
  const P = (a: number, b: number) => [cx + u[0] * a + v[0] * b, cy + u[1] * a + v[1] * b];
  const base = Math.min(...ring.map(([x, y]) => terrain(x, y)).filter(Number.isFinite));
  if (!Number.isFinite(base)) return null;
  const surfaces: Surface[] = [], DA = 1.6, DB = 0.8;
  for (let a = a0; a < a1; a += DA) for (let b = b0; b < b1; b += DB) {
    const [mx, my] = P(a + DA / 2, b + DB / 2);
    if (!inRing(mx, my)) continue;
    const hs = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.5]].map(([fa, fb]) => surface(...(P(a + DA * fa, b + DB * fb) as [number, number]))).filter(Number.isFinite).sort((p, q) => p - q);
    if (!hs.length) continue;
    const top = hs[hs.length >> 1];
    if (top - base < 0.5 || top - base > 40) continue;
    const c = [P(a, b), P(a + DA, b), P(a + DA, b + DB), P(a, b + DB)];
    surfaces.push({ kind: "RoofSurface", rings: [c.flatMap(([x, y]) => [x, y, top])] });
    for (let i = 0; i < 4; i++) { const A = c[i], B = c[(i + 1) % 4]; surfaces.push({ kind: "WallSurface", rings: [[A[0], A[1], base, B[0], B[1], base, B[0], B[1], top, A[0], A[1], top]] }); }
  }
  if (!surfaces.length) return null;
  surfaces.push({ kind: "GroundSurface", rings: [ring.flatMap(([x, y]) => [x, y, base])] });
  const m = meshOf(id, "", "1000", [], surfaces, fromUtm(cx, cy), geoid, LGL_LOD2);
  if (m) Object.assign(m, { kind: "other", look: { roof: [0.74, 0.75, 0.77], wall: [0.8, 0.8, 0.78], style: 4, bare: 1 } });
  return m;
}

export { fromUtm, toUtm };
