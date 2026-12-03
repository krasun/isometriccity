/** Campania: the cadastre's footprints (campania.ts) and every OSM building, for those the cadastre lacks. */
import type { FetchCtx } from "../fetchctx.ts";
import { fetchCatasto } from "../campania.ts";

export { fetchOsm } from "./gugik.fetch.ts";

export async function fetchSource({ area, dir }: FetchCtx) {
  const [s, w, n, e] = area.bbox, m = 0.002; // as scene.ts: buildings centred just outside reach into edge tiles
  console.log(`  catasto: ${(await fetchCatasto(dir, [s - m, w - m, n + m, e + m])).length} footprints`);
}
