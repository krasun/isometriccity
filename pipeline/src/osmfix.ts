/**
 * Local fixes to OpenStreetMap, applied to every download so they survive a fresh fetch.
 *
 * pipeline/osm-fixes/<region>.json lists what OSM gets wrong or leaves out, each checked against an open orthophoto:
 *   { "el": "way/88645269", "tags": { "surface": "clay" } }                 set tags ("" deletes one)
 *   { "add": "way/-1", "tags": {…}, "outer": "way/24786481" }               a new way on an existing way's geometry
 *   { "add": "relation/-2", "tags": {…}, "outer": "way/23371098",
 *     "inner": { "inset": "way/23371098", "m": 7.3 } }                     a new multipolygon; a ring is a way, an inset
 *                                                                          of one (m metres inwards) or [[lat, lon], …]
 * plus "where" and "evidence" (what the orthophoto shows) for whoever applies them upstream. New elements get negative
 * ids and go into ground.json of every area that holds the ways they are built on.
 *
 * fetch.ts runs this after downloading; by hand (idempotent):  npx tsx src/osmfix.ts <area>…
 * It reports fixes OSM has caught up with ("upstream"): remove those from the file.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AREAS } from "./areas.ts";
import { RAW } from "./paths.ts";

type LatLon = { lat: number; lon: number };
type Ring = string | { inset: string; m: number } | [number, number][];
type Fix = { el?: string; add?: string; tags: Record<string, string>; outer?: Ring; inner?: Ring; where?: string; evidence?: string };

const FIXES = fileURLToPath(new URL("../osm-fixes", import.meta.url));

export function fixesFor(region: string): Fix[] {
  const f = join(FIXES, `${region}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).fixes : [];
}

/** ring shrunk by m metres (miter offset in a local metric frame; fine for the convex shapes of sports grounds) */
export function inset(g: LatLon[], m: number): LatLon[] {
  const lat0 = g[0].lat, kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110540;
  const open = g.length > 1 && g[0].lat === g.at(-1)!.lat && g[0].lon === g.at(-1)!.lon ? g.slice(0, -1) : g;
  const p = open.map((q) => [q.lon * kx, q.lat * ky]);
  const area = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  const sgn = area > 0 ? 1 : -1; // inwards = left of each edge for a counter-clockwise ring
  const out = p.map((a, i) => {
    const prev = p[(i - 1 + p.length) % p.length], next = p[(i + 1) % p.length];
    const n1 = norm([-(a[1] - prev[1]) * sgn, (a[0] - prev[0]) * sgn]), n2 = norm([-(next[1] - a[1]) * sgn, (next[0] - a[0]) * sgn]);
    const b = norm([n1[0] + n2[0], n1[1] + n2[1]]), cos = b[0] * n1[0] + b[1] * n1[1];
    const d = m / Math.max(cos, 0.3);
    return { lat: (a[1] + b[1] * d) / ky, lon: (a[0] + b[0] * d) / kx };
  });
  return [...out, out[0]];
}
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

/** apply the region's fixes to one area's raw OSM files; returns a line per fix */
export function applyOsmFixes(area: string): string[] {
  const a = AREAS[area];
  if (!a) throw new Error(`unknown area ${area}`);
  const fixes = fixesFor(a.region), dir = join(RAW, area);
  if (!fixes.length || !existsSync(dir)) return [];
  const files = readdirSync(dir).filter((f) => f.endsWith(".json") && !f.includes(".bak"))
    .map((f) => ({ f, data: JSON.parse(readFileSync(join(dir, f), "utf8")), dirty: false }))
    .filter((x) => Array.isArray(x.data?.elements));
  const find = (ref: string) => {
    const [type, id] = ref.split("/");
    for (const x of files) for (const el of x.data.elements) if (el.type === type && el.id === Number(id)) return el;
    return null;
  };
  const ring = (r: Ring): LatLon[] | null => {
    if (typeof r === "string") return find(r)?.geometry ?? null;
    if (Array.isArray(r)) return r.map(([lat, lon]) => ({ lat, lon }));
    const g = find(r.inset)?.geometry;
    return g ? inset(g, r.m) : null;
  };
  const log: string[] = [];
  for (const fx of fixes) {
    if (fx.el) {
      let hits = 0, already = 0;
      for (const x of files) for (const el of x.data.elements) {
        if (`${el.type}/${el.id}` !== fx.el) continue;
        hits++;
        const t = (el.tags ??= {});
        if (Object.entries(fx.tags).every(([k, v]) => (v === "" ? !(k in t) : t[k] === v))) { already++; continue; }
        for (const [k, v] of Object.entries(fx.tags)) if (v === "") delete t[k]; else t[k] = v;
        (el.fixed ??= true), (x.dirty = true);
      }
      if (hits) log.push(`${fx.el}: ${already === hits ? (find(fx.el)?.fixed ? "already applied" : "upstream (remove the fix)") : "tags set"}`);
    } else if (fx.add) {
      const [type, sid] = fx.add.split("/"), id = Number(sid), ground = files.find((x) => x.f === "ground.json");
      if (!ground || !(id < 0)) continue;
      const outer = fx.outer ? ring(fx.outer) : null, inner = fx.inner ? ring(fx.inner) : null;
      if (!outer) continue; // not in this area
      const el = type === "way"
        ? { type, id, tags: fx.tags, geometry: outer, fixed: true }
        : { type, id, tags: { type: "multipolygon", ...fx.tags }, fixed: true, members: [
            { type: "way", ref: id * 1000 - 1, role: "outer", geometry: outer },
            ...(inner ? [{ type: "way", ref: id * 1000 - 2, role: "inner", geometry: inner }] : [])] };
      const els = ground.data.elements, at = els.findIndex((e: any) => e.type === type && e.id === id);
      if (at >= 0) els[at] = el; else els.push(el);
      ground.dirty = true;
      log.push(`${fx.add}: ${at >= 0 ? "updated" : "added"} (${fx.tags.leisure ?? Object.values(fx.tags)[0]})`);
    }
  }
  for (const x of files) if (x.dirty) writeFileSync(join(dir, x.f), JSON.stringify(x.data));
  return log;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const areas = process.argv.slice(2);
  if (!areas.length) { console.error("usage: npx tsx src/osmfix.ts <area>…"); process.exit(1); }
  for (const area of areas) for (const l of applyOsmFixes(area)) console.log(`  ${area}: ${l}`);
}
