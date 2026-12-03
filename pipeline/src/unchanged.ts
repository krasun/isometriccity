/**
 * Does a change to shared code leave a region as it was? Runs the pipeline's steps on test patches twice, with the
 * code of a git ref and with the working tree, on the same raw data, and compares every file they write byte for
 * byte (and, with --render, every tile pixel for pixel).
 *
 *   npm run unchanged -- rothschild schlossplatz            # ground + scene against HEAD
 *   npm run unchanged -- jelacic --ref main --render        # + render (colour and height tiles), against main
 *   npm run unchanged -- grand-place --steps scene,render   # only these steps (each reads the outputs of the ones before:
 *                                                           # steps left out are taken from the old code's run)
 *
 * Nothing under data/ is written: the runs go to a scratch folder (--scratch, default the system's temp folder),
 * which gets a copy of data/raw/<area>/ and links to the rest of data/raw/ (extracts, terrain, 3D models). The area's
 * raw data must be here already (`npm run fetch -- <area>`, or `npm run pull`); fetch is not run (the network answers
 * differently from run to run). Exits 1 when anything differs.
 *
 * A refactor of shared code (scene.ts, ground.ts, renderer.ts, the presets, the sources) is done when this says
 * "identical" on a test patch of every `sources` it touches: rothschild (tlv), schlossplatz (lgl), jelacic (zg3d),
 * wieliczka-rynek or krakow-test (gugik), marienplatz (bayern), grand-place (bxl), a tbn-* area (OSM only).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { AREAS } from "./areas.ts";
import { RAW, ROOT } from "./paths.ts";

const { values: args, positionals: areas } = parseArgs({
  allowPositionals: true,
  options: {
    ref: { type: "string", default: "HEAD" },
    render: { type: "boolean", default: false },
    steps: { type: "string" },
    scratch: { type: "string", default: join(tmpdir(), "isometric-unchanged") },
    keep: { type: "boolean", default: false }, // leave the scratch folder (to look at what differs)
  },
});
if (!areas.length) throw new Error("usage: unchanged.ts <area…> [--ref <git ref>] [--render] [--steps ground,scene,render] [--keep]");
for (const a of areas) {
  if (!AREAS[a]) throw new Error(`unknown area ${a}`);
  if (!existsSync(join(RAW, a))) throw new Error(`${a}: no raw data (npm run fetch -- ${a}, or npm run pull -- ${AREAS[a].region})`);
}
const ALL = ["ground", "scene", "render"] as const;
const STEPS = args.steps ? args.steps.split(",") : args.render ? [...ALL] : ["ground", "scene"];
for (const s of STEPS) if (!(ALL as readonly string[]).includes(s)) throw new Error(`unknown step ${s} (${ALL.join(", ")})`);
/** what each step writes under data/derived/<area>/ */
const OUT: Record<string, string[]> = { ground: ["ground"], scene: ["scene"], render: ["render", "height"] };

const SCRATCH = args.scratch!, OLD_CODE = join(SCRATCH, "code"), OLD = join(SCRATCH, "old"), NEW = join(SCRATCH, "new");
const git = (...a: string[]) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sha = git("rev-parse", "--short", args.ref!);

// the old code: a worktree of the ref, with this checkout's node_modules
if (existsSync(OLD_CODE)) { try { git("worktree", "remove", "--force", OLD_CODE); } catch { rmSync(OLD_CODE, { recursive: true, force: true }); } }
rmSync(OLD, { recursive: true, force: true }); rmSync(NEW, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });
git("worktree", "add", "--detach", "--force", OLD_CODE, args.ref!);
symlinkSync(join(ROOT, "node_modules"), join(OLD_CODE, "node_modules"));

// the raw data both runs read: the areas' own folders copied (scene.ts caches a file there), the rest linked
mkdirSync(join(OLD, "raw"), { recursive: true });
for (const f of readdirSync(RAW)) {
  if (areas.includes(f)) cpSync(join(RAW, f), join(OLD, "raw", f), { recursive: true, preserveTimestamps: true });
  else if (!AREAS[f]) symlinkSync(join(RAW, f), join(OLD, "raw", f));
}
mkdirSync(NEW, { recursive: true });
symlinkSync(join(OLD, "raw"), join(NEW, "raw"));

function run(code: string, data: string, step: string, area: string): boolean {
  const r = spawnSync(join(ROOT, "node_modules", ".bin", "tsx"), [join("src", `${step}.ts`), area, ...(step === "render" ? ["-j", "2"] : [])],
    { cwd: join(code, "pipeline"), env: { ...process.env, DATA_DIR: data }, encoding: "utf8", maxBuffer: 1 << 30 });
  if (r.status !== 0) console.log(`    ${step} failed:\n${(r.stderr || r.stdout).trim().split("\n").slice(-8).map((l) => `      ${l}`).join("\n")}`);
  return r.status === 0;
}
function hashes(dir: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!existsSync(dir)) return out;
  for (const d of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!d.isFile() || d.name.endsWith(".tmp")) continue;
    const f = join(d.parentPath, d.name);
    out.set(relative(dir, f), createHash("sha256").update(readFileSync(f)).digest("hex"));
  }
  return out;
}
const size = (dir: string) => [...hashes(dir).keys()].reduce((s, f) => s + statSync(join(dir, f)).size, 0);

/** Run-to-run noise of the renderer: how far a value may be off, on what share of a tile's values. */
const NOISE = { by: 1, share: 0.0005 };
async function noise(fa: string, fb: string): Promise<boolean> {
  const [x, y] = await Promise.all([fa, fb].map((f) => sharp(f).raw().toBuffer({ resolveWithObject: true })));
  if (x.info.width !== y.info.width || x.info.height !== y.info.height || x.info.channels !== y.info.channels) return false;
  let n = 0;
  for (let i = 0; i < x.data.length; i++) { const d = Math.abs(x.data[i] - y.data[i]); if (d > NOISE.by) return false; if (d) n++; }
  return n <= x.data.length * NOISE.share;
}

let differ = 0;
console.log(`  ${sha} (${args.ref}) against the working tree: ${STEPS.join(", ")}`);
for (const area of areas) {
  console.log(`  ${area} (${AREAS[area].region})`);
  for (const step of ALL) {
    const compared = STEPS.includes(step);
    // a step that is not compared still has to exist for the next one: the old code makes it, for both runs
    if (!compared && !ALL.slice(ALL.indexOf(step) + 1).some((s) => STEPS.includes(s))) continue;
    if (!run(OLD_CODE, OLD, step, area)) { differ++; break; }
    if (!compared) { for (const d of OUT[step]) cpSync(join(OLD, "derived", area, d), join(NEW, "derived", area, d), { recursive: true, preserveTimestamps: true }); continue; }
    if (!run(ROOT, NEW, step, area)) { differ++; break; }
    for (const d of OUT[step]) {
      const da = join(OLD, "derived", area, d), db = join(NEW, "derived", area, d), a = hashes(da), b = hashes(db);
      let bad = [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).sort();
      // tiles: the GPU does not round every pixel the same way twice. A tile whose values differ by NOISE.by at most,
      // on NOISE.share of them at most, is what two runs of the same code give (the same code rendered twice: 2 of 308 Tbilisi tiles, ≤ 120 of 4.2 M values, 1/255)
      const noisy: string[] = [];
      if (step === "render") for (const f of bad) if (a.has(f) && b.has(f) && await noise(join(da, f), join(db, f))) noisy.push(f);
      bad = bad.filter((f) => !noisy.includes(f));
      if (bad.length) differ++;
      console.log(bad.length ? `    ${d}: ${bad.length} of ${a.size} files DIFFER (${bad.slice(0, 4).join(", ")}${bad.length > 4 ? ", …" : ""})`
        : `    ${d}: identical (${a.size} files, ${(size(db) / 1e6).toFixed(1)} MB)${noisy.length ? `; ${noisy.length} of them but for render noise (≤ ${NOISE.by}/255 on ≤ ${NOISE.share * 100}% of a tile's values: ${noisy.slice(0, 3).join(", ")}${noisy.length > 3 ? ", …" : ""})` : ""}`);
    }
  }
}
git("worktree", "remove", "--force", OLD_CODE);
if (!args.keep) { rmSync(OLD, { recursive: true, force: true }); rmSync(NEW, { recursive: true, force: true }); }
else console.log(`  kept ${OLD} and ${NEW}`);
console.log(differ ? `  NOT the same: ${differ} difference(s)` : "  unchanged");
process.exit(differ ? 1 : 0);
