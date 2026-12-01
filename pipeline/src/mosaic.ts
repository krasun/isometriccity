/**
 * A painted district from overlapping overview paintings (landmark.ts), assembled into one cutout painting:
 * the pieces joined along seams cut where neighbours agree best (no cross-fade, so nothing shows twice), then the
 * district's landmarks, each painted at native scale, pasted over their own frame (fading out towards its edge; inside
 * each landmark's key only its own painting), so the pieces' own, slightly shifted copies of them can't peek out.
 *
 *   npm -w pipeline exec tsx src/mosaic.ts <area> <name>
 *       reads pipeline/landmarks/<name>/mosaic.json:
 *         { "frame": [x, y, w, h],                        the district, global art px
 *           "grid": [["nw", "ne"], ["sw", "se"]],          landmark-<name>-<piece>/ overviews, 2 × 2, overlapping, all one size
 *           "landmarks": ["neues-rathaus", "frauenkirche"] landmark-<l>/ (art.png, mask.png), pasted in this order }
 *       → <area>/landmark-<name>-mosaic/art.png (w × h) and mask.png (the frame, inset so cutout.ts's feather fades
 *         into the render inside it). Then add the cutout to <area>/cutouts.json before the landmarks' own:
 *         { "name": "<name>", "key": { "mask": "landmark-<name>-mosaic/mask.png", "frame": [...], "grow": 0,
 *           "feather": 60, "art": "landmark-<name>-mosaic/art.png" } }, and run cutout.ts.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { openArea } from "./areas.ts";
import { DERIVED, PIPELINE, readJson } from "./paths.ts";

sharp.cache(false);
const [areaName, name] = process.argv.slice(2);
if (!areaName || !name) throw new Error("usage: mosaic.ts <area> <name>");
openArea(areaName);
const base = join(DERIVED, areaName);
const cfg = readJson<{ frame: [number, number, number, number]; grid: string[][]; landmarks: string[] }>(join(PIPELINE, "landmarks", name, "mosaic.json"));
const [X0, Y0, W, H] = cfg.frame;
const meta = (n: string) => readJson<{ frame: [number, number, number, number] }>(join(base, `landmark-${n}`, "landmark.json")).frame;
const pieces = cfg.grid.map((row) => row.map((p) => `${name}-${p}`));
const [, , QW, QH] = meta(pieces[0][0]);
const OX = meta(pieces[0][1])[0] - X0, OY = meta(pieces[1][0])[1] - Y0; // where the second column and row start
const EDGE = 40, FEATHER = 6; // seams keep off the band's edges; a few px of blend along the cut

const load = (n: string, w: number, h: number) =>
  sharp(join(base, `landmark-${n}`, "art.png"), { limitInputPixels: false }).removeAlpha().resize(w, h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();

/** the least-cost path across a band: `cost(i, k)` along `len` steps, `band` offsets each; moves ±1 per step */
function seam(len: number, band: number, cost: (i: number, k: number) => number) {
  const acc = new Float32Array(len * band), from = new Int16Array(len * band);
  for (let k = 0; k < band; k++) acc[k] = cost(0, k);
  for (let i = 1; i < len; i++) for (let k = 0; k < band; k++) {
    let best = acc[(i - 1) * band + k], bk = k;
    for (const d of [-1, 1]) { const kk = k + d; if (kk >= 0 && kk < band && acc[(i - 1) * band + kk] < best) { best = acc[(i - 1) * band + kk]; bk = kk; } }
    acc[i * band + k] = best + cost(i, k); from[i * band + k] = bk;
  }
  let k = 0;
  for (let j = 1; j < band; j++) if (acc[(len - 1) * band + j] < acc[(len - 1) * band + k]) k = j;
  const out = new Int32Array(len);
  for (let i = len - 1; i >= 0; i--) { out[i] = k; k = from[i * band + k]; }
  return out;
}
const diff = (a: Buffer, ia: number, b: Buffer, ib: number) => Math.abs(a[ia] - b[ib]) + Math.abs(a[ia + 1] - b[ib + 1]) + Math.abs(a[ia + 2] - b[ib + 2]);

/** left | right (both QW × QH) → W × QH, joined along a vertical seam */
function joinRow(L: Buffer, R: Buffer) {
  const band = QW - OX;
  const cut = seam(QH, band, (y, x) => diff(L, (y * QW + OX + x) * 3, R, (y * QW + x) * 3) + (x < EDGE || x >= band - EDGE ? 1e4 : 0));
  const out = Buffer.alloc(W * QH * 3);
  for (let y = 0; y < QH; y++) for (let x = 0; x < W; x++) {
    const t = Math.min(1, Math.max(0, (x - OX - cut[y] + FEATHER) / (2 * FEATHER)));
    const l = x < QW ? (y * QW + x) * 3 : -1, r = x >= OX ? (y * QW + x - OX) * 3 : -1, o = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) out[o + c] = l < 0 ? R[r + c] : r < 0 ? L[l + c] : L[l + c] * (1 - t) + R[r + c] * t;
  }
  return out;
}
const [top, bottom] = await Promise.all(pieces.map(async (row) => joinRow(await load(row[0], QW, QH), await load(row[1], QW, QH))));
const band = QH - OY;
const cut = seam(W, band, (x, y) => diff(top, ((OY + y) * W + x) * 3, bottom, (y * W + x) * 3) + (y < EDGE || y >= band - EDGE ? 1e4 : 0));
const art = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const t = Math.min(1, Math.max(0, (y - OY - cut[x] + FEATHER) / (2 * FEATHER)));
  const a = y < QH ? (y * W + x) * 3 : -1, b = y >= OY ? ((y - OY) * W + x) * 3 : -1, o = (y * W + x) * 3;
  for (let c = 0; c < 3; c++) art[o + c] = a < 0 ? bottom[b + c] : b < 0 ? top[a + c] : top[a + c] * (1 - t) + bottom[b + c] * t;
}

// the landmarks: each one's native painting over its frame, fading out over RAMP px towards the frame's edge; inside a
// landmark's key (grown by GROW) only that landmark's painting
const RAMP = 140, GROW = 50;
const marks = await Promise.all(cfg.landmarks.map(async (n) => {
  const [x, y, w, h] = meta(n);
  const key = await sharp(join(base, `landmark-${n}`, "mask.png")).extractChannel(0).resize(w, h, { fit: "fill" }).blur(GROW / 1.5).threshold(20).raw().toBuffer();
  return { n, x, y, w, h, key, img: await load(n, w, h) };
}));
const inKey = (m: (typeof marks)[number], gx: number, gy: number) => {
  const lx = gx - m.x, ly = gy - m.y;
  return lx >= 0 && ly >= 0 && lx < m.w && ly < m.h && m.key[ly * m.w + lx] > 127;
};
const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
for (const m of marks) for (let ly = 0; ly < m.h; ly++) for (let lx = 0; lx < m.w; lx++) {
  const gx = m.x + lx, gy = m.y + ly, mx = gx - X0, my = gy - Y0;
  if (mx < 0 || my < 0 || mx >= W || my >= H) continue;
  let w = smooth(Math.min(lx, ly, m.w - 1 - lx, m.h - 1 - ly) / RAMP);
  if (inKey(m, gx, gy)) w = 1;
  else if (marks.some((o) => o !== m && inKey(o, gx, gy))) w = 0;
  if (w <= 0) continue;
  const o = (my * W + mx) * 3, s = (ly * m.w + lx) * 3;
  for (let c = 0; c < 3; c++) art[o + c] = art[o + c] * (1 - w) + m.img[s + c] * w;
}

const out = join(base, `landmark-${name}-mosaic`);
mkdirSync(out, { recursive: true });
await sharp(art, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).png().toFile(join(out, "art.png"));
const INSET = 160; // cutout.ts feathers the mask (feather 60 ≈ 150 px): the fade lies inside the frame
await sharp({ create: { width: W, height: H, channels: 3, background: "#000" } })
  .composite([{ input: { create: { width: W - 2 * INSET, height: H - 2 * INSET, channels: 3, background: "#fff" } }, left: INSET, top: INSET }])
  .png().toFile(join(out, "mask.png"));
console.log(`  ${name}: ${pieces.flat().length} pieces, seams cut, ${marks.length} landmarks pasted → ${out}`);
