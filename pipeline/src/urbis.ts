/**
 * Brussels (sources "bxl"): UrbIS - 3D Constructions (Paradigm, the Brussels Region's informatics centre), the region's
 * LoD2 building model, open data under CC0 (metadata record e9ec2aa4-cffd-11ee-bccc-00090ffe0001 on
 * metadata.datastore.brussels). The release read here is the one of 7 November 2026: one zip for the whole region
 * holding one zip per 1 km tile of the Belgian Lambert 72 grid (EPSG:31370), each with Esri Shapefiles of MultiPatch
 * solids (BuildingSolids: one record per building, LoD2; heights above sea level, TAW/DNG).
 *
 *   data/raw/urbis3d/UrbISBuildings3D_SHP_<date>.zip   the region's release, as published (~460 MB)
 *   data/raw/urbis3d/tiles/<tile>.zip                  the 1 km tiles an area needs, unpacked once from it
 *
 * The solids are read by zg3d.ts (the same format as Zagreb's ZG3D): faces re-wound so roofs face up, the footprint
 * from the ground faces, then moved to the terrain in scene.ts. The engineering works (bridges, tunnels) are left
 * out: OSM draws the bridges.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Lod2Building, type V3 } from "./lod2.ts";
import { RAW } from "./paths.ts";
import { multipatchRecord, zg3dBuilding } from "./zg3d.ts";

type BBox = [number, number, number, number];

const DIR = join(RAW, "urbis3d"), TILES = join(DIR, "tiles");
/** the release: its date is the one to credit (ATTRIBUTION.md) */
export const URBIS_DATE = "20261107";
const RELEASE = join(DIR, `UrbISBuildings3D_SHP_${URBIS_DATE}.zip`);
const URL = `https://urbisdownload.datastore.brussels/UrbIS/Vector/M8/UrbIS-Buildings3D/SHP/UrbISBuildings3D_31370_SHP_04000_${URBIS_DATE}.zip`;
const UA = { "User-Agent": "isometric-world/0.3 (open-data isometric map)" };

/** Download the region's release once (re-download: delete the zip). */
export async function downloadUrbis3d() {
  if (existsSync(RELEASE)) return;
  mkdirSync(DIR, { recursive: true });
  const r = await fetch(URL, { headers: UA, signal: AbortSignal.timeout(3_600_000) });
  if (!r.ok) throw new Error(`UrbIS 3D: ${URL}: HTTP ${r.status}`);
  writeFileSync(`${RELEASE}.tmp`, Buffer.from(await r.arrayBuffer()));
  renameSync(`${RELEASE}.tmp`, RELEASE);
  console.log(`  urbis 3d: ${URL.split("/").pop()}`);
}

/**
 * Belgian Lambert 72 (EPSG:31370, BD72 on the International 1924 ellipsoid) easting, northing -> WGS84 [lat, lon]
 * (deg): the inverse conformal conic, then EPSG's "BD72 to WGS 84 (3)" (a 7-parameter Helmert, coordinate frame,
 * ~1 m; the first transformation PROJ picks for Belgium onshore). Height is not changed.
 */
export function fromLambert72(x: number, y: number): [number, number] {
  const R = Math.PI / 180, a = 6378388, f = 1 / 297, e2 = f * (2 - f), e = Math.sqrt(e2);
  const p1 = 49.8333339 * R, p2 = 51.16666723333333 * R, l0 = 4.367486666666666 * R, FE = 150000.013, FN = 5400088.438;
  const m = (p: number) => Math.cos(p) / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const t = (p: number) => Math.tan(Math.PI / 4 - p / 2) / ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2);
  const n = (Math.log(m(p1)) - Math.log(m(p2))) / (Math.log(t(p1)) - Math.log(t(p2)));
  const F = m(p1) / (n * t(p1) ** n); // latitude of origin 90°: r0 = 0
  const dx = x - FE, dy = -(y - FN);
  const r = Math.hypot(dx, dy), tt = (r / (a * F)) ** (1 / n), th = Math.atan2(dx, dy);
  let p = Math.PI / 2 - 2 * Math.atan(tt);
  for (let i = 0; i < 8; i++) p = Math.PI / 2 - 2 * Math.atan(tt * ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2));
  const l = th / n + l0;
  // BD72 geodetic -> ECEF (International 1924), Helmert (coordinate frame) -> ECEF WGS84 -> geodetic
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const X = N * Math.cos(p) * Math.cos(l), Y = N * Math.cos(p) * Math.sin(l), Z = N * (1 - e2) * Math.sin(p);
  const as = R / 3600, rx = -0.3366 * as, ry = 0.457 * as, rz = -1.8422 * as, s = 1 + -1.2747e-6;
  const X2 = -106.8686 + s * (X + rz * Y - ry * Z), Y2 = 52.2978 + s * (-rz * X + Y + rx * Z), Z2 = -103.7239 + s * (ry * X - rx * Y + Z);
  const A = 6378137, F2 = 1 / 298.257223563, E2 = F2 * (2 - F2), P = Math.hypot(X2, Y2);
  let lat = Math.atan2(Z2, P * (1 - E2));
  for (let i = 0; i < 6; i++) { const Nn = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2), h = P / Math.cos(lat) - Nn; lat = Math.atan2(Z2, P * (1 - (E2 * Nn) / (Nn + h))); }
  return [lat / R, Math.atan2(Y2, X2) / R];
}

/** Names of the 1 km tiles in the release ("149170": the tile's south-west corner at 149 km E, 170 km N). */
function tileNames(): string[] {
  if (!existsSync(RELEASE)) throw new Error("run: npm run fetch (UrbIS 3D release missing)");
  return execFileSync("unzip", ["-Z1", RELEASE], { encoding: "utf8" }).split("\n")
    .map((m) => /_SHP_(\d{6})_\d{8}\.zip$/.exec(m)?.[1]).filter((t): t is string => !!t);
}
/** The tile's zip, unpacked from the release once. */
function tileZip(t: string): string {
  const out = join(TILES, `${t}.zip`);
  if (existsSync(out)) return out;
  mkdirSync(TILES, { recursive: true });
  const buf = execFileSync("unzip", ["-p", RELEASE, `UrbISBuildings3D_31370_SHP_${t}_${URBIS_DATE}.zip`], { maxBuffer: 2 ** 31 - 1 });
  writeFileSync(`${out}.tmp`, buf);
  renameSync(`${out}.tmp`, out);
  return out;
}

/** One text field of every record of a dBASE table, in record order. */
function dbfField(b: Buffer, field: string): string[] {
  const n = b.readUInt32LE(4), hl = b.readUInt16LE(8), rl = b.readUInt16LE(10);
  let off = 1, at = -1, len = 0;
  for (let o = 32; o < hl - 1; o += 32) {
    const name = b.toString("latin1", o, o + 11).replace(/\0.*$/, ""), l = b[o + 16];
    if (name === field) { at = off; len = l; }
    off += l;
  }
  if (at < 0) throw new Error(`dbf: no field ${field}`);
  return Array.from({ length: n }, (_, i) => b.toString("utf8", hl + i * rl + at, hl + i * rl + at + len).trim());
}

/**
 * Every UrbIS building whose centre lies in `bbox` ([s, w, n, e]), as LoD2 meshes in the camera's ENU frame;
 * `geoid` turns heights above sea level into ellipsoid heights. A building is read once even where tiles overlap.
 */
export function urbisBuildings(bbox: BBox, geoid: number): Lod2Building[] {
  const [S, W, N, E] = bbox, out: Lod2Building[] = [], seen = new Set<string>();
  const toLonLat = (x: number, y: number): [number, number] => { const [lat, lon] = fromLambert72(x, y); return [lon, lat]; };
  for (const t of tileNames()) {
    // the tile's box (with 100 m for buildings reaching past it) in lat/lon
    const x0 = Number(t.slice(0, 3)) * 1000 - 100, y0 = Number(t.slice(3)) * 1000 - 100, x1 = x0 + 1200, y1 = y0 + 1200;
    const cs = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => fromLambert72(x, y));
    if (Math.max(...cs.map((c) => c[0])) < S || Math.min(...cs.map((c) => c[0])) > N
      || Math.max(...cs.map((c) => c[1])) < W || Math.min(...cs.map((c) => c[1])) > E) continue;
    const zip = tileZip(t);
    const members = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).split("\n");
    const shpName = members.find((m) => /_BuildingSolids\.shp$/.test(m)), dbfName = members.find((m) => /_BuildingSolids\.dbf$/.test(m));
    if (!shpName || !dbfName) continue;
    const shp = execFileSync("unzip", ["-p", zip, shpName], { maxBuffer: 2 ** 31 - 1 });
    const ids = dbfField(execFileSync("unzip", ["-p", zip, dbfName], { maxBuffer: 2 ** 31 - 1 }), "INSPIRE_ID");
    let i = 0;
    for (let o = 100; o + 8 <= shp.length; i++) {
      const rec = multipatchRecord(shp, o, toLonLat);
      o = rec.next;
      const id = ids[i] ?? `${t}/${rec.id}`;
      if (seen.has(id) || !rec.polys.length) continue;
      let lon = 0, lat = 0, k = 0;
      for (const poly of rec.polys) for (const p of poly[0]) { lon += p[0]; lat += p[1]; k++; }
      lon /= k; lat /= k;
      if (lat < S || lat > N || lon < W || lon > E) continue;
      seen.add(id);
      const b = zg3dBuilding(`urbis/${id.split("/").pop()}`, rec.polys as V3[][][], [lat, lon], geoid);
      if (b) out.push(b);
    }
  }
  return out;
}
