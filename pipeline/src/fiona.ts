/**
 * Farm fields of Baden-Württemberg with what grows on them: FIONA (Flächeninformationen und Online-Antrag), the
 * fields declared in the EU's Common Agricultural Policy application (InVeKoS), one polygon per use, published by
 * the MLR as a WFS under Datenlizenz Deutschland – Namensnennung 2.0 ("Datengrundlage: MLR (2025), dl-de/by-2-0,
 * https://mlr.baden-wuerttemberg.de"). Regions with sources "lgl": the crop of each field (preset `crops`,
 * ground.ts) instead of a uniform farmland pattern. Anonymised: no farm or owner data.
 *
 * Fetched in 2 km UTM tiles (paged), deduplicated by id, stored as data/raw/<area>/fiona-fields.json:
 * { year, names: { code: name }, fields: Array<[code, ring lon/lat…]> }.
 *
 *   npx tsx src/fiona.ts <area>      fetch (fetch.ts does it for "lgl" regions)
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAW } from "./paths.ts";
import { fromUtm, toUtm } from "./utm.ts";

export const FIONA_YEAR = 2025;
const WFS = "https://owsproxy.lgl-bw.de/owsproxy/wfs/WFS_LW-BW_FIONA_Flaecheninformation_ab2023";
const TILE = 2000, PAGE = 10000;

export type Field = [string, number[]]; // Nutzungscode, outer ring as lon, lat, lon, lat…
export type Fields = { year: number; names: Record<string, string>; fields: Field[] };

export const fieldsFile = (area: string) => join(RAW, area, "fiona-fields.json");

type Feature = { id: string; properties: { NC: string; Bezeichnung: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } | null };

async function page(b: number[], start: number) {
  const url = `${WFS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=lw:v_fiona_flaecheninformation_${FIONA_YEAR}`
    + `&propertyName=NC,Bezeichnung,geom&count=${PAGE}&startIndex=${start}&sortBy=object_id`
    + `&bbox=${b.map((v) => Math.round(v)).join(",")},urn:ogc:def:crs:EPSG::25832&outputFormat=application/json`;
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return ((await r.json()) as { features: Feature[] }).features;
    } catch (e) {
      if (attempt >= 4) throw e;
      await new Promise((res) => setTimeout(res, 3000 * (attempt + 1)));
    }
  }
}

/** All fields touching bbox [s, w, n, e] into data/raw/<area>/fiona-fields.json (skipped when it exists). */
export async function fetchFields(area: string, [s, w, n, e]: number[]) {
  const file = fieldsFile(area);
  if (existsSync(file)) return;
  const pts = [[s, w], [s, e], [n, w], [n, e]].map(([la, lo]) => toUtm(la, lo));
  const E0 = Math.floor(Math.min(...pts.map((p) => p[0])) / TILE) * TILE, E1 = Math.max(...pts.map((p) => p[0]));
  const N0 = Math.floor(Math.min(...pts.map((p) => p[1])) / TILE) * TILE, N1 = Math.max(...pts.map((p) => p[1]));
  const out = new Map<string, Field>(), names: Record<string, string> = {};
  const nx = Math.ceil((E1 - E0) / TILE), ny = Math.ceil((N1 - N0) / TILE);
  let done = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const b = [E0 + i * TILE, N0 + j * TILE, E0 + (i + 1) * TILE, N0 + (j + 1) * TILE];
    for (let start = 0; ; start += PAGE) {
      const fs = await page(b, start);
      for (const f of fs) {
        if (out.has(f.id) || !f.geometry) continue;
        // multipolygons (rare): the largest part's outer ring
        const rings = f.geometry.type === "MultiPolygon" ? (f.geometry.coordinates as number[][][][]).map((p) => p[0]) : [(f.geometry.coordinates as number[][][])[0]];
        const ring = rings.sort((a, c) => c.length - a.length)[0];
        if (!ring || ring.length < 4) continue;
        names[f.properties.NC] = f.properties.Bezeichnung;
        out.set(f.id, [f.properties.NC, ring.flatMap(([x, y]) => { const [la, lo] = fromUtm(x, y); return [Math.round(lo * 1e7) / 1e7, Math.round(la * 1e7) / 1e7]; })]);
      }
      if (fs.length < PAGE) break;
    }
    process.stdout.write(`\r  fiona: ${++done}/${nx * ny} tiles, ${out.size} fields`);
  }
  process.stdout.write("\n");
  writeFileSync(file, JSON.stringify({ year: FIONA_YEAR, names, fields: [...out.values()] } satisfies Fields));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { openArea } = await import("./areas.ts");
  const name = process.argv[2], area = openArea(name);
  await fetchFields(name, area.bbox);
}

