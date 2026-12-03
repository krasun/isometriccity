/** GUGiK: the 3D building models, BDOT10k, NMT and NMPT sheets, the orthophoto (gugik.ts), per powiat (`teryt`). */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { FetchCtx } from "../fetchctx.ts";
import { fetchGugik } from "../gugik.ts";
import { FILTERS } from "../osmlocal.ts";

export async function fetchSource({ area, region }: FetchCtx) {
  await fetchGugik(region.teryt ?? [], area.bbox);
}

// every OSM building, for those the 3D models and BDOT10k lack (gugik.ts); kept apart from osm.json, which
// holds what the look takes from OSM
export async function fetchOsm({ area, dir, osmQuery }: FetchCtx) {
  if (existsSync(join(dir, "osm-buildings.json"))) return;
  const [s, w, n, e] = area.bbox, b = `(${s},${w},${n},${e})`;
  const data = await osmQuery(`[out:json][timeout:300];
(way["building"]${b}; relation["building"]${b};);
out body geom;`, area.bbox, FILTERS.buildings);
  writeFileSync(join(dir, "osm-buildings.json"), JSON.stringify(data));
  console.log(`  osm buildings: ${data.elements.length} elements`);
}
