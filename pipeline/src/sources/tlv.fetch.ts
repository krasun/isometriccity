/** Tel Aviv-Yafo municipal GIS (ArcGIS REST): building footprints with surveyed heights, the 2024 tree canopy. */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { overpass } from "../overpass.ts";
import { UA, type FetchCtx } from "../fetchctx.ts";

const TLV = "https://gisn.tel-aviv.gov.il/arcgis/rest/services/IView2/MapServer/{layer}/query";

async function arcgisCell(layer: number, [s, w, n, e]: [number, number, number, number], fields: string) {
  const feats: any[] = [];
  for (let offset = 0, page = 1000; ; offset += page) {
    const q = new URLSearchParams({
      f: "geojson", where: "1=1", geometry: `${w},${s},${e},${n}`, geometryType: "esriGeometryEnvelope",
      inSR: "4326", outSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: fields,
      resultOffset: String(offset), resultRecordCount: String(page),
    });
    let batch: any[] | null = null;
    for (let attempt = 1; attempt <= 5 && !batch; attempt++) {
      try {
        const r = await fetch(`${TLV.replace("{layer}", String(layer))}?${q}`, { headers: UA, signal: AbortSignal.timeout(120_000) });
        const j = await r.json();
        if (j.error) throw new Error(JSON.stringify(j.error));
        batch = j.features ?? [];
      } catch (err) {
        if (attempt === 5) throw err;
        await new Promise((res) => setTimeout(res, 3000 * attempt));
      }
    }
    feats.push(...batch!);
    if (batch!.length < page) return feats;
  }
}

/** Query an ArcGIS layer over a grid of small cells (big envelopes time out), deduped by `idField`. */
async function arcgis(layer: number, bbox: [number, number, number, number], fields: string, idField: string) {
  const [s, w, n, e] = bbox, step = 0.01;
  const seen = new Map<unknown, unknown>();
  const cells: Array<[number, number, number, number]> = [];
  for (let la = s; la < n; la += step) for (let lo = w; lo < e; lo += step) cells.push([la, lo, Math.min(n, la + step), Math.min(e, lo + step)]);
  for (const [i, c] of cells.entries()) {
    for (const f of await arcgisCell(layer, c, fields)) seen.set(f.properties?.[idField] ?? f.id ?? Math.random(), f);
    process.stdout.write(`\r  layer ${layer}: cell ${i + 1}/${cells.length}, ${seen.size} features`);
  }
  process.stdout.write("\n");
  return { type: "FeatureCollection", features: [...seen.values()] };
}

/** data/raw/<area>/tlv_buildings.geojson (layer 513) and tlv_canopy.geojson (layer 574) */
export async function fetchSource({ area, dir }: FetchCtx) {
  if (!existsSync(join(dir, "tlv_buildings.geojson")))
    writeFileSync(join(dir, "tlv_buildings.geojson"), JSON.stringify(await arcgis(513, area.bbox,
      "id_binyan,t_sug_mivne,ms_komot,gova_simplex_2019,min_height,max_height,year", "id_binyan")));
  if (!existsSync(join(dir, "tlv_canopy.geojson")))
    writeFileSync(join(dir, "tlv_canopy.geojson"), JSON.stringify(await arcgis(574, area.bbox, "OBJECTID", "OBJECTID")));
}

// OSM building:parts (Simple 3D Buildings): the municipal layer has one height per footprint, so towers on
// podiums (Azrieli…) come out as one block. scene.ts swaps in the parts for the buildings they change most.
export async function fetchOsm({ area, dir }: FetchCtx) {
  if (existsSync(join(dir, "osm_parts.json"))) return;
  const [s, w, n, e] = area.bbox, b = `(${s},${w},${n},${e})`;
  const data = await overpass(`[out:json][timeout:300];
(way["building:part"]${b}; relation["building:part"]${b};);
out body geom;`);
  writeFileSync(join(dir, "osm_parts.json"), JSON.stringify(data));
  console.log(`  osm building parts: ${data.elements.length}`);
}
