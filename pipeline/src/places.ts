/**
 * Regions and cities of Isometric World, as tables: REGIONS and CITIES by id, shared by the pipeline and the web
 * viewer. The data is in regions/<id>/region.ts, one folder per region (pipeline/src/region.ts: what a region is);
 * this file only joins them. To add a region or a city, edit its folder, not this file.
 */
import * as ALL from "../../regions/index.ts";
import { DEM, OSM, type City, type Link, type Maker, type Region, type RegionModule } from "./region.ts";

export type { Airfield, City, Link, Maker, Region, RegionModule, RegionSite, RoofSign } from "./region.ts";

/** Every region's module, by id (A to Z: the order of regions/index.ts means nothing). */
export const MODULES: RegionModule[] = Object.values(ALL).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
{
  const seen = new Map<string, string>();
  for (const m of MODULES) {
    if (seen.has(`region ${m.id}`)) throw new Error(`regions: two regions are called ${m.id}`);
    seen.set(`region ${m.id}`, m.id);
    for (const slug of Object.keys(m.cities)) {
      if (seen.has(slug)) throw new Error(`regions: city ${slug} is in ${seen.get(slug)} and ${m.id}`);
      seen.set(slug, m.id);
    }
  }
}

export const REGIONS: Record<string, Region> = Object.fromEntries(MODULES.map((m) => [m.id, m.region]));

export const CITIES: Record<string, City> = Object.fromEntries(MODULES.flatMap((m) =>
  Object.entries(m.cities).map(([slug, c]) => [slug, { title: c.title, region: m.id, center: c.center, widthM: c.widthM }])));

export const DEFAULT_CITY = "tel-aviv-yafo";

/** What the site says about a city: its region's RegionSite, with the city's own makers and sources where it has them. */
export function citySite(slug: string): { painted: boolean; madeBy: Maker; sources: Link[]; credits: string[] } {
  const m = MODULES.find((r) => slug in r.cities);
  if (!m) return { painted: true, madeBy: { slug: "dmytro-krasun", name: "Dmytro Krasun" }, sources: [OSM, DEM], credits: [] };
  const c = m.cities[slug];
  return { painted: m.site.painted, madeBy: c.madeBy ?? m.site.madeBy, sources: c.sources ?? m.site.sources, credits: m.site.credits };
}
