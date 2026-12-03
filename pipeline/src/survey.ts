/**
 * A German state survey's reader (LGL Baden-Württemberg: lgl.ts, Bayerische Vermessungsverwaltung: bayern.ts): the
 * same products on the same grid (UTM32, NHN), DGM1 terrain and LoD2 buildings as AdV CityGML. A source names its
 * reader module in `survey` (source.ts); ground.ts, scene.ts and cutout.ts read through it. Node only.
 */
import type { Region } from "./region.ts";
import { sourceOf } from "./sources.ts";

type Lgl = typeof import("./lgl.ts");
export interface Survey {
  toUtm: Lgl["toUtm"]; fromUtm: Lgl["fromUtm"];
  /** the 1 m terrain over a bbox, sampled in UTM */
  rasterSampler: (p: "dgm1", bbox: number[]) => ReturnType<Lgl["rasterSampler"]>;
  /** the LoD2 CityGML files touching a bbox */
  lod2Files: Lgl["lod2Files"];
}
/** The survey reader of a region's source; null: its source is not a survey. */
export async function surveyOf(region: Pick<Region, "sources">): Promise<Survey | null> {
  const name = sourceOf(region).survey;
  return name ? await import(`./${name}.ts`) as Survey : null;
}
