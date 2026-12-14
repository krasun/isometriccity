/**
 * Open data for Campania (Italy), the inputs of regions with `sources: "campania"`. `fetch` downloads the PST and
 * CTR files into data/raw/pst/extracted and data/raw/ctr2020/extracted (sources/campania.fetch.ts, README "Agropoli");
 * the cadastre is fetched per area.
 *
 *   PST LiDAR 2 m    MASE, Piano Straordinario di Telerilevamento (CC BY 4.0): DTM and DSM First GeoTIFF sheets
 *                    (WGS84 lat/lon, heights above sea level): terrain, roofs, tree crowns
 *   CTR 2020         Regione Campania (CC BY 4.0): 5 m DTM sheets (ETRS89 / UTM 33N) where the LiDAR has no data,
 *                    and the DBT's buildings: what each one is (church, castle, tower, ruin…)
 *   Cadastre         Agenzia delle Entrate (CC BY 4.0): building footprints, traced from the INSPIRE WMS
 *                    "fabbricati" layer (the WFS serves only parcels)
 *
 * Roofs are fitted to the LiDAR surface model (fitroof.ts) in UTM 33N, as gugik.ts does for the outlines the
 * Polish 3D models lack.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { type Fitted, fitBuilding, type Heights } from "./fitroof.ts";
import { Footprints, type OsmOutline, capOf, notABuilding, osmKind } from "./gugik.ts";
import { type BuildingKind, type Lod2Building, type Lod2Source, meshOf, type Surface } from "./lod2.ts";
import { NOT_BUILDINGS } from "./landmarks.ts";
import { RAW } from "./paths.ts";
import { tracePolygons } from "./trace.ts";
import { fromUtm, toUtm } from "./utm.ts";

type P2 = [number, number];
const ZONE = 33;
export const toUtm33 = (lat: number, lon: number) => toUtm(lat, lon, ZONE);
export const fromUtm33 = (east: number, north: number) => fromUtm(east, north, ZONE);
const UTM33: Lod2Source = { toLatLon: fromUtm33 };
const UA = { "User-Agent": "isometric-world/0.3 (open-data isometric map)" };

// ---- PST LiDAR -----------------------------------------------------------------------------------------
const PST = join(RAW, "pst", "extracted");
interface Sheet { lon0: number; lat0: number; dx: number; dy: number; w: number; h: number; nodata: number; z: Float32Array }
/** Height above sea level at (lat, lon); NaN off the sheets or where the survey has no data (sea). */
export type Sampler = (lat: number, lon: number) => number;

/** Size, pixel scale, top-left corner and nodata from a (little- or big-endian) GeoTIFF header. */
function geoTags(file: string) {
  const b = readFileSync(file), le = b.toString("ascii", 0, 2) === "II";
  const u16 = (o: number) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (o: number) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  const f64 = (o: number) => (le ? b.readDoubleLE(o) : b.readDoubleBE(o));
  const ifd = u32(4), tags = new Map<number, { type: number; count: number; off: number }>();
  for (let i = 0; i < u16(ifd); i++) {
    const e = ifd + 2 + i * 12, type = u16(e + 2), count = u32(e + 4), size = ({ 2: 1, 3: 2, 4: 4, 12: 8 } as Record<number, number>)[type] ?? 1;
    tags.set(u16(e), { type, count, off: size * count <= 4 ? e + 8 : u32(e + 8) });
  }
  const num = (tag: number, k = 0) => { const t = tags.get(tag)!; return t.type === 3 ? u16(t.off + 2 * k) : t.type === 4 ? u32(t.off + 4 * k) : f64(t.off + 8 * k); };
  const nd = tags.get(42113);
  return {
    w: num(256), h: num(257), dx: num(33550, 0), dy: num(33550, 1), lon0: num(33922, 3), lat0: num(33922, 4),
    nodata: nd ? parseFloat(b.toString("ascii", nd.off, nd.off + nd.count - 1)) : -9999,
  };
}

const pstCache = new Map<string, Sampler>();
/** The PST sheets of one kind touching `bbox` [s, w, n, e]; contract 140 wins where two surveys overlap. */
async function pst(kind: "DTM" | "DSMFirst", [s, w, n, e]: number[]): Promise<Sampler> {
  const key = `${kind} ${[s, w, n, e].join(",")}`;
  if (pstCache.has(key)) return pstCache.get(key)!;
  const files = existsSync(PST) ? readdirSync(PST).filter((f) => f.endsWith(`_${kind}.tiff`) && statSync(join(PST, f)).size > 0) // an empty sheet: no data
    .sort((a, b) => Number(b.startsWith("campania_140")) - Number(a.startsWith("campania_140"))) : [];
  const sheets: Sheet[] = [];
  for (const f of files) {
    const g = geoTags(join(PST, f));
    if (g.lon0 > e || g.lon0 + g.w * g.dx < w || g.lat0 < s || g.lat0 - g.h * g.dy > n) continue;
    const data = await sharp(join(PST, f), { limitInputPixels: false }).extractChannel(0).raw({ depth: "float" }).toBuffer();
    sheets.push({ ...g, z: new Float32Array(data.buffer, data.byteOffset, data.length / 4) });
  }
  if (!sheets.length) console.log(`  pst ${kind}: no sheets in ${PST}`);
  const at: Sampler = (lat, lon) => {
    for (const t of sheets) {
      const ix = Math.floor((lon - t.lon0) / t.dx), iy = Math.floor((t.lat0 - lat) / t.dy);
      if (ix < 0 || iy < 0 || ix >= t.w || iy >= t.h) continue;
      const v = t.z[iy * t.w + ix];
      if (v !== t.nodata && v > -1000) return v;
    }
    return NaN;
  };
  pstCache.set(key, at);
  return at;
}

// ---- CTR 2020 ------------------------------------------------------------------------------------------
const CTR = join(RAW, "ctr2020", "extracted");

let dtm5: Sampler | null = null;
/** CTR 2020 5 m DTM (UTM 33N ASC sheets); NaN off the sheets. */
function ctrDtm(): Sampler {
  if (dtm5) return dtm5;
  const dir = join(CTR, "dtm");
  type Head = { ncols: number; nrows: number; xllcorner: number; yllcorner: number; cellsize: number; nodata_value: number };
  const sheets = !existsSync(dir) ? [] : readdirSync(dir).filter((f) => f.endsWith(".asc")).map((f) => {
    const text = readFileSync(join(dir, f), "latin1"), head = {} as Record<keyof Head, number>;
    let pos = 0;
    for (let k = 0; k < 6; k++) {
      const end = text.indexOf("\n", pos), [key, val] = text.slice(pos, end).trim().split(/\s+/);
      head[key.toLowerCase() as keyof Head] = Number(val);
      pos = end + 1;
    }
    const z = new Float32Array(head.ncols * head.nrows);
    let i = 0;
    for (const v of text.slice(pos).split(/\s+/)) if (v) z[i++] = Number(v);
    return { ...head, z };
  });
  dtm5 = (lat, lon) => {
    const [e, n] = toUtm33(lat, lon);
    for (const s of sheets) {
      const ix = Math.floor((e - s.xllcorner) / s.cellsize), iy = s.nrows - 1 - Math.floor((n - s.yllcorner) / s.cellsize);
      if (ix < 0 || iy < 0 || ix >= s.ncols || iy >= s.nrows) continue;
      const v = s.z[iy * s.ncols + ix];
      if (v !== s.nodata_value && v > -1000) return v;
    }
    return NaN;
  };
  return dtm5;
}

/** Every comune's DBT folder under extracted/dbt (the zips nest it one or two levels deep). */
function dbtDirs(): string[] {
  const out: string[] = [], walk = (d: string, depth: number) => {
    if (!existsSync(d) || depth > 3) return;
    for (const e of readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) (e.name === "DBT" ? out.push(join(d, e.name)) : walk(join(d, e.name), depth + 1));
  };
  walk(join(CTR, "dbt"), 0);
  return out;
}

function readDbf(file: string): Array<Record<string, string>> {
  const b = readFileSync(file), n = b.readUInt32LE(4), headLen = b.readUInt16LE(8), recLen = b.readUInt16LE(10);
  const fields: Array<{ name: string; len: number }> = [];
  for (let o = 32; b[o] !== 0x0d; o += 32) fields.push({ name: b.toString("latin1", o, o + 11).replace(/\0.*$/, ""), len: b[o + 16] });
  const rows = [];
  for (let r = 0; r < n; r++) {
    let o = headLen + r * recLen + 1;
    const row: Record<string, string> = {};
    for (const f of fields) { row[f.name] = b.toString("latin1", o, o + f.len).trim(); o += f.len; }
    rows.push(row);
  }
  return rows;
}

/** Polygon (5) / PolygonZ (15) records (or the polyline types asked for) as rings of [x, y]; other shapes come back empty. */
function readShpPolygons(file: string, types = [5, 15]): P2[][][] {
  const b = readFileSync(file), out: P2[][][] = [];
  for (let o = 100; o + 8 <= b.length;) {
    const len = b.readInt32BE(o + 4) * 2, rec = o + 8, type = b.readInt32LE(rec), rings: P2[][] = [];
    if (types.includes(type)) {
      const parts = b.readInt32LE(rec + 36), points = b.readInt32LE(rec + 40), p0 = rec + 44 + 4 * parts;
      for (let k = 0; k < parts; k++) {
        const s = b.readInt32LE(rec + 44 + 4 * k), e = k + 1 < parts ? b.readInt32LE(rec + 48 + 4 * k) : points, ring: P2[] = [];
        for (let i = s; i < e; i++) ring.push([b.readDoubleLE(p0 + 16 * i), b.readDoubleLE(p0 + 16 * i + 8)]);
        rings.push(ring);
      }
    }
    out.push(rings);
    o = rec + len;
  }
  return out;
}

/** A DBT class's polygons (UTM 33N) with their class-table attributes (`<geom>` carries CLASSREF, `<cls>` CLASSID). */
function dbtPolygons(geom: string, cls: string): Array<{ rings: P2[][]; attrs: Record<string, string> }> {
  return dbtDirs().filter((d) => existsSync(join(d, `${geom}.shp`))).flatMap((dbt) => {
    const attrs = new Map(readDbf(join(dbt, `${cls}.dbf`)).map((r) => [r.CLASSID, r]));
    const refs = readDbf(join(dbt, `${geom}.dbf`));
    return readShpPolygons(join(dbt, `${geom}.shp`)).map((rings, i) => ({ rings, attrs: attrs.get(refs[i]?.CLASSREF) ?? {} }));
  });
}

/** CTR 2020 buildings ("Edificio", "Edificio minore"): outer ring in UTM 33N, and OSM tags for the types the look needs. */
function ctrBuildings(): Array<{ ring: P2[]; tags: Record<string, string> }> {
  const edificio = (a: Record<string, string>): Record<string, string> | null =>
    a.EDIFC_STAT === "02" ? { building: "ruins" } : a.EDIFC_STAT === "01" ? { building: "construction" }
      : ({ "07": { building: "tower", man_made: "tower" }, "08": { building: "industrial" }, "09": { building: "farm" },
          "10": { building: "castle", historic: "castle" }, "11": { building: "church" }, "13": { building: "tower", man_made: "lighthouse" } } as
          Record<string, Record<string, string>>)[a.EDIFC_TY] ?? null;
  const minore = (a: Record<string, string>): Record<string, string> | null =>
    ({ "01": { building: "hut" }, "02": { building: "kiosk" }, "07": { building: "garage" }, "18": { building: "chapel" } } as
      Record<string, Record<string, string>>)[a.EDI_MIN_TY] ?? null;
  return [
    ...dbtPolygons("EDIFC_CR_EDF_IS", "EDIFC").map((p) => ({ ring: p.rings[0], tags: edificio(p.attrs) ?? {} })),
    ...dbtPolygons("EDI_MIN_CR_EDF_IS", "EDI_MIN").map((p) => ({ ring: p.rings[0], tags: minore(p.attrs) ?? {} })),
  ].filter((p) => p.ring?.length > 3);
}

/** Point (1) / PointZ (11) records as [x, y]. */
function readShpPoints(file: string): P2[] {
  const b = readFileSync(file), out: P2[] = [];
  for (let o = 100; o + 8 <= b.length;) {
    const len = b.readInt32BE(o + 4) * 2, rec = o + 8, type = b.readInt32LE(rec);
    if (type === 1 || type === 11) out.push([b.readDoubleLE(rec + 4), b.readDoubleLE(rec + 12)]);
    o = rec + len;
  }
  return out;
}

/** CTR 2020 surveyed trees over `bbox` as [lat, lon]: single trees (ALBERO), and tree rows (FIL_AL type 01) one every 6 m. */
/** CTR 2020 clarifiers and basins (industrial works 0702, 11) touching `bbox`, as ENU rings: a treatment plant's tanks. */
export function ctrTanks(bbox: number[], toEnu: (lon: number, lat: number) => P2): P2[][] {
  const [s, w, n, e] = bbox, [x0, y0] = toUtm33(s, w), [x1, y1] = toUtm33(n, e);
  return dbtPolygons("MN_IND_MN_IND_SUP", "MN_IND").filter((p) => ["0702", "11"].includes(p.attrs.MN_IND_TY) && p.rings[0]?.length >= 4
    && p.rings[0].some(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1))
    .map((p) => p.rings[0].map(([x, y]) => { const [lat, lon] = fromUtm33(x, y); return toEnu(lon, lat); }));
}

export function ctrTrees(bbox: number[]): Array<[number, number]> {
  const [s, w, n, e] = bbox, [x0, y0] = toUtm33(s, w), [x1, y1] = toUtm33(n, e);
  const near = ([x, y]: P2) => x > x0 && x < x1 && y > y0 && y < y1;
  const spots: P2[] = [];
  for (const d of dbtDirs()) {
    if (existsSync(join(d, "ALBERO.shp"))) spots.push(...readShpPoints(join(d, "ALBERO.shp")).filter(near));
    if (!existsSync(join(d, "FIL_AL.shp"))) continue;
    const rows = readDbf(join(d, "FIL_AL.dbf"));
    readShpPolygons(join(d, "FIL_AL.shp"), [3, 13]).forEach((parts, i) => {
      if (rows[i]?.FIL_AL_TY !== "01") return;
      for (const g of parts) if (g.some(near)) for (let k = 1; k < g.length; k++) {
        const steps = Math.max(1, Math.round(Math.hypot(g[k][0] - g[k - 1][0], g[k][1] - g[k - 1][1]) / 6));
        for (let t = k === 1 ? 0 : 1; t <= steps; t++) spots.push([g[k - 1][0] + ((g[k][0] - g[k - 1][0]) * t) / steps, g[k - 1][1] + ((g[k][1] - g[k - 1][1]) * t) / steps]);
      }
    });
  }
  return spots.map(([x, y]) => fromUtm33(x, y));
}

/** CTR 2020 walls, fences and hedges over `bbox` as OSM-style barrier elements (lat/lon geometry, barrier tags). */
export function ctrBarriers(bbox: number[]): Array<{ type: string; id: number; geometry: Array<{ lat: number; lon: number }>; tags: Record<string, string> }> {
  const [s, w, n, e] = bbox, [x0, y0] = toUtm33(s, w), [x1, y1] = toUtm33(n, e);
  const near = ([x, y]: P2) => x > x0 && x < x1 && y > y0 && y < y1;
  const sets: Array<[string, string, (a: Record<string, string>) => Record<string, string> | undefined]> = [
    ["MU_SOS_MSOS_SUP_L", "MU_SOS", (a) => (a.MSOS_TY === "04" || a.MSOS_TY === "06" ? { barrier: "retaining_wall" } : undefined)],
    ["MU_DIV_MU_DIV_SUP_L", "MU_DIV", (a) => (a.MU_DIV_TY === "0201" ? { barrier: "wall" } : a.MU_DIV_TY === "0202" ? { barrier: "wall", material: "stone" } : undefined)],
    ["EL_DIV", "EL_DIV", (a) => (a.EL_DIV_TY === "13" ? { barrier: "fence", fence_type: "chain_link" } : a.EL_DIV_TY === "18" ? { barrier: "fence", fence_type: "wood" } : undefined)],
    ["FIL_AL", "FIL_AL", (a) => (a.FIL_AL_TY === "02" ? { barrier: "hedge" } : undefined)],
  ];
  const out: ReturnType<typeof ctrBarriers> = [];
  for (const [geom, cls, tagsOf] of sets) for (const dbt of dbtDirs()) {
    if (!existsSync(join(dbt, `${geom}.shp`))) continue;
    const attrs = new Map(readDbf(join(dbt, `${cls}.dbf`)).map((r) => [r.CLASSID, r])), refs = readDbf(join(dbt, `${geom}.dbf`));
    readShpPolygons(join(dbt, `${geom}.shp`), [3, 13]).forEach((parts, i) => {
      const tags = tagsOf((geom === cls ? refs[i] : attrs.get(refs[i]?.CLASSREF)) ?? {});
      if (!tags) return;
      for (const g of parts) if (g.length >= 2 && g.some(near)) out.push({ type: "way", id: -out.length - 1, tags, geometry: g.map(([x, y]) => { const [lat, lon] = fromUtm33(x, y); return { lat, lon }; }) });
    });
  }
  return out;
}

/** A DBT line class whose geometry table carries its attributes: parts (UTM 33N) and attributes. */
function dbtLines(geom: string): Array<{ parts: P2[][]; attrs: Record<string, string> }> {
  return dbtDirs().filter((d) => existsSync(join(d, `${geom}.shp`))).flatMap((dbt) => {
    const rows = readDbf(join(dbt, `${geom}.dbf`));
    return readShpPolygons(join(dbt, `${geom}.shp`), [3, 13]).map((parts, i) => ({ parts, attrs: rows[i] ?? {} }));
  });
}

type GroundFeature = { k: string; r?: P2[][]; l?: P2[]; w?: number };
/**
 * CTR 2020 land cover over `bbox` (whole comuni are loaded: only what touches it), in ENU via `toEnu`: crops and
 * woods, pastures and fallow fields, the towns' green areas, embankments (drawn as hachures) and field ditches.
 */
export function ctrLandCover(bbox: number[], toEnu: (lon: number, lat: number) => P2): GroundFeature[] {
  const [s, w, n, e] = bbox, [x0, y0] = toUtm33(s, w), [x1, y1] = toUtm33(n, e);
  const near = (r: P2[] | undefined) => !!r?.some(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1);
  const enu = (r: P2[]) => r.map(([x, y]) => { const [lat, lon] = fromUtm33(x, y); return toEnu(lon, lat); });
  const out: GroundFeature[] = [];
  const AREAS: Array<[string, string, string, Record<string, string>]> = [
    ["CL_AGR_CL_AGR_SUP", "CL_AGR", "CL_AGR_TY", { "01": "vineyard", "02": "orchard", "03": "orchard", "04": "olive", "05": "park", "07": "arable", "08": "farm", "09": "farm" }],
    ["BOSCO_BOSCO_SUP_SR", "BOSCO", "BOSCO_TY", { "01": "wood", "02": "wood", "03": "wood", "04": "scrub", "95": "wood" }],
    ["PS_INC", "PS_INC", "PS_INC_TY", { "04": "fallow", "01": "pasture", "0102": "pasture", "0101": "pasture" }],
    ["AR_VRD_AR_VRD_SUP", "AR_VRD", "AR_VRD_TY", { "01": "garden", "02": "garden", "03": "park", "04": "garden" }],
  ];
  for (const [geom, cls, key, kinds] of AREAS) for (const p of dbtPolygons(geom, cls)) {
    const k = kinds[p.attrs[key]];
    if (k && near(p.rings[0])) out.push({ k, r: p.rings.map(enu) });
  }
  // rock breakwaters and groynes (port works type 02): scogliere
  for (const p of dbtPolygons("OP_POR_OPPR_SUP", "OP_POR")) if (p.attrs.OPPR_TY === "02" && near(p.rings[0])) out.push({ k: "rocks", r: [enu(p.rings[0])] });
  for (const sg of dbtLines("SCARPT_SCARPT_SUP_L")) for (const l of sg.parts) if (near(l)) out.push({ k: "bank", l: enu(l) });
  for (const sg of dbtLines("DRE_SUP")) for (const l of sg.parts) if (near(l)) out.push({ k: "ditch", l: enu(l), w: 0.8 });
  return out;
}

// ---- terrain and surface ---------------------------------------------------------------------------------
/** Bare earth above sea level: PST DTM 2 m, else the CTR 2020 DTM 5 m; NaN where neither has data (sea, edges). */
export async function campaniaTerrain(bbox: number[]) {
  const lidar = await pst("DTM", bbox), ctr = ctrDtm();
  const atLatLon = (lat: number, lon: number) => { const v = lidar(lat, lon); return Number.isFinite(v) ? v : ctr(lat, lon); };
  return { atLatLon, at: (east: number, north: number) => atLatLon(...fromUtm33(east, north)) };
}

/** PST DSM First above sea level at (lat, lon); NaN off the survey. */
export const campaniaDsm = (bbox: number[]) => pst("DSMFirst", bbox);

/** PST DSM First per 1 m cell with south-west corner (x, y) in UTM 33N; NaN outside. */
async function campaniaSurface(bbox: number[]) {
  const dsm = await pst("DSMFirst", bbox);
  return (x: number, y: number) => dsm(...fromUtm33(Math.floor(x) + 0.5, Math.floor(y) + 0.5));
}

/** Height above the ground (DSM − DTM) per 1 m cell with south-west corner (x, y) in UTM 33N; NaN outside. */
export async function campaniaNdom(bbox: number[]) {
  const surface = await campaniaSurface(bbox), terrain = await campaniaTerrain(bbox);
  return (x: number, y: number) => {
    const top = surface(x, y);
    return Number.isFinite(top) ? top - terrain.at(Math.floor(x) + 0.5, Math.floor(y) + 0.5) : NaN;
  };
}

// ---- cadastre ------------------------------------------------------------------------------------------
const WMS = "https://wms.cartografia.agenziaentrate.gov.it/inspire/wms/ows01.php";
const MPP = 0.4, TILE = 2048, TRIM = 48; // the trim drops the copyright stamp at each image's bottom-left
const CORE = 5000, MARGIN = 400; // traced in blocks (memory); each building kept by the block holding its centre
const M_LAT = 111_320;

/** The cadastre's building footprints over `bbox` as [lat, lon] outer rings, cached in `dir`/catasto.json. */
export async function fetchCatasto(dir: string, [s, w, n, e]: number[]): Promise<Array<Array<[number, number]>>> {
  const file = join(dir, "catasto.json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const dLat = MPP / M_LAT, dLon = MPP / (M_LAT * Math.cos(((s + n) / 2) * Math.PI / 180));
  const W = Math.ceil((e - w) / dLon), H = Math.ceil((n - s) / dLat), rings: Array<Array<[number, number]>> = [];
  const blocks = Math.ceil(W / CORE) * Math.ceil(H / CORE);
  let done = 0;
  for (let by = 0; by * CORE < H; by++) for (let bx = 0; bx * CORE < W; bx++) {
    const ox = bx * CORE - MARGIN, oy = by * CORE - MARGIN, size = CORE + 2 * MARGIN;
    for (const [outer] of tracePolygons(await wmsMask(ox, oy, size, n, w, dLat, dLon), size, size)) {
      const cx = ox + outer.reduce((t, p) => t + p[0], 0) / outer.length, cy = oy + outer.reduce((t, p) => t + p[1], 0) / outer.length;
      if (cx < bx * CORE || cx >= (bx + 1) * CORE || cy < by * CORE || cy >= (by + 1) * CORE || cx >= W || cy >= H) continue;
      rings.push(outer.map(([x, y]) => [n - (y + oy) * dLat, w + (x + ox) * dLon]));
    }
    process.stdout.write(`\r  catasto: block ${++done}/${blocks}, ${rings.length} buildings`);
  }
  process.stdout.write("\n");
  writeFileSync(file, JSON.stringify(rings));
  return rings;
}

/** Building pixels of a size×size window whose top-left is image px (ox, oy) from the bbox's north-west corner. */
async function wmsMask(ox: number, oy: number, size: number, n: number, w: number, dLat: number, dLon: number) {
  const mask = new Uint8Array(size * size), step = TILE - 2 * TRIM;
  for (let ty = 0; ty * step < size; ty++) for (let tx = 0; tx * step < size; tx++) {
    const x0 = tx * step - TRIM, y0 = ty * step - TRIM, north = n - (oy + y0) * dLat, west = w + (ox + x0) * dLon;
    const bbox = [north - TILE * dLat, west, north, west + TILE * dLon].map((v) => v.toFixed(7)).join(",");
    const url = `${WMS}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=fabbricati&STYLES=&CRS=EPSG:6706&BBOX=${bbox}`
      + `&WIDTH=${TILE}&HEIGHT=${TILE}&FORMAT=image/png&TRANSPARENT=true`;
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(120_000) });
    if (!r.ok || !r.headers.get("content-type")?.startsWith("image/")) throw new Error(`catasto WMS ${r.status}: ${await r.text()}`);
    const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let y = TRIM; y < TILE - TRIM; y++) for (let x = TRIM; x < TILE - TRIM; x++) {
      const gx = x0 + x, gy = y0 + y, i = (y * info.width + x) * 4;
      if (gx < 0 || gy < 0 || gx >= size || gy >= size) continue;
      // the layer draws buildings orange-red: anything else (parcel lines, labels) is not a building
      if (data[i + 3] > 128 && data[i] > 180 && data[i + 1] > 90 && data[i + 1] < 170 && data[i + 2] < 80) mask[gy * size + gx] = 1;
    }
  }
  return mask;
}

// ---- buildings -----------------------------------------------------------------------------------------
const area = (r: P2[]) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const centre = (r: P2[]): P2 => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
function inside([x, y]: P2, r: P2[]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
const hash = (p: P2) => { const s = Math.sin(p[0] * 12.9898 + p[1] * 78.233) * 43758.5453; return s - Math.floor(s); };

/**
 * A fortress from the surface model: a flat base over its outline and, cut at 3 m+ bands of its height above the
 * ground, the walls, towers and keep standing on it (courtyards as holes). Null where it stands under 3.5 m of relief.
 */
function bandedBuilding(ring: P2[], h: Heights, levels = 3): Fitted | null {
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs)), y1 = Math.ceil(Math.max(...ys));
  const W = Math.ceil(Math.max(...xs)) - x0, H = y1 - Math.floor(Math.min(...ys));
  const nd = new Float32Array(W * H).fill(NaN), top = new Float32Array(W * H).fill(NaN), vals: number[] = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + i + 0.5, y = y1 - j - 0.5, zs = h.surface(x, y), v = zs - h.terrain(x, y);
    if (!inside([x, y], ring) || !Number.isFinite(v)) continue;
    nd[j * W + i] = v; top[j * W + i] = zs; vals.push(v);
  }
  if (vals.length < 30) return null;
  // 3×3 median: band edges follow walls, not LiDAR speckle
  const src = nd.slice();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!Number.isFinite(src[j * W + i])) continue;
    const v: number[] = [];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const u = src[(j + dj) * W + i + di];
      if (i + di >= 0 && i + di < W && j + dj >= 0 && j + dj < H && Number.isFinite(u)) v.push(u);
    }
    nd[j * W + i] = v.sort((a, b) => a - b)[v.length >> 1];
  }
  vals.sort((a, b) => a - b);
  const q = (p: number) => vals[Math.floor(p * (vals.length - 1))], lo = q(0.1), hi = q(0.98);
  if (hi - lo < 3.5) return null;
  const bands = Math.min(levels - 1, Math.max(1, Math.floor((hi - lo) / 3)));
  const cuts = Array.from({ length: bands }, (_, k) => lo + ((k + 1) * (hi - lo)) / (bands + 1));
  const median = (a: number[]) => a.sort((u, v) => u - v)[a.length >> 1];
  const base = Math.min(...ring.map(([x, y]) => h.terrain(x, y)).filter(Number.isFinite));
  if (!Number.isFinite(base)) return null;
  const surfaces: Surface[] = [];
  const volume = (rings: P2[][], z: number) => {
    surfaces.push({ kind: "RoofSurface", rings: rings.map((r) => r.flatMap(([x, y]) => [x, y, z])) });
    for (const r of rings) for (let e = 0; e < r.length; e++) {
      const [a, b] = [r[e], r[(e + 1) % r.length]];
      surfaces.push({ kind: "WallSurface", rings: [[a[0], a[1], base, b[0], b[1], base, b[0], b[1], z, a[0], a[1], z]] });
    }
  };
  const low: number[] = [];
  nd.forEach((v, k) => { if (v <= cuts[0]) low.push(top[k]); });
  volume([ring], Math.max(base + 1.8, median(low.length >= 4 ? low : [...top].filter(Number.isFinite))));
  surfaces.push({ kind: "GroundSurface", rings: [ring.flatMap(([x, y]) => [x, y, base])] });
  for (const [k, cut] of cuts.entries()) {
    const mask = new Uint8Array(W * H), band: number[] = [], next = cuts[k + 1] ?? Infinity;
    nd.forEach((v, c) => { if (v > cut) { mask[c] = 1; if (v <= next) band.push(top[c]); } });
    const share = mask.reduce((t, v) => t + v, 0) / vals.length;
    if (share < 0.02 || share > 0.85 || band.length < 4) continue;
    const z = median(band);
    for (const rings of tracePolygons(mask, W, H, 25)) volume(rings.map((r) => r.map(([px, py]): P2 => [x0 + px, y1 - py])), z);
  }
  const height = Math.max(...surfaces.flatMap((s) => s.rings[0].filter((_, i) => i % 3 === 2))) - base;
  return { surfaces, roofType: "1000", shape: "flat", stand: q(0.5), height };
}

/** Named castles, churches and towers keep OSM's own outline: a cadastre footprint centred in one is dropped. */
const isLandmark = (t: Record<string, string>) =>
  !!t.name && (!!t.historic || t.amenity === "place_of_worship" || t.man_made === "tower" || t.building === "church");

/** BuildingKind of OSM or CTR tags: castles and towers count as public (stone), the rest as gugik.ts osmKind. */
function kindOf(t: Record<string, string>): BuildingKind {
  if (t.historic === "castle" || /^(castle|tower|fort)$/.test(t.building) || t.man_made === "tower") return "public";
  if (t.amenity === "place_of_worship") return "church";
  if (t.building === "ruins" || t.building === "construction") return "small";
  return osmKind(t)[0];
}

/** The most an untagged building rises above its ground (m): the town has blocks of ten storeys, the default (16 m) flattened them. */
const TALLEST_BLOCK = 42;

/**
 * Roof colour without a photo: sheds metal, churches tile, the rest drawn from a mix by district (`historic`) and
 * footprint size, seeded by `u`; null where OSM tags give a colour or material (scene.ts reads those).
 */
function roofColour(t: Record<string, string>, historic: boolean, u: number, m2: number): number[] | null {
  if (t["roof:colour"] || t["roof:material"] || ["dome", "barrel"].includes(t["roof:shape"])) return null;
  const pick = (list: Array<[string, number]>, v: number) => {
    let h = v * list.reduce((s, c) => s + c[1], 0);
    for (const [c, w] of list) if ((h -= w) < 0) return c;
    return list[0][0];
  };
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  if (/^(industrial|warehouse|shed|hangar|manufacture|greenhouse|farm_auxiliary|barn)$/.test(t.building)) return rgb(pick(METAL, u));
  if (kindOf(t) === "church") return rgb(CHURCH_ROOF);
  const mix = historic ? "borgo" : m2 < 150 ? "small" : m2 > 1200 ? "large" : "town";
  const family = pick(ROOF_MIX[mix], u), v = (u * 7.31) % 1; // second draw for the tone
  return rgb(family === "coppi" ? pick(historic ? OLD_COPPI : COPPI, v) : pick(FAMILIES[family], v));
}
/** Roof families by district and footprint size: annexes and sheds < 150 m², halls and blocks > 1200 m². */
const ROOF_MIX: Record<"small" | "town" | "large" | "borgo", Array<[string, number]>> = {
  small: [["coppi", 51], ["light", 20], ["grey", 15], ["dark", 12]],
  town: [["coppi", 69], ["light", 13], ["grey", 13], ["dark", 5]],
  large: [["coppi", 42], ["light", 31], ["grey", 21], ["dark", 4]],
  borgo: [["coppi", 77], ["light", 9], ["grey", 10], ["dark", 4]],
};
// muted, weathered coppi tiles; the old town's darker
const COPPI: Array<[string, number]> = [["#a8674c", 26], ["#9a5d45", 22], ["#b27a5f", 20], ["#8e5a47", 12], ["#a9806a", 10], ["#b5704f", 10]];
const OLD_COPPI: Array<[string, number]> = [["#9a5d45", 30], ["#8e5a47", 25], ["#a8674c", 25], ["#a9806a", 20]];
const FAMILIES: Record<string, Array<[string, number]>> = {
  light: [["#d9d5cc", 1], ["#c9bca8", 1], ["#d6cdbd", 1]],
  grey: [["#a9a49a", 1], ["#9d9890", 1], ["#a39d93", 1]],
  dark: [["#6f6c68", 1], ["#5e5b57", 1]],
};
const METAL: Array<[string, number]> = [["#9a9d9f", 1], ["#8a8e90", 1], ["#a7a49c", 1]];
const CHURCH_ROOF = "#ad6544";

/**
 * The buildings of an area: cadastre footprints (`catasto`, [lat, lon] rings), then OSM outlines the cadastre lacks
 * (`osm`; named landmarks always keep OSM's outline), each with a roof fitted to the PST surface model. Tags come
 * from the OSM building centred in a footprint and from the CTR 2020 building there; `historic` ([lat, lon] ring)
 * is the old town, whose roofs are older tile. `geoid` turns heights above sea level into ellipsoid heights.
 */
export async function campaniaBuildings(bbox: number[], geoid: number, catasto: Array<Array<[number, number]>>,
  osm: OsmOutline[], historic: Array<[number, number]> = []): Promise<Lod2Building[]> {
  const heights: Heights = { surface: await campaniaSurface(bbox), terrain: (await campaniaTerrain(bbox)).at };
  const xy = (ring: Array<[number, number]>) => ring.map(([la, lo]) => toUtm33(la, lo));
  const old = xy(historic), [s, w, n, e] = bbox;
  const [x0, y0] = toUtm33(s, w), [x1, y1] = toUtm33(n, e);
  const inBox = (r: P2[]) => { const c = centre(r); return c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1; };
  const live = osm.filter((o) => !notABuilding(o.tags) && !NOT_BUILDINGS.has(o.id));
  const landmarks = live.filter((o) => isLandmark(o.tags)).map((o) => ({ o, r: xy(o.ring) }));
  const others = live.filter((o) => !isLandmark(o.tags)).map((o) => ({ o, r: xy(o.ring) }));
  const ctr = ctrBuildings();
  const out: Lod2Building[] = [], index = new Footprints(), shapes: Record<string, number> = {};
  let fromCatasto = 0, fromCtr = 0, fromOsm = 0, unseen = 0, guessed = 0;
  /** A flat roof at a plausible height where the LiDAR sees none (the old town's DTM runs over its roofs, tiny
   *  footprints, built since the survey): the footprint's lowest ground plus storeys, or a height by district and size. */
  const guess = (ring: P2[], tags: Record<string, string>, historic: boolean) => {
    const m2 = Math.abs(area(ring)), storeys = parseInt(tags["building:levels"]) || 0;
    if (m2 < 12 || /^(ruins|construction)$/.test(tags.building)) return null;
    const ground = Math.min(...ring.map(([x, y]) => heights.terrain(x, y)).filter(Number.isFinite));
    if (!Number.isFinite(ground)) return null;
    const top = ground + (storeys ? storeys * 3.2 + 1 : historic ? 11 : m2 < 40 ? 3.5 : 7);
    return fitBuilding(ring, { surface: () => top, terrain: heights.terrain }, 60);
  };
  const build = (id: string, ring: P2[], tags: Record<string, string>) => {
    const kind = kindOf(tags), storeys = parseInt(tags["building:levels"]) || 0, historic = old.length > 2 && inside(centre(ring), old);
    const fortress = tags.historic === "castle" || /^(castle|fort)$/.test(tags.building);
    let f = (fortress ? bandedBuilding(ring, heights) : null) ?? fitBuilding(ring, heights, kind === "other" && !storeys ? TALLEST_BLOCK : capOf(kind, storeys));
    if (!f && /^(catasto|ctr)-/.test(id) && (f = guess(ring, tags, historic))) guessed++;
    if (!f) { unseen++; return false; }
    const c = centre(ring), m = meshOf(id, "", f.roofType, [], f.surfaces, fromUtm33(c[0], c[1]), geoid, UTM33);
    if (!m) { unseen++; return false; }
    shapes[f.shape] = (shapes[f.shape] ?? 0) + 1;
    const rgb = roofColour(tags, historic, hash(c), Math.abs(area(ring)));
    Object.assign(m, { kind, ...(storeys ? { storeys } : {}), ...(rgb ? { roofRgb: rgb } : {}) });
    out.push(m); index.add(ring);
    return true;
  };
  for (const { o, r } of landmarks) if (r.length >= 4 && inBox(r) && build(o.id, r, o.tags)) fromOsm++;
  for (const [i, ll] of catasto.entries()) {
    const r = xy(ll), c = centre(r);
    if (r.length < 4 || !inBox(r) || landmarks.some((l) => inside(c, l.r)) || index.covered(r) > 0.3) continue;
    const tags: Record<string, string> = { building: "yes" };
    for (const b of ctr) if (inside(centre(b.ring), r)) Object.assign(tags, b.tags);
    for (const { o, r: q } of others) if (inside(centre(q), r)) { const { building, ...rest } = o.tags; Object.assign(tags, rest, building !== "yes" ? { building } : {}); }
    if (build(`catasto-${i}`, r, tags)) fromCatasto++;
  }
  // CTR 2020 buildings the cadastre lacks (the old town's back houses, annexes)
  for (const [i, b] of ctr.entries()) {
    if (!inBox(b.ring) || Math.abs(area(b.ring)) < 12 || landmarks.some((l) => inside(centre(b.ring), l.r)) || index.covered(b.ring) > 0.3) continue;
    if (build(`ctr-${i}`, b.ring, { building: "yes", ...b.tags })) fromCtr++;
  }
  // OSM buildings the cadastre lacks (built since, or never registered)
  for (const { o, r } of others) if (r.length >= 4 && inBox(r) && index.covered(r) <= 0.3 && build(o.id, r, o.tags)) fromOsm++;
  console.log(`  campania: ${fromCatasto} cadastre + ${fromCtr} CTR + ${fromOsm} OSM buildings (${guessed} at a guessed height, ${unseen} left out); `
    + `shapes ${Object.entries(shapes).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  return out;
}
