/**
 * Farm fields by crop in mid-July (preset crops; fields and crops from FIONA, ground.ts): each field drawn in its own
 * row frame (rows along its long side, vines down the fall line), rows at multiples of their spacing in map
 * coordinates so they continue across tiles. f.v the crop (src/fiona.ts CROPS), f.p the row direction (rad), f.n a
 * number 0–99 fixed per field that picks its state (standing, half harvested, stubble with swaths or baled).
 */
import type { Feature } from "./ground.ts";
import { CROPS } from "../src/crops.ts";

type P2 = [number, number];
const C = (c: (typeof CROPS)[number]) => CROPS.indexOf(c);

/** cereal fields: share standing, being harvested (a stubble part with the combine's swaths), harvested */
export const cerealState = (n: number) => (n < 55 ? "standing" : n < 75 ? "harvesting" : "harvested");
/** meadows and leys: mown (swaths in rows, then bales) or still standing */
export const meadowMown = (n: number) => n < 30;
/** a meadow or ley in mid-July: mown (hay in windrows, then baled), cut for silage and grown back, grazed (meadows
 *  only), or hay still standing */
export const meadowState = (v: number, n: number) => (meadowMown(n) ? "mown" : n < 55 ? "regrowth" : v === C("meadow") && n < 78 ? "pasture" : "hay");

// ground textures painted by an image model over the map's farmland (style/textures/field-*.png, top-down, seamless):
// square tiles TEX_M metres across, and strips (windrow, straw: one swath across a band STRIP_M wide) that repeat along s;
// vines: the mown alley between the rows (a tile) and one canopy row (a strip VINE_M long, VINE_BAND wide, painted 4× finer)
const TEX = ["hay", "mown", "regrowth", "pasture", "wheat", "stubble", "windrow", "straw", "vinealley", "vinerow"] as const;
type Tex = (typeof TEX)[number];
const TEX_M = 64, STRIP_M = 3, VINE_M = 16, VINE_BAND = 1.6;
const texImg: Partial<Record<Tex, ImageBitmap>> = {};
/** loads the field textures (preset crops); without them drawCrop draws flat colours */
export async function loadCropTextures() {
  await Promise.all(TEX.map(async (k) => { texImg[k] = await createImageBitmap(await (await fetch(`/textures/field-${k}.png`)).blob()); }));
}
/** the vine textures are loaded (preset crops): OSM vineyards are drawn as vine fields too (page/ground.ts) */
export const vineTextured = () => !!texImg.vinerow;
const patterns = new WeakMap<CanvasRenderingContext2D, Partial<Record<Tex, CanvasPattern>>>();
/** the calm grass texture (preset softGrass): field-pasture.png with a third of its contrast, tinted halfway from the
 *  old flat greens towards the fields */
let softImg: ImageBitmap | null = null;
export async function loadSoftGrass() { softImg = await createImageBitmap(await (await fetch(`/textures/grass-soft.png`)).blob()); }
const softPatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern>();
/** the soft grass pattern in map metres (no seams between tiles), or null when the preset is off */
export function softGrass(ctx: CanvasRenderingContext2D) {
  if (!softImg) return null;
  let p = softPatterns.get(ctx);
  if (!p) { p = ctx.createPattern(softImg, "repeat")!; p.setTransform(new DOMMatrix().scale(TEX_M / softImg.width)); softPatterns.set(ctx, p); }
  return p;
}
function pattern(ctx: CanvasRenderingContext2D, k: Tex) {
  const m = patterns.get(ctx) ?? patterns.set(ctx, {}).get(ctx)!;
  return (m[k] ??= ctx.createPattern(texImg[k]!, k === "windrow" || k === "straw" || k === "vinerow" ? "repeat-x" : "repeat")!);
}
/** a field's row frame: s along the rows, t across (rad a = f.p) */
export const toST = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return ([x, y]: P2): P2 => [x * c + y * s, -x * s + y * c]; };
/** the t of a half-harvested cereal field's cut edge: stubble below it (harvested from the low-t side), standing crop above */
export const cutAt = (n: number, t0: number, t1: number) => t0 + (t1 - t0) * (0.25 + 0.5 * hash(n, 7));
/** swath lines a field shows ([gap, offset] in t: lines at t = offset + k·gap), or null: straw behind the combine,
 *  hay raked on a mown meadow (src/fields.ts puts the balers and bales on them) */
export function swaths(v: number, n: number): [number, number] | null {
  if (v === C("cereal")) return cerealState(n) === "harvesting" || (cerealState(n) === "harvested" && n < 90) ? [6, 3] : null;
  if (v === C("stubble")) return n < 50 ? [6, 3] : null;
  if (v === C("ley") || v === C("meadow")) { const g = v === C("ley") ? 3 : 3.5; return meadowMown(n) ? [g * 3, g * 0.5] : null; }
  return null;
}

const BASE: Record<number, string> = {
  [C("cereal")]: "#d8bf6e", [C("stubble")]: "#e4d7a6", [C("maize")]: "#5f8f37", [C("beet")]: "#4d8838", [C("potato")]: "#7d9b45",
  [C("vegetables")]: "#a48b68", [C("ley")]: "#97ba57", [C("meadow")]: "#a9c565", [C("vines")]: "#a9b06c", [C("orchard")]: "#a8c66a",
  [C("asparagus")]: "#98b85c", [C("berries")]: "#d6c78e", [C("fallow")]: "#b3bf72", [C("turf")]: "#8cc75c", [C("tall")]: "#517f34",
  [C("legumes")]: "#82aa48", [C("bare")]: "#b49b74",
};
/** vegetable beds, each band one crop: cabbage, lettuce, red lettuce, leek and onion, carrots, bare soil */
const BEDS = ["#7fa38f", "#a3c75a", "#8f5c55", "#8eac86", "#6f9e3a", "#a68e6b"];
const BLOOM = ["#e0525e", "#f2c94c", "#f4f1ea", "#c86bb0", "#6f7fd0"];

export const hash = (a: number, b: number) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };

export function drawCrop(ctx: CanvasRenderingContext2D, f: Feature, view: number[], grass: CanvasPattern | null, shadowDir: P2 = [0.6, -0.8]) {
  const r = f.r![0], v = f.v!, a = f.p ?? 0, n = f.n ?? 0;
  // the field and the view in the row frame: s along the rows, t across
  const toST_ = toST(a);
  const fr = r.map(toST_), vw = [[view[0], view[1]], [view[2], view[1]], [view[2], view[3]], [view[0], view[3]]].map((p) => toST_(p as P2));
  const S0 = Math.max(Math.min(...fr.map((p) => p[0])), Math.min(...vw.map((p) => p[0]))), S1 = Math.min(Math.max(...fr.map((p) => p[0])), Math.max(...vw.map((p) => p[0])));
  const T0f = Math.min(...fr.map((p) => p[1])), T1f = Math.max(...fr.map((p) => p[1]));
  const T0 = Math.max(T0f, Math.min(...vw.map((p) => p[1]))), T1 = Math.min(T1f, Math.max(...vw.map((p) => p[1])));
  if (S1 <= S0 || T1 <= T0) return;
  const edges = noisyEdges(r), outline = () => { ctx.beginPath(); edges.forEach((e, j) => e.p.forEach(([x, y], i) => (i || j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))); ctx.closePath(); };
  ctx.save();
  outline(); ctx.clip();
  ctx.fillStyle = BASE[v] ?? "#b6c27a"; ctx.fill();
  ctx.rotate(a); // from here on x = s (along the rows), y = t (across)
  ctx.setLineDash([]);
  const rows = (gap: number, w: number, color: string, off = 0, t0 = T0, t1 = T1) => {
    ctx.beginPath();
    for (let t = Math.ceil((t0 - off) / gap) * gap + off; t <= t1; t += gap) { ctx.moveTo(S0, t); ctx.lineTo(S1, t); }
    ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
  };
  const band = (t0: number, t1: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(S0, Math.max(t0, T0), S1 - S0, Math.min(t1, T1) - Math.max(t0, T0)); };
  const speckle = (step: number, p: number, colors: string[], size: number, t0 = T0, t1 = T1) => {
    for (let t = Math.floor(t0 / step) * step; t < t1; t += step) for (let s = Math.floor(S0 / step) * step; s < S1; s += step) {
      const h = hash(s, t); if (h > p) continue;
      ctx.fillStyle = colors[Math.floor((h / p) * colors.length) % colors.length];
      ctx.fillRect(s + hash(t, s) * step, t + hash(s + 1, t) * step, size, size);
    }
  };
  const stubble = (t0: number, t1: number, swaths: boolean) => {
    if (textured) { tex("stubble", t0, t1); if (swaths) strips("straw", 6, 3, t0 + 1, t1 - 1); return; }
    band(t0, t1, "#e5d8a7");
    rows(0.6, 0.12, "rgba(170,140,80,0.25)", 0, t0, t1); // drill rows in the stubble
    if (swaths) rows(6, 1.3, "rgba(196,164,92,0.85)", 3, t0 + 1, t1 - 1); // straw laid in swaths by the combine (swaths())
  };
  const textured = !!texImg.hay;
  /** a texture over the band t0..t1 (the whole field by default), in the row frame: its stripes run along the rows */
  const tex = (k: Tex, t0 = T0, t1 = T1) => {
    const p = pattern(ctx, k), img = texImg[k]!; p.setTransform(new DOMMatrix().scale(TEX_M / img.width));
    ctx.fillStyle = p; ctx.fillRect(S0, Math.max(t0, T0), S1 - S0, Math.min(t1, T1) - Math.max(t0, T0));
  };
  /** windrows or straw swaths (strip k) along the lines t = off + i·gap within t0..t1 (as swaths()); a strip `len` m long
   *  across a band `w` m wide, mirrored across the row when `flip` (its lit side towards the sun) */
  const strips = (k: Tex, gap: number, off: number, t0 = T0, t1 = T1, len = TEX_M, w = STRIP_M, flip = false) => {
    const p = pattern(ctx, k), img = texImg[k]!, sc = len / img.width;
    ctx.fillStyle = p;
    for (let t = Math.ceil((t0 - off) / gap) * gap + off; t <= t1 + w / 2; t += gap) {
      p.setTransform(flip ? new DOMMatrix().translate(0, t + w / 2).scale(sc, -w / img.height) : new DOMMatrix().translate(0, t - w / 2).scale(sc, w / img.height));
      ctx.fillRect(S0, t - w / 2, S1 - S0, w);
    }
  };
  const tramlines = (t0: number, t1: number) => { rows(20, 0.35, "rgba(120,98,48,0.38)", 0, t0, t1); rows(20, 0.35, "rgba(120,98,48,0.38)", 1.8, t0, t1); };
  const mown = (gap: number) => { // a mown meadow: cut stripes the mower's width, hay raked into swaths
    for (let t = Math.floor(T0 / gap) * gap; t < T1; t += gap * 2) band(t, t + gap, "rgba(235,235,170,0.18)");
    rows(gap * 3, 0.9, "rgba(176,170,88,0.8)", gap * 0.5); // swaths()
  };
  if (v === C("cereal")) {
    const st = cerealState(n), cut = cutAt(n, T0f, T1f);
    if (textured) tex("wheat");
    else { ctx.fillStyle = "rgba(255,240,190,0.18)"; for (let t = Math.floor(T0 / 3) * 3; t < T1; t += 6) ctx.fillRect(S0, t, S1 - S0, 3); } // wind in the ears
    tramlines(T0, T1);
    if (st === "harvesting") stubble(T0f, cut, true);
    if (st === "harvested") stubble(T0f, T1f, n < 90);
  } else if (v === C("stubble")) stubble(T0f, T1f, n < 50);
  else if (v === C("maize")) { rows(0.75, 0.3, "rgba(30,62,22,0.55)"); rows(0.75, 0.15, "rgba(150,190,90,0.35)", 0.3); }
  else if (v === C("beet")) { rows(0.5, 0.22, "rgba(30,60,25,0.5)"); speckle(0.5, 0.5, ["#6aa04a", "#3d7030"], 0.3); }
  else if (v === C("potato")) { rows(0.75, 0.28, "rgba(122,98,62,0.55)", 0.37); rows(0.75, 0.2, "rgba(150,190,90,0.35)"); }
  else if (v === C("vegetables")) {
    // bands of 6–14 m, each one crop in rows half a metre apart
    for (let t = Math.floor(T0 / 4) * 4; t < T1;) {
      const w = 6 + Math.floor(hash(t, n) * 3) * 4, c = BEDS[Math.floor(hash(n, t) * BEDS.length)];
      band(t, t + w, c);
      if (c !== BEDS[5]) rows(0.5, 0.2, "rgba(60,50,35,0.35)", 0.25, t, t + w);
      band(t + w - 0.6, t + w, "#a3896a"); // the path between bands
      t += w;
    }
  } else if ((v === C("ley") || v === C("meadow")) && textured) {
    const st = meadowState(v, n), g = v === C("ley") ? 3 : 3.5;
    tex(st);
    if (st === "mown") strips("windrow", g * 3, g * 0.5); // swaths()
  } else if (v === C("ley") || v === C("meadow")) {
    if (grass) { ctx.save(); ctx.rotate(-a); ctx.fillStyle = grass; ctx.fill(); ctx.restore(); }
    if (meadowMown(n)) mown(v === C("ley") ? 3 : 3.5);
    else speckle(1.2, v === C("meadow") ? 0.25 : 0.1, BLOOM, 0.35);
  } else if (v === C("vines") && textured) {
    // the mown alleys, a strip of bare soil under each row, each row's shadow on the ground beside it (the canopy stands
    // VINE_H m high: the shadow's part across the rows), then the canopy rows lit on their sunward side (fields.ts: rows at even t)
    const sl = Math.hypot(...shadowDir) || 1, ts = (-shadowDir[0] * Math.sin(a) + shadowDir[1] * Math.cos(a)) / sl;
    tex("vinealley");
    rows(2, 0.9, "rgba(150,122,84,0.45)");
    const off = ts * cropHeight(v, n) * SHADOW_PER_M;
    if (Math.abs(off) > 0.05) rows(2, 1.1 + Math.abs(off), "rgba(40,52,22,0.34)", off / 2, T0 - 2, T1 + 2); // canopy 1.1 m + its shadow
    strips("vinerow", 2, 0, T0 - 1, T1 + 1, VINE_M, VINE_BAND, ts < 0);
  } else if (v === C("vines")) {
    // canopy rows, lit on their upper side: soft profiles (no line under ~0.6 m), thin ones alias into moiré on slopes
    rows(2, 1.1, "rgba(76,114,42,0.85)"); rows(2, 0.6, "#4c722a"); rows(2, 0.6, "rgba(140,170,70,0.4)", -0.45);
  } else if (v === C("orchard")) { if (grass) { ctx.save(); ctx.rotate(-a); ctx.fillStyle = grass; ctx.fill(); ctx.restore(); } }
  else if (v === C("asparagus")) { rows(1.8, 1.1, "rgba(98,140,58,0.85)"); }
  else if (v === C("berries")) { rows(1.2, 0.5, "#5b8b38"); }
  else if (v === C("fallow")) { speckle(0.9, 0.3, BLOOM, 0.4); }
  else if (v === C("turf")) { for (let t = Math.floor(T0 / 2.4) * 2.4; t < T1; t += 4.8) band(t, t + 2.4, "rgba(255,255,220,0.12)"); }
  else if (v === C("tall")) { rows(0.75, 0.3, "rgba(25,50,20,0.55)"); }
  else if (v === C("legumes")) { rows(0.5, 0.2, "rgba(45,75,30,0.45)"); }
  else if (v === C("bare")) { rows(0.6, 0.18, "rgba(110,88,60,0.35)"); }
  ctx.restore();
  // grass rim: an unsown verge of about RIM m along the inside of every edge the field doesn't share with a field of
  // the same look (f.e, ground.ts), its inner side (where the crop starts) ragged. A growing crop stands above it: a
  // short shadow from the crop onto the rim on the down-sun side, a light line along its sunward edge.
  const noRim = new Set(f.e ?? []), rim = RIM + (n % 5) * 0.15, H = cropHeight(v, n), sl = Math.hypot(...shadowDir) || 1;
  const S: P2 = [shadowDir[0] / sl, shadowDir[1] / sl];
  const inner = edges.map((e, j) => noRim.has(j) ? null : e.p.map(([x, y]) => [x + e.n[0] * (rim + 0.35 * noise(x + 50, y - 50)), y + e.n[1] * (rim + 0.35 * noise(x + 50, y - 50))] as P2));
  if (inner.some(Boolean)) {
    ctx.save(); outline(); ctx.clip();
    const strip = (j: number, out: P2[], inn: P2[]) => {
      ctx.moveTo(out[0][0] - edges[j].n[0], out[0][1] - edges[j].n[1]);
      for (const [x, y] of out.slice(1)) ctx.lineTo(x - edges[j].n[0], y - edges[j].n[1]);
      for (let k = inn.length - 1; k >= 0; k--) ctx.lineTo(inn[k][0], inn[k][1]);
      ctx.closePath();
    };
    ctx.beginPath();
    edges.forEach((e, j) => { if (inner[j]) strip(j, [...e.p, e.q], [...inner[j]!, inner[(j + 1) % edges.length]?.[0] ?? e.q]); });
    ctx.fillStyle = "#9fbb62"; ctx.fill();
    if (texImg.pasture) { const pt = pattern(ctx, "pasture"); pt.setTransform(new DOMMatrix().scale(TEX_M / texImg.pasture.width)); ctx.fillStyle = pt; ctx.fill(); ctx.fillStyle = "rgba(245,240,190,0.16)"; ctx.fill(); }
    else if (grass) { ctx.fillStyle = grass; ctx.fill(); }
    // the crop's shadow on the rim (edges facing down-sun), then a faint shade line along the crop's edge
    const L = H * SHADOW_PER_M;
    if (L > 0.05) {
      ctx.beginPath();
      edges.forEach((e, j) => {
        const inn = inner[j], d = -(e.n[0] * S[0] + e.n[1] * S[1]); // > 0: the rim lies down-sun of the crop
        if (!inn || d <= 0.05) return;
        const w = Math.min(rim, L * d);
        ctx.moveTo(inn[0][0], inn[0][1]);
        for (const [x, y] of inn.slice(1)) ctx.lineTo(x, y);
        for (let k = inn.length - 1; k >= 0; k--) ctx.lineTo(inn[k][0] - e.n[0] * w, inn[k][1] - e.n[1] * w);
        ctx.closePath();
      });
      ctx.fillStyle = "rgba(48,58,22,0.30)"; ctx.fill();
    }
    ctx.lineJoin = "round";
    const line = (want: (d: number) => boolean) => { ctx.beginPath(); edges.forEach((e, j) => { const inn = inner[j]; if (!inn || !want(-(e.n[0] * S[0] + e.n[1] * S[1]))) return; inn.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); }); };
    line(() => true); ctx.lineWidth = 0.25; ctx.strokeStyle = "rgba(60,62,30,0.35)"; ctx.stroke();
    if (H >= 0.4) { // the sunward edge of a standing crop catches the light
      ctx.save(); outline(); ctx.clip();
      line((d) => d < -0.2); ctx.lineWidth = 0.7; ctx.strokeStyle = "rgba(255,248,205,0.22)"; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}
/** width (m) of the grass verge round every field (drawCrop) */
const RIM = 1.3;
/** shadow length on the ground per metre of crop height (the art keeps shadows short) */
const SHADOW_PER_M = 0.55;
/** height (m) of what stands on a field in mid-July: its shadow on the rim */
export function cropHeight(v: number, n: number) {
  if (v === C("cereal")) return cerealState(n) === "harvested" ? 0.1 : 1.0;
  if (v === C("meadow") || v === C("ley")) return ({ mown: 0, regrowth: 0.25, pasture: 0.1, hay: 0.6 } as const)[meadowState(v, n)];
  return ({ [C("maize")]: 2.5, [C("tall")]: 2.0, [C("beet")]: 0.5, [C("potato")]: 0.6, [C("legumes")]: 0.6, [C("fallow")]: 0.6, [C("berries")]: 0.5,
    [C("asparagus")]: 1.2, [C("vegetables")]: 0.3, [C("stubble")]: 0.1, [C("vines")]: texImg.vinerow ? 1.8 : 0 } as Record<number, number>)[v] ?? 0;
}
/** what a field looks like (crop and state): neighbouring fields of the same look share no rim (ground.ts) */
export function cropLook(v: number, n: number) {
  if (v === C("cereal")) return `${v}:${cerealState(n)}`;
  if (v === C("meadow") || v === C("ley")) return `${v}:${meadowState(v, n)}`;
  return `${v}`;
}
/** smooth value noise in -1…1 over map coordinates (m): two octaves, 1.6 m and 0.6 m */
function noise(x: number, y: number) {
  const oct = (x: number, y: number, k: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, e = (t: number) => t * t * (3 - 2 * t);
    const h = (a: number, b: number) => hash(a + k * 17.3, b - k * 9.1) * 2 - 1;
    return (h(i, j) * (1 - e(u)) + h(i + 1, j) * e(u)) * (1 - e(w)) + (h(i, j + 1) * (1 - e(u)) + h(i + 1, j + 1) * e(u)) * e(w);
  };
  return 0.7 * oct(x / 1.6, y / 1.6, 1) + 0.3 * oct(x / 0.6, y / 0.6, 2);
}
/** a field's outline, ragged: every edge subdivided about every 1.5 m and its points moved across it by up to EDGE_NOISE
 *  m. The points and offsets depend only on the edge's two corners (taken in a fixed order), so two fields that share an
 *  edge get the same ragged line. Per edge: p its points from the start corner on (end corner excluded), q the end
 *  corner, n the unit normal pointing into the field. */
const EDGE_NOISE = 0.2;
export function noisyEdges(r: P2[]) {
  let A2 = 0;
  r.forEach(([x, y], i) => { const [u, w] = r[(i + 1) % r.length]; A2 += x * w - u * y; });
  const sgn = A2 >= 0 ? 1 : -1; // counter-clockwise: the field lies left of each edge
  return r.map((a, i) => {
    const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const n: P2 = [(-dy / L) * sgn, (dx / L) * sgn];
    const fwd = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]), [c0, c1] = fwd ? [a, b] : [b, a];
    const m = Math.max(1, Math.round(L / 1.5)), cx = c1[0] - c0[0], cy = c1[1] - c0[1], nx = -cy / L, ny = cx / L;
    const pts: P2[] = [];
    for (let k = 1; k < m; k++) {
      const x = c0[0] + (cx * k) / m, y = c0[1] + (cy * k) / m, o = EDGE_NOISE * noise(x, y) * Math.min(1, k, m - k);
      pts.push([x + nx * o, y + ny * o]);
    }
    if (!fwd) pts.reverse();
    return { p: [a, ...pts] as P2[], q: b, n };
  });
}
