/**
 * Data sources: where a region's buildings, trees and terrain come from beyond OSM (Region `sources`; unset: "osm").
 * Each is a descriptor in sources/<id>.ts (what it provides, as capabilities the shared steps ask for, and its credit
 * in the render manifest), listed once in sources/index.ts, and optionally sources/<id>.fetch.ts (its downloads,
 * called by fetch.ts). Pure data here: the renderer page imports it too.
 *
 * The shared steps (fetch, ground, scene, render) ask a capability, never a source's name, wherever several sources
 * share a behaviour. What only one source does (reading its own format, its own filters) is still a block of that
 * source in scene.ts or ground.ts, behind `region.sources === "<id>"`.
 *
 * A new source: sources/<id>.ts, a line in sources/index.ts, sources/<id>.fetch.ts, its reader module, and its
 * credit in ATTRIBUTION.md and the region's `credits`.
 */
import * as ALL from "./sources/index.ts";
import type { Region } from "./region.ts";
import type { Source } from "./source.ts";

export { defineSource, type Source } from "./source.ts";

/** Region `sources`: the ids of sources/index.ts ("osm" is what a region without `sources` uses). */
export type SourceId = Exclude<keyof typeof ALL, "osm">;

export const SOURCES: Record<string, Source> = Object.fromEntries(Object.values(ALL).map((s) => [s.id, s]));

/** The source of a region. */
export function sourceOf(region: Pick<Region, "sources">): Source {
  const s = SOURCES[region.sources ?? "osm"];
  if (!s) throw new Error(`unknown sources "${region.sources}" (pipeline/src/sources/index.ts)`);
  return s;
}
/** Whether the region is drawn in the styled look: its `look`, or a source that always is. */
export const styledLook = (region: Pick<Region, "sources" | "look">) => region.look === "styled" || sourceOf(region).styled;
