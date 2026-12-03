/** What fetch.ts hands a source's hooks (sources/<id>.fetch.ts). */
import type { Area, Region } from "./region.ts";
import type { OsmFilter } from "./osmlocal.ts";
import type { StylePreset } from "./styles.ts";

export const UA = { "User-Agent": "isometric-world/0.3 (open-data isometric map)" };

export interface FetchCtx {
  /** the area's name and the area */
  name: string; area: Area;
  region: Region;
  /** data/raw/<area>/ */
  dir: string;
  /** the region is drawn in the styled look (Region `look`), and its preset */
  styled: boolean; style: StylePreset;
  /** an Overpass query, or the same selection from the region's local extract */
  osmQuery: (ql: string, bbox: number[], filter: OsmFilter) => Promise<{ elements: any[] }>;
}
/**
 * The hooks of sources/<id>.fetch.ts, all optional, each fetching only what is missing:
 *   fetchSource  the source's own files, before anything is asked of OSM
 *   fetchOsm     more of OSM for this source, after osm.json
 *   fetchLate    last, after the OSM fixes: what may fail without holding up the rest (sets process.exitCode)
 */
export interface FetchHooks {
  fetchSource?: (ctx: FetchCtx) => Promise<void>;
  fetchOsm?: (ctx: FetchCtx) => Promise<void>;
  fetchLate?: (ctx: FetchCtx) => Promise<void>;
}
