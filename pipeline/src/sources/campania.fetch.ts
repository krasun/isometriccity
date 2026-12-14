/**
 * Campania: the PST LiDAR sheets and the CTR 2020 files (both CC BY 4.0) where they are missing, the cadastre's
 * footprints (campania.ts) and every OSM building, for those the cadastre lacks.
 *
 * PST (MASE): the 2 m sheets touching the area, from the Banca Dati PST's own API (no login): the grid layer names
 * the sheets, a download job per kind (DTM, DSM First) is asked for, its events say where the zip is. Into
 * data/raw/pst/extracted/ as campania_<contract>_<sheet>_<DTM|DSMFirst>.tiff, as campania.ts reads them.
 * CTR 2020 (Regione Campania): each of the region's comuni's DTM_5k.zip (the 5 m ASC sheets, into
 * data/raw/ctr2020/extracted/dtm/) and DBT_5K.zip (its Database Topografico, into extracted/dbt/<comune>/), from the
 * comune's SharePoint folder; its guest link (from the region's download index) sets the cookie the files need.
 * Both are shared raw data (archived as "shared"), downloaded once.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fetchCatasto } from "../campania.ts";
import type { FetchCtx } from "../fetchctx.ts";
import { RAW } from "../paths.ts";

export { fetchOsm } from "./gugik.fetch.ts";

const PST = join(RAW, "pst", "extracted"), CTR = join(RAW, "ctr2020", "extracted");
const TMP = join(RAW, "pst", "zips");

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { ...init, signal: AbortSignal.timeout(120_000) });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
      return (await r.json()) as T;
    } catch (e) {
      if (i >= 4) throw new Error(`${url.slice(0, 120)}: ${(e as Error).message}`);
      await new Promise((res) => setTimeout(res, 5000 * i));
    }
  }
}

// ---- PST LiDAR ---------------------------------------------------------------------------------------------
const GRID = "https://gis.platform.sim.mase.gov.it/portalgis/rest/services/Hosted/Grigliato_lidar/FeatureServer/1/query";
const API = "https://sim.mase.gov.it/core/api/esri/api/v1/downloads";
const KINDS = [["dtm_2x2", "DTM"], ["dsm_first_2x2", "DSMFirst"]] as const;
type Tile = { fid: string; tavola: string; regione: string; contratto: string };

/** One download job: the zips' URLs from its event stream, once it says `end`. */
async function job(layer: string, tiles: Tile[]): Promise<string[]> {
  const r = await json<{ idSessione: string; numberOfUrl: number }>(API, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ canale: "PST2", prodotto: "LIDAR_2014", layer, tileList: tiles, metadataList: [] }),
  });
  const res = await fetch(`${API}/${r.idSessione}/events`, { signal: AbortSignal.timeout(30 * 60_000) });
  if (!res.ok || !res.body) throw new Error(`pst events ${res.status}`);
  let text = "";
  const dec = new TextDecoder();
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    text += dec.decode(chunk, { stream: true });
    if (/event:\s*end/.test(text)) break;
  }
  const urls = [...new Set(text.match(/https?:\/\/[^"\s\\]+\/downloads\/[^"\s\\]+\/file\/[^"\s\\]+/g) ?? [])];
  return urls.map((u) => u.replace(/^https?:\/\/[^/]+(\/core\/api\/esri)?\/api\/v1\/downloads/, API));
}

async function pstSheets([s, w, n, e]: number[]) {
  const q = new URLSearchParams({ geometry: `${w},${s},${e},${n}`, geometryType: "esriGeometryEnvelope", inSR: "4326",
    spatialRel: "esriSpatialRelIntersects", outFields: "fid,tavola,contratto,regione", returnGeometry: "false", f: "json" });
  const grid = await json<{ features: Array<{ attributes: Tile }> }>(`${GRID}?${q}`);
  // sheets without a contract (" ": the sea, never surveyed) come back as empty files
  const tiles = grid.features.map((f) => f.attributes).filter((t) => String(t.contratto ?? "").trim())
    .map((t) => ({ ...t, fid: String(t.fid), contratto: String(t.contratto).trim() }));
  mkdirSync(PST, { recursive: true });
  const have = new Set(readdirSync(PST));
  for (const [layer, kind] of KINDS) {
    const missing = tiles.filter((t) => !have.has(`${t.regione.toLowerCase()}_${t.contratto}_${t.tavola}_${kind}.tiff`));
    console.log(`  pst ${kind}: ${tiles.length} sheets with data over the area, ${missing.length} to download`);
    for (let i = 0; i < missing.length; i += 20) { // the portal's cart takes 20 sheets per request
      const urls = await job(layer, missing.slice(i, i + 20));
      if (!urls.length) throw new Error(`pst ${kind}: the download job named no file`);
      mkdirSync(TMP, { recursive: true });
      for (const [k, url] of urls.entries()) {
        const zip = join(TMP, `${kind}-${i}-${k}.zip`);
        execFileSync("curl", ["-sSfL", "--retry", "4", "-o", zip, url]);
        execFileSync("unzip", ["-o", "-j", "-q", zip, "*.tiff", "-d", PST]);
        for (const f of readdirSync(PST)) if (statSync(join(PST, f)).size === 0) rmSync(join(PST, f)); // no data there
        rmSync(zip);
      }
    }
  }
}

// ---- CTR 2020 ----------------------------------------------------------------------------------------------
const LINKS = "https://geomaps.regione.campania.it/federated/rest/services/Amministrativo/Mappa_CTR2020___Link_Download_Comuni_MIL1/MapServer/0/query";
const SITE = "https://regionecampania.sharepoint.com/sites/50-09-92-CTR2020/Documenti%20condivisi/Regione%20Campania";

function ctrComune(comune: string) {
  const done = join(CTR, `.${comune}`);
  if (existsSync(done)) return Promise.resolve();
  return (async () => {
    const q = new URLSearchParams({ where: `comune='${comune.replace(/'/g, "''")}'`, outFields: "comune,prov,link_dir", returnGeometry: "false", f: "json" });
    const r = await json<{ features: Array<{ attributes: { comune: string; prov: string; link_dir: string } }> }>(`${LINKS}?${q}`);
    const a = r.features[0]?.attributes;
    if (!a) throw new Error(`ctr: no download links for the comune ${comune}`);
    mkdirSync(join(CTR, "dtm"), { recursive: true });
    const jar = join(CTR, ".cookies"), zips = join(CTR, ".zips");
    mkdirSync(zips, { recursive: true });
    // the folder's guest link sets the cookie that opens its files
    execFileSync("curl", ["-sSfL", "--retry", "4", "-c", jar, "-b", jar, "-o", "/dev/null", a.link_dir]);
    const folder = `${SITE}/${encodeURIComponent(a.prov)}/${encodeURIComponent(a.comune)}`;
    const get = (file: string) => { const out = join(zips, file); execFileSync("curl", ["-sSfL", "--retry", "4", "-c", jar, "-b", jar, "-o", out, `${folder}/${file}`]); return out; };
    const dtm = get("DTM_5k.zip");
    execFileSync("unzip", ["-o", "-j", "-q", dtm, "*.asc", "-d", join(CTR, "dtm")]);
    const dbt = get("DBT_5K.zip");
    mkdirSync(join(CTR, "dbt", a.comune), { recursive: true });
    execFileSync("unzip", ["-o", "-q", dbt, "-d", join(CTR, "dbt", a.comune)]);
    rmSync(zips, { recursive: true, force: true }); rmSync(jar, { force: true });
    writeFileSync(done, `${new Date().toISOString()}\n`);
    console.log(`  ctr ${a.comune}: DTM 5 m sheets and the Database Topografico`);
  })();
}

export async function fetchSource({ area, region, dir }: FetchCtx) {
  const [s, w, n, e] = area.bbox, m = 0.002; // as scene.ts: buildings centred just outside reach into edge tiles
  await pstSheets([s - m, w - m, n + m, e + m]);
  for (const c of region.municipalities ?? []) await ctrComune(c);
  console.log(`  catasto: ${(await fetchCatasto(dir, [s - m, w - m, n + m, e + m])).length} footprints`);
}
