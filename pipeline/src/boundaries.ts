/**
 * Fetch a region's municipal boundaries (OSM admin_level=8, or the region's adminLevels) from Overpass, or
 * from the region's local extract (osmExtract) when its boundariesFrom is "extract".
 *
 *   npm -w pipeline run boundaries -- israel-center      -> data/raw/boundaries/<region>.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REGIONS } from "./places.ts";
import { localOsm } from "./osmlocal.ts";
import { overpass } from "./overpass.ts";
import { RAW } from "./paths.ts";


const id = process.argv[2] ?? "israel-center", region = REGIONS[id];
if (!region) throw new Error(`unknown region ${id}`);
// "Name@9": only that name's relation at that admin_level (a village elsewhere shares a district's name: Munich's Moosach)
const wanted = region.municipalities.map((m) => { const [name, level] = m.split("@"); return { name, level }; });
const isWanted = (t: Record<string, string>) => wanted.some((w) => w.name === t.name && (!w.level || w.level === t.admin_level));
const names = wanted.map((w) => w.name.replace(/[-]/g, "\\-")).join("|");
const levels = region.adminLevels ?? ["8"];
const { lat: la, lon: lo } = region.origin, reach = 0.6; // ~50 km around the origin: enough for any city's borders
const data = region.boundariesFrom === "extract" && region.osmExtract
  // boundary relations completed beyond the box (osmium only completes multipolygons by default)
  ? await localOsm(region.osmExtract, [la - reach, lo - reach, la + reach, lo + reach], (type, t) =>
    type === "relation" && t.boundary === "administrative" && levels.includes(t.admin_level) && isWanted(t),
  ["r/boundary=administrative"], "multipolygon,boundary")
  : await overpass(`[out:json][timeout:240];
area["name:en"="${region.country}"]["admin_level"="2"]->.il;
relation["boundary"="administrative"]["admin_level"~"^(${levels.join("|")})$"]["name"~"^(${names})$"](area.il);
out body geom;`);
// names repeat across a country (a second Leonberg in Bavaria): keep relations within 150 km of the origin (the flat map's reach)
const { lat: lat0, lon: lon0 } = region.origin;
const near = (q: { lat: number; lon: number }) =>
  Math.hypot((q.lat - lat0) * 111.2, (q.lon - lon0) * 111.2 * Math.cos((lat0 * Math.PI) / 180)) < 150;
data.elements = data.elements.filter((e: any) => isWanted(e.tags) && e.members?.some((m: any) => m.geometry?.some(near)));
// members outside the extract come without geometry: dropped, but never quietly (the border has a gap there)
for (const e of data.elements) {
  const n = e.members.length;
  e.members = e.members.filter((m: any) => m.type !== "way" || m.geometry?.length);
  if (e.members.length < n) console.warn(`  ${e.tags.name} (admin_level ${e.tags.admin_level}): ${n - e.members.length} border ways missing from the extract`);
}
// a name used twice nearby (Zagreb's "Gradska četvrt Donji grad" and another town's): keep the one nearest the origin,
// per admin level (a city-county like Stuttgart can carry its name at two levels)
const dist = (e: any) => {
  const ps = e.members.flatMap((m: any) => m.geometry ?? []);
  return Math.hypot(ps.reduce((a: number, q: any) => a + q.lat, 0) / ps.length - lat0, ps.reduce((a: number, q: any) => a + q.lon, 0) / ps.length - lon0);
};
const nearest = new Map<string, any>();
for (const e of data.elements) {
  const k = `${e.tags.admin_level}:${e.tags.name}`;
  if (!nearest.has(k) || dist(e) < dist(nearest.get(k))) nearest.set(k, e);
}
data.elements = [...nearest.values()];
// an empty answer (Overpass after a 502 retry) would wipe every border: keep the file there is
if (!data.elements.length) throw new Error(`${id}: no boundaries found, ${id}.json left as it was`);
mkdirSync(join(RAW, "boundaries"), { recursive: true });
writeFileSync(join(RAW, "boundaries", `${id}.json`), JSON.stringify(data));
console.log("  boundaries:", data.elements.map((e: any) => e.tags["name:en"] ?? e.tags.name).join(", "));
// the city's districts for the map's labels (region.labels.districts): Overpass, with their geometry
const districts = region.labels?.districts;
if (districts) {
  const d = await overpass(`[out:json][timeout:240];
area["boundary"="administrative"]["admin_level"~"^(${levels.join("|")})$"]["name"="${districts.in}"]->.c;
relation["boundary"="administrative"]["admin_level"="${districts.level}"](area.c);
out body geom;`);
  if (!d.elements.length) throw new Error(`${id}: no districts found, ${id}-districts.json left as it was`);
  writeFileSync(join(RAW, "boundaries", `${id}-districts.json`), JSON.stringify(d));
  console.log("  districts:", d.elements.map((e: any) => e.tags.name).join(", "));
}
