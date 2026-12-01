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
import { boxTouchesOutline } from "./outline.ts";
import { RAW } from "./paths.ts";
import { fromUtm, toUtm } from "./utm.ts";

const DIR = join(RAW, "bayern");
const UA = { "User-Agent": "isometric-world/0.3 (open-data isometric map)" };
const HOSTS = ["https://download1.bayernwolke.de", "https://download2.bayernwolke.de"];
const LOTS = "https://geodaten.bayern.de/odd/m/8/baeume3d/kml/Einzelbaumstandorte.kml";

type Product = "lod2" | "dgm1";
/** tile size (km), remote path, local file of a tile by its south-west corner (km) */
const SPEC: Record<Product, { km: number; url: (e: number, n: number) => string; file: (e: number, n: number) => string }> = {
  lod2: { km: 2, url: (e, n) => `/a/lod2/citygml/${e}_${n}.gml`, file: (e, n) => join(DIR, "lod2", `${e}_${n}.gml.gz`) },
  dgm1: { km: 1, url: (e, n) => `/a/dgm/dgm1/${e}_${n}.tif`, file: (e, n) => join(DIR, "dgm1", `${e}_${n}.tif`) },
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
      writeFileSync(`${file}.${process.pid}.tmp`, p === "lod2" ? gzipSync(buf) : buf);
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

export { fromUtm, toUtm };
