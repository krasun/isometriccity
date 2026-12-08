/**
 * Open Graph / Twitter card images (1200×630) of the pages without a map: /blog and each post, /authors and each
 * author. Drawn as HTML in the site's own look (Geist, the dark palette, hairline borders) and shot in Chromium.
 * The city pages and the home page have their own, from the map tiles (og.ts).
 *
 *   npm run og-pages
 *     → web/public/og/pages/blog.jpg, og/pages/blog/<post>.jpg, og/pages/authors.jpg, og/pages/authors/<slug>.jpg
 *
 * A card that shows a map image carries that map's credit line (© OpenStreetMap contributors, the city's own
 * sources, "Painted with AI" where the map is painted), as the map does.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { CHROME, CHROME_ARGS, ROOT } from "./paths.ts";
import { REGIONS } from "./places.ts";
import { AUTHORS } from "../../web/src/authors.ts";

const W = 1200, H = 630;
const PUBLIC = join(ROOT, "web", "public"), OUT = join(PUBLIC, "og", "pages");
const FONTS = join(ROOT, "node_modules", "@fontsource-variable");
const file = (p: string) => pathToFileURL(p).href;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** the credit line of a region's map images: its first credit line (OSM + its main source), and painted or not */
function credit(region: string) {
  const r = REGIONS[region], painted = r.credits.some((l) => /painted with AI/i.test(l));
  return r.credits[0] + (painted && !/painted with AI/i.test(r.credits[0]) ? " · Painted with AI" : "");
}
/** which map a post's cover shows */
const COVER_REGION: Record<string, string> = {
  "screenshot-stuttgart.jpg": "stuttgart", "screenshot-zagreb.jpg": "zagreb", "screenshot-krakow.jpg": "wieliczka",
  "screenshot-tel-aviv.jpg": "israel-center", "render-vs-painted.jpg": "israel-center",
  "render-height-painted.jpg": "israel-center", "paint-windows.jpg": "israel-center",
};
const CITY_REGION: Record<string, string> = {
  "tel-aviv-yafo": "israel-center", stuttgart: "stuttgart", zagreb: "zagreb", wieliczka: "wieliczka", krakow: "wieliczka", munich: "munich",
  brussels: "brussels", wuerzburg: "wuerzburg",
};

interface Post { slug: string; title: string; description: string; date: string; author: string; image: string }
function posts(): Post[] {
  const dir = join(ROOT, "web", "src", "pages", "blog");
  return readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => {
    const fm = readFileSync(join(dir, f), "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const get = (k: string) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1].trim() ?? "";
    return { slug: f.replace(/\.md$/, ""), title: get("title"), description: get("description"), date: get("date"), author: get("author"), image: get("image") };
  }).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

const CSS = `
@font-face { font-family: Geist; src: url(${file(join(FONTS, "geist/files/geist-latin-wght-normal.woff2"))}) format("woff2"); font-weight: 100 900; }
@font-face { font-family: Geist; src: url(${file(join(FONTS, "geist/files/geist-latin-ext-wght-normal.woff2"))}) format("woff2"); font-weight: 100 900;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "Geist Mono"; src: url(${file(join(FONTS, "geist-mono/files/geist-mono-latin-wght-normal.woff2"))}) format("woff2"); font-weight: 100 900; }
@font-face { font-family: "Geist Mono"; src: url(${file(join(FONTS, "geist-mono/files/geist-mono-latin-ext-wght-normal.woff2"))}) format("woff2"); font-weight: 100 900;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF; }
* { box-sizing: border-box; }
html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #0e0f12; color: #e6e6e6; font-family: Geist, sans-serif;
  -webkit-font-smoothing: antialiased; }
/* a faint grid, as on drafting paper, fading out to the right */
body::before { content: ""; position: absolute; inset: 0; background-image: linear-gradient(#262932 1px, transparent 1px), linear-gradient(90deg, #262932 1px, transparent 1px);
  background-size: 48px 48px; opacity: 0.35; mask-image: linear-gradient(90deg, #000, transparent 70%); }
.card { position: relative; width: ${W}px; height: ${H}px; padding: 64px; display: flex; gap: 48px; }
.text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 12px; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
.brand .section { font-family: "Geist Mono", monospace; font-size: 18px; font-weight: 400; color: #9aa0aa; letter-spacing: 0; }
.brand .section::before { content: "/"; margin-right: 12px; color: #3a3f4b; }
h1 { margin: auto 0 0; font-size: 60px; line-height: 1.05; font-weight: 600; letter-spacing: -0.045em; text-wrap: balance; }
h1.big { font-size: 84px; }
.sub { margin: 20px 0 0; font-size: 24px; line-height: 1.4; color: #9aa0aa; text-wrap: pretty; }
.by { margin-top: 36px; display: flex; align-items: center; gap: 14px; font-size: 20px; }
.by img { width: 48px; height: 48px; border-radius: 50%; border: 1px solid #262932; object-fit: cover; }
.mono { font-family: "Geist Mono", monospace; font-size: 16px; color: #9aa0aa; }
.panel { position: relative; flex: none; width: 440px; border-radius: 20px; overflow: hidden; border: 1px solid #262932; background: #17191e; }
.panel > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.panel .credit { position: absolute; left: 0; right: 0; bottom: 0; padding: 10px 16px 11px; font-family: "Geist Mono", monospace; font-size: 11px;
  line-height: 1.5; color: rgba(255, 255, 255, 0.85); background: rgba(14, 15, 18, 0.86); border-top: 1px solid #262932; text-wrap: balance; }
.stack { display: grid; grid-template-rows: 1fr 1fr; gap: 12px; flex: none; width: 440px; }
.stack .panel { width: auto; }
.faces { margin-top: 40px; display: flex; }
.faces img { width: 84px; height: 84px; border-radius: 50%; border: 3px solid #0e0f12; object-fit: cover; margin-right: -14px; background: #17191e; }
.avatar { width: 132px; height: 132px; border-radius: 50%; border: 1px solid #262932; object-fit: cover; margin-top: auto; }
.avatar + h1 { margin-top: 28px; }
`;

const page = (body: string) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${body}</body></html>`;
const brand = (section: string) => `<div class="brand">IsometricCity.com<span class="section">${esc(section)}</span></div>`;
const pub = (p: string) => file(join(PUBLIC, p.replace(/^\//, "")));
/** a map picture in a rounded panel, its credit along the bottom; `crop` shifts and scales it (CSS object-position, transform) */
const panel = (src: string, credit: string, style = "") =>
  `<div class="panel"><img src="${src}" style="${style}"><div class="credit">${esc(credit)}</div></div>`;
/** a city's social card cropped past its baked-in title and credits, as the site's cards do */
const CITY_CROP = "object-position: 100% 50%; transform: scale(1.45); transform-origin: 75% 45%;";
/** site screenshots: scaled from the top so their own credit bar falls outside the panel (the panel carries the credit) */
const cover = (img: string) => (img.startsWith("screenshot-") ? "transform: scale(1.08); transform-origin: 50% 0;" : "");
const date = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

const cards: Array<{ out: string; html: string }> = [];
const all = posts();
for (const p of all) {
  const a = AUTHORS[p.author], img = p.image.split("/").pop()!;
  cards.push({ out: `blog/${p.slug}.jpg`, html: page(`<div class="card"><div class="text">${brand("resources")}
    <h1>${esc(p.title)}</h1>
    <div class="by"><img src="${pub(`/authors/${p.author}.jpg`)}"><span>${esc(a.name)}</span><span class="mono">· ${date(p.date)}</span></div>
  </div>${panel(pub(p.image), credit(COVER_REGION[img] ?? "israel-center"), cover(img))}</div>`) });
}
cards.push({ out: "blog.jpg", html: page(`<div class="card"><div class="text">${brand("resources")}
  <h1 class="big">Resources</h1>
  <p class="sub">How the isometric city maps are built: open data, one camera, AI painting.</p>
</div><div class="stack">${all.slice(0, 2).map((p) => { const img = p.image.split("/").pop()!; return panel(pub(p.image), credit(COVER_REGION[img] ?? "israel-center"), cover(img)); }).join("")}</div></div>`) });

const people = Object.entries(AUTHORS).sort(([, a], [, b]) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
cards.push({ out: "authors.jpg", html: page(`<div class="card"><div class="text">${brand("authors")}
  <h1 class="big">Authors</h1>
  <p class="sub">Each city is built by someone who knows it.</p>
  <p class="mono" style="margin: 12px 0 0">${people.flatMap(([, a]) => a.cities.map((c) => esc(c.title))).sort((x, y) => x.localeCompare(y, "en")).join(" · ")}</p>
  <div class="faces">${people.map(([slug]) => `<img src="${pub(`/authors/${slug}.jpg`)}">`).join("")}</div>
</div></div>`) });
for (const [slug, a] of people) {
  const city = a.cities[0], region = CITY_REGION[city.slug];
  const pic = region ? panel(pub(`/og/${city.slug}.jpg`), credit(region), CITY_CROP)
    : panel(pub(`/og/${city.slug}.jpg`), "© OpenStreetMap contributors · Copernicus DEM © DLR, Airbus DS", CITY_CROP); // Bratislava, on its maker's site
  cards.push({ out: `authors/${slug}.jpg`, html: page(`<div class="card"><div class="text">${brand("authors")}
    <img class="avatar" src="${pub(`/authors/${slug}.jpg`)}">
    <h1>${esc(a.name)}</h1>
    <p class="sub">${esc(a.role)}<br><span class="mono">Isometric map of ${a.cities.map((c) => esc(c.title)).join(", ")}</span></p>
  </div>${pic}</div>`) });
}

const tmp = join(tmpdir(), `ogpages-${process.pid}`);
mkdirSync(tmp, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: [...CHROME_ARGS, "--allow-file-access-from-files"] });
const tab = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
for (const c of cards) {
  const html = join(tmp, "card.html");
  writeFileSync(html, c.html);
  await tab.goto(file(html), { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  const png = await tab.screenshot({ type: "png" });
  const out = join(OUT, c.out);
  mkdirSync(join(out, ".."), { recursive: true });
  await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(out);
  console.log(`  ${c.out}`);
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
