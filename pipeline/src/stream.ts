/**
 * Build and publish a region area by area, keeping only one area's pictures on this machine at a time:
 *
 *   npm run stream -- agropoli                     # every area of the region
 *   npm run stream -- agropoli agropoli-est        # only these areas (export still lists all the region's)
 *   npm run stream -- agropoli --skip agropoli-borgo --yes -j 4
 *   npm run stream -- agropoli --keep              # build, archive and publish, but delete nothing
 *
 * For each area, in turn:
 *   1. pull it from the archive (archive.ts `pull --area`: its files, other areas' tiles under it, their small files);
 *   2. fetch it if its raw data is not there (first run), then ground and scene where missing, render the missing tiles
 *      (and `render --real` for a preset with realView);
 *   3. archive it and check the archive (`--verify --only`: every local file of the area archived as it is here);
 *   4. export the region `--partial` (tiles not on this machine stay as published) and publish it;
 *   5. delete its pictures and scene (derived/<area>/render*, paint, cutout, fg, windows, scene…) and its raw files
 *      but roads.json and rails.json; the small files export needs for the whole region (manifest, ground, height)
 *      stay. --keep deletes nothing.
 * The disk then holds about one area's pictures at a time. An area is deleted only after its archive check passed,
 * so deleting it is safe; running `stream` is the decision to free that space (AGENTS.md hard rule 6).
 *
 * Resumable: finished areas are listed in data/stream/<region>.json and skipped (--redo builds them again). Publishes
 * to production (hosting.ts) after every area: asks once [y/N] unless --yes. Use R2's S3 API (R2_ACCESS_KEY_ID and
 * R2_SECRET_ACCESS_KEY in .env): through the REST API every area is uploaded twice at ~4 files/s.
 * Shared raw data (data/raw outside the areas: DEMs, the PST and CTR sheets) stays and is archived as "shared" once.
 * Big areas need a bigger Node heap: NODE_OPTIONS=--max-old-space-size=12288 is passed on to every step.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { AREAS } from "./areas.ts";
import { HOSTING } from "./hosting.ts";
import { DATA, DERIVED, RAW } from "./paths.ts";
import { REGIONS } from "./places.ts";
import { s3Keys } from "./r2s3.ts";
import { styleOf } from "./styles.ts";

const argv = process.argv.slice(2);
const opt = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const flag = (k: string) => argv.includes(`--${k}`);
const names = argv.filter((a, i) => !a.startsWith("-") && !["--skip", "-j"].includes(argv[i - 1]));
if (!names.length) throw new Error("usage: npm run stream -- <region> [areas…] [--skip a,b] [-j 2] [--keep] [--redo] [--yes]");
const region = REGIONS[names[0]] ? names[0] : AREAS[names[0]]?.region;
if (!region) throw new Error(`unknown region or area ${names[0]}`);
const regionAreas = Object.keys(AREAS).filter((a) => AREAS[a].region === region && !AREAS[a].mine);
const skip = new Set((opt("skip") ?? "").split(",").filter(Boolean));
const areas = (REGIONS[names[0]] ? regionAreas : names).filter((a) => !skip.has(a));
for (const a of areas) if (AREAS[a]?.region !== region) throw new Error(`${a} is not an area of ${region}`);
const jobs = opt("j") ?? "2";
const real = !!styleOf(REGIONS[region].style).realView && REGIONS[region].look === "styled";

const DONE_FILE = join(DATA, "stream", `${region}.json`);
const done: string[] = existsSync(DONE_FILE) && !flag("redo") ? JSON.parse(readFileSync(DONE_FILE, "utf8")).done ?? [] : [];
const markDone = (a: string) => { done.push(a); mkdirSync(join(DATA, "stream"), { recursive: true }); writeFileSync(DONE_FILE, JSON.stringify({ done }, null, 2) + "\n"); };

/** the region's areas for export: production's world.json order, then the ones being streamed (as rebuild.ts) */
const published = await fetch(`${HOSTING.origin}/regions/${region}/data/world.json?t=${Date.now()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null) as
  { areas?: Array<string | { id: string }> } | null;
const listed = (published?.areas ?? []).map((a) => (typeof a === "string" ? a : a.id)).filter((a) => regionAreas.includes(a));
const exportAreas = [...listed, ...areas.filter((a) => !listed.includes(a))];

const t0 = Date.now(), clock = () => `${Math.round((Date.now() - t0) / 60000)} min`;
const fail = (msg: string): never => { console.error(`\n✗ ${msg}`); process.exit(1); };
/** one pipeline step at nice 15, its output shown as it runs; returns whether it succeeded */
function run(script: string, args: string[], { must = true } = {}) {
  console.log(`\n${clock()}  ▸ ${script} ${args.join(" ")}`);
  const r = spawnSync("nice", ["-n", "15", "npx", "tsx", `src/${script}.ts`, ...args], { cwd: fileURLToPath(new URL("..", import.meta.url)), stdio: "inherit" });
  if (r.status !== 0 && must) fail(`${script} ${args.join(" ")} exited ${r.status}`);
  return r.status === 0;
}
const size = (dir: string): number => {
  if (!existsSync(dir)) return 0;
  if (!statSync(dir).isDirectory()) return statSync(dir).size;
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).reduce((s, d) => s + statSync(join(d.parentPath, d.name)).size, 0);
};
const GB = (b: number) => `${(b / 1e9).toFixed(1)} GB`;
const hasFiles = (dir: string) => existsSync(dir) && readdirSync(dir).length > 0;

/** what is deleted after an area is archived and published: the pictures and the scene (archive.ts pull --area's HEAVY) */
const HEAVY = /^(render[^/]*|paint|cutout|fg|windows|scene|windows-replaced|paint-withdrawn|work)$/;
const KEEP_RAW = new Set(["roads.json", "rails.json", ".fetched"]);
function free(area: string) {
  let bytes = 0;
  // every area's pictures (pull --area brought the neighbours' tiles under this one)
  for (const a of regionAreas) {
    const dir = join(DERIVED, a);
    if (!existsSync(dir)) continue;
    for (const d of readdirSync(dir)) if (HEAVY.test(d)) { bytes += size(join(dir, d)); rmSync(join(dir, d), { recursive: true, force: true }); }
  }
  const raw = join(RAW, area);
  if (existsSync(raw)) for (const f of readdirSync(raw)) if (!KEEP_RAW.has(f)) { bytes += size(join(raw, f)); rmSync(join(raw, f), { recursive: true, force: true }); }
  return bytes;
}

// ---------------------------------------------------------------------------------------------------------- main
const todo = areas.filter((a) => !done.includes(a));
console.log(`stream ${region}: ${todo.length} of ${areas.length} areas to build (${areas.filter((a) => done.includes(a)).join(", ") || "none"} done earlier)`);
console.log(`  export lists ${exportAreas.length} areas; publishes to r2://${HOSTING.bucket} after each; ${flag("keep") ? "keeps everything" : "deletes each area's pictures once archived and published"}`);
if (!s3Keys()) console.warn("  ! no R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY: archive and publish go through the REST API at ~4 files/s");
if (!flag("yes")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ok = /^y(es)?$/i.test((await rl.question("go on? [y/N] ")).trim());
  rl.close();
  if (!ok) process.exit(0);
}

let sharedArchived = false;
for (const area of todo) {
  console.log(`\n━━ ${clock()}  ${area} (${todo.indexOf(area) + 1}/${todo.length})`);
  run("archive", ["pull", region, "--area", area]);
  if (!existsSync(join(RAW, "boundaries", `${region}.json`))) run("boundaries", [region]);
  // fetched completely (a fetch stopped halfway leaves some files: it runs again); the marker is archived with the area
  const fetched = join(RAW, area, ".fetched");
  if (!existsSync(fetched)) { run("fetch", [area]); writeFileSync(fetched, `${new Date().toISOString()}\n`); }
  if (!existsSync(join(DERIVED, area, "ground", "meta.json"))) run("ground", [area]);
  if (!hasFiles(join(DERIVED, area, "scene"))) run("scene", [area]);
  run("render", [area, "-j", jobs]);
  if (real) run("render", [area, "-j", jobs, "--real"]);
  if (existsSync(join(DERIVED, area, "cutouts.json"))) run("cutout", [area]);
  const used = size(join(DERIVED, area)) + size(join(RAW, area));
  // into the archive, and checked, before anything is deleted
  const paths = [`derived/${area}`, `raw/${area}`, `raw/boundaries/${region}.json`].filter((p) => existsSync(join(DATA, p))).join(",");
  run("archive", [region, "--only", paths]);
  if (!sharedArchived) { run("archive", ["shared"]); sharedArchived = true; }
  run("archive", [region, "--verify", "--only", paths]);
  run("export", [...exportAreas, "--partial"]);
  run("publish", [region, "--yes"]);
  if (!flag("keep")) console.log(`  ${area}: ${GB(free(area))} deleted (of ${GB(used)} it took; archived and published)`);
  markDone(area);
}
console.log(`\n✓ ${clock()}: ${todo.length} areas built, archived and published; ${relative(DATA, DONE_FILE)} lists them (--redo builds them again)`);
console.log(`  next: npm run og -- <city> for the social cards, npm run deploy (or a push to main) when the site's pages change`);
