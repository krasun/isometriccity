/** Bayerische Vermessungsverwaltung: LoD2 and DGM1 tiles, the Einzelbäume tree inventory (bayern.ts). */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as bayern from "../bayern.ts";
import type { FetchCtx } from "../fetchctx.ts";
import { FILTERS } from "../osmlocal.ts";

export async function fetchSource({ area, styled, style }: FetchCtx) {
  const [s, w, n, e] = area.bbox, m = 0.005, g = 0.02; // as for LGL: objects just past the edge; terrain as far as ground.ts reads
  await bayern.download("lod2", [s - m, w - m, n + m, e + m]);
  await bayern.download("dgm1", [s - g, w - g, n + g, e + g]);
  await bayern.downloadTrees([s - m, w - m, n + m, e + m]);
  if (styled && style.lawns) await bayern.download("dop40", [s - m, w - m, n + m, e + m]);
  if (styled && style.osmBuildings) await bayern.download("dom20", [s - m, w - m, n + m, e + m]);
}

export async function fetchOsm({ area, dir, styled, style, osmQuery }: FetchCtx) {
  if (!styled || !style.osmBuildings || existsSync(join(dir, "osm-buildings.json"))) return;
  const [s, w, n, e] = area.bbox, b = `(${s},${w},${n},${e})`;
  const data = await osmQuery(`[out:json][timeout:300];
(way["building"]${b}; relation["building"]${b}; way["man_made"~"^(storage_tank|silo)$"]${b};);
out body geom;`, area.bbox, FILTERS.buildingsAndTanks);
  writeFileSync(join(dir, "osm-buildings.json"), JSON.stringify(data));
  console.log(`  osm buildings: ${data.elements.length} elements`);
}
