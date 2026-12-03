/** LGL Baden-Württemberg: LoD2, nDOM1 and DGM1 tiles (lgl.ts), FIONA fields (fiona.ts), ALKIS parcels (alkis.ts). */
import { fetchParcels } from "../alkis.ts";
import type { FetchCtx } from "../fetchctx.ts";
import { fetchFields } from "../fiona.ts";
import { download } from "../lgl.ts";

export async function fetchSource({ name, area }: FetchCtx) {
  const [s, w, n, e] = area.bbox, m = 0.005, g = 0.02; // objects just past the edge; terrain as far as ground.ts reads
  await download("lod2", [s - m, w - m, n + m, e + m]);
  await download("ndom1", [s - m, w - m, n + m, e + m]);
  await download("dgm1", [s - g, w - g, n + g, e + g]);
  await fetchFields(name, [s - m, w - m, n + m, e + m]); // FIONA fields and their crops (preset crops)
}

// the look's house gardens and undeclared fields (presets gardens, crops): the ALKIS property lines (alkis.ts). Last, so that
// nothing else waits for them: the LGL serves them from a beta API. Without them fetch ends with an error (a scripted
// build stops here), but everything else is fetched: ground.ts then lays out no house gardens, and the next fetch
// asks only for the parcels
export async function fetchLate({ name, area, styled, style }: FetchCtx) {
  if (!(styled && (style.gardens || style.crops))) return;
  const [s, w, n, e] = area.bbox, m = 0.005; // as the LoD2 buildings: plots just past the edge
  try {
    await fetchParcels(name, [s - m, w - m, n + m, e + m]);
  } catch (err) {
    console.error(`\n  alkis: no parcels (${(err as Error).message}). Run fetch again later; until then ground lays out no house gardens and no fields on parcels.`);
    process.exitCode = 1;
  }
}
