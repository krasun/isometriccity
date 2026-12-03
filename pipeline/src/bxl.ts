/**
 * Brussels (sources "bxl"): the street trees of Bruxelles Mobilité, open data under CC0 ("Arbres d'alignement",
 * https://data.mobility.brussels/fr/info/trees/): the trees along the regional roads, ~41,500 records, each a
 * point with its species (`essence`), height (`hauteur`, m; 0 = not recorded), crown diameter (`crown_diam`, m)
 * and status (`en vie`, `enlevé`, `souche`, `mort`, `chandelle`). Only living trees are drawn.
 *
 *   data/raw/bxl/trees-3812.json   the whole layer (WFS GetFeature, GeoJSON, EPSG:3812), fetched once
 *
 * Buildings, the other trees and the terrain come from OSM and Copernicus, as in an OSM-only region.
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAW, readJson } from "./paths.ts";

const DIR = join(RAW, "bxl");
const TREES = join(DIR, "trees-3812.json");
// Belgian Lambert 2008 (mm precision): the layer's EPSG:4326 output rounds to 4 decimals (~7–11 m), which snaps a row
// of street trees onto a grid
const WFS = "https://data.mobility.brussels/geoserver/bm_public_space/wfs?service=wfs&version=1.1.0&request=GetFeature"
  + "&typeName=bm_public_space:trees&outputFormat=json&srsName=EPSG:3812";

/**
 * Belgian Lambert 2008 (EPSG:3812: Lambert conformal conic, two standard parallels, GRS80/ETRS89) easting and
 * northing -> [lat, lon] (deg). ETRS89 is WGS84 to well within a metre here.
 */
export function fromLambert2008(x: number, y: number): [number, number] {
  const R = Math.PI / 180, a = 6378137, f = 1 / 298.257222101, e = Math.sqrt(f * (2 - f));
  const p1 = 49.8333333333 * R, p2 = 51.1666666667 * R, p0 = 50.797815 * R, l0 = 4.359215833333 * R;
  const FE = 649328, FN = 665262;
  const m = (p: number) => Math.cos(p) / Math.sqrt(1 - (e * Math.sin(p)) ** 2);
  const t = (p: number) => Math.tan(Math.PI / 4 - p / 2) / ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2);
  const n = (Math.log(m(p1)) - Math.log(m(p2))) / (Math.log(t(p1)) - Math.log(t(p2)));
  const F = m(p1) / (n * t(p1) ** n), r0 = a * F * t(p0) ** n;
  const dx = x - FE, dy = r0 - (y - FN);
  const r = Math.sign(n) * Math.hypot(dx, dy), tt = (r / (a * F)) ** (1 / n), th = Math.atan2(dx, dy);
  let p = Math.PI / 2 - 2 * Math.atan(tt);
  for (let i = 0; i < 8; i++) p = Math.PI / 2 - 2 * Math.atan(tt * ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2));
  return [p / R, (th / n + l0) / R];
}
const UA = { "User-Agent": "isometric-world/0.3 (open-data isometric map)" };

/** Download the street-tree layer once (re-download: delete data/raw/bxl/trees-3812.json). */
export async function downloadBxlTrees() {
  if (existsSync(TREES)) return;
  mkdirSync(DIR, { recursive: true });
  const r = await fetch(WFS, { headers: UA, signal: AbortSignal.timeout(600_000) });
  if (!r.ok) throw new Error(`Bruxelles Mobilité trees: HTTP ${r.status}`);
  const j = await r.json();
  if (!Array.isArray(j.features) || !j.features.length) throw new Error("Bruxelles Mobilité trees: no features");
  writeFileSync(`${TREES}.tmp`, JSON.stringify(j));
  renameSync(`${TREES}.tmp`, TREES);
  console.log(`  bxl street trees: ${j.features.length} records`);
}

/**
 * Genera of the inventory the shared species table (species.ts, via greenery.ts GENUS) has no entry for, as the
 * genus whose crown they look most like. Kept here so OSM-tagged trees elsewhere (Zagreb) don't change.
 */
const LIKE: Record<string, string> = {
  sorbus: "malus", crataegus: "malus", magnolia: "prunus", amelanchier: "prunus", cercis: "prunus",
  liquidambar: "acer", parrotia: "carpinus", corylus: "carpinus", alnus: "carpinus", zelkova: "ulmus",
  pterocarya: "fraxinus", juglans: "fraxinus", metasequoia: "larix", taxodium: "larix", koelreuteria: "acer",
};

export interface BxlTree { lon: number; lat: number; tags: Record<string, string> }

/** Living street trees inside bbox [s, w, n, e], with OSM-style tags (genus, height, diameter_crown) for osmTreeCrown. */
export function bxlTrees(bbox: [number, number, number, number]): BxlTree[] {
  if (!existsSync(TREES)) throw new Error("run: npm run fetch (Bruxelles Mobilité trees missing)");
  const [s, w, n, e] = bbox, out: BxlTree[] = [];
  for (const f of readJson(TREES).features) {
    const p = f.properties ?? {}, c = f.geometry?.coordinates;
    if (p.status !== "en vie" || f.geometry?.type !== "Point" || !c) continue;
    const [lat, lon] = fromLambert2008(c[0], c[1]);
    if (lat < s || lat > n || lon < w || lon > e) continue;
    const g = String(p.essence ?? "").trim().split(/\s+/)[0].toLowerCase();
    const tags: Record<string, string> = { natural: "tree" };
    if (g) tags.genus = LIKE[g] ?? g;
    if (p.hauteur > 2) tags.height = String(p.hauteur);
    const d = parseFloat(p.crown_diam);
    if (d > 1) tags.diameter_crown = String(d);
    out.push({ lon, lat, tags });
  }
  return out;
}
