/** Bayerische Vermessungsverwaltung: LoD2 and DGM1 tiles, the Einzelbäume tree inventory (bayern.ts). */
import * as bayern from "../bayern.ts";
import type { FetchCtx } from "../fetchctx.ts";

export async function fetchSource({ area }: FetchCtx) {
  const [s, w, n, e] = area.bbox, m = 0.005, g = 0.02; // as for LGL: objects just past the edge; terrain as far as ground.ts reads
  await bayern.download("lod2", [s - m, w - m, n + m, e + m]);
  await bayern.download("dgm1", [s - g, w - g, n + g, e + g]);
  await bayern.downloadTrees([s - m, w - m, n + m, e + m]);
}
