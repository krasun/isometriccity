/**
 * Life on the farm fields in mid-July (preset crops): what stands on each FIONA field (ground.ts `crop` features), on
 * the swaths and cut edges the ground paint draws (page/crops.ts: one definition for both). A combine on the cut edge of
 * half-harvested cereal, a tractor with a grain trailer beside some; balers on swaths, round bales left along the swaths
 * of baled fields, a square-bale stack at the edge of some cleared ones; wrapped silage at the edge of some meadows; the
 * narrow vineyard tractor between the vine rows and a stone hut at the corner of some vineyards.
 *
 * Every field decides from its own `n` (fixed per field), so every tile draws the same. Items are yard sprites
 * (YARD_KINDS from FIELD_KIND0; the renderer draws them from style/textures/field-sprites.png).
 */
import { CROPS } from "./crops.ts";
import { cerealState, cutAt, hash, meadowMown, swaths, toST } from "../page/crops.ts";
import { YARD_KINDS, YARD_SIZES, type YardItem } from "./yards.ts";

type P2 = [number, number];
type CropFeature = { k: string; r?: P2[][]; v?: number; p?: number; n?: number; o?: 1 };
const C = (c: (typeof CROPS)[number]) => CROPS.indexOf(c);
const K = Object.fromEntries(YARD_KINDS.map((k, i) => [k, i])) as Record<(typeof YARD_KINDS)[number], number>;

/** straw on a baled field: one round bale per this many metres of swath (about 20 bales a hectare at 6 m swaths) */
const BALE_EVERY = 70;

function inRing([x, y]: P2, r: P2[]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
const area = (r: P2[]) => Math.abs(r.reduce((a, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return a + x * v - u * y; }, 0)) / 2;

/** `crowns` [x, y, r]: no item under a tree */
export function planFields(features: CropFeature[], crowns: number[][]): YardItem[] {
  const out: YardItem[] = [];
  // crowns on a 20 m grid
  const cg = new Map<string, number[][]>(), ck = (x: number, y: number) => `${Math.floor(x / 20)},${Math.floor(y / 20)}`;
  for (const c of crowns) (cg.get(ck(c[0], c[1])) ?? cg.set(ck(c[0], c[1]), []).get(ck(c[0], c[1]))!).push(c);
  const underTree = (x: number, y: number, rad: number) => {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const c of cg.get(ck(x + dx * 20, y + dy * 20)) ?? [])
      if (Math.hypot(c[0] - x, c[1] - y) < c[2] + rad) return true;
    return false;
  };
  for (const f of features) {
    if (f.k !== "crop" || !f.r?.[0] || f.v === undefined || f.o) continue; // not on the fallback strips (ground.ts farmStrips: they may run under a FIONA field); ALKIS fields are fine
    const r = f.r[0], v = f.v, n = f.n ?? 0, a = f.p ?? 0, deg = (a * 180) / Math.PI;
    if (area(r) < 600) continue;
    const st = r.map(toST(a)), S0 = Math.min(...st.map((p) => p[0])), S1 = Math.max(...st.map((p) => p[0]));
    const T0 = Math.min(...st.map((p) => p[1])), T1 = Math.max(...st.map((p) => p[1]));
    const xy = (s: number, t: number): P2 => [s * Math.cos(a) - t * Math.sin(a), s * Math.sin(a) + t * Math.cos(a)];
    let seed = (n * 7919 + Math.round(S0 * 13 + T0 * 7)) >>> 0;
    const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
    const mine: YardItem[] = [];
    /** an item of `kind` at (s, t) heading `h` (deg): whole footprint 1 m inside the field, clear of trees and of the field's other items */
    const put = (s: number, t: number, h: number, kind: number) => {
      const [l, w] = YARD_SIZES[kind], [x, y] = xy(s, t), hr = (h * Math.PI) / 180, u = [Math.cos(hr), Math.sin(hr)];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const ps = (l / 2 + 1) * i, pt = (w / 2 + 1) * j;
        if (!inRing([x + u[0] * ps - u[1] * pt, y + u[1] * ps + u[0] * pt], r)) return false;
      }
      const rad = Math.hypot(l, w) / 2;
      if (underTree(x, y, rad * 0.7)) return false;
      if (mine.some((m) => Math.hypot(m[0] - x, m[1] - y) < rad + Math.hypot(YARD_SIZES[m[3]][0], YARD_SIZES[m[3]][1]) / 2)) return false;
      mine.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(((h % 360) + 360) % 360), kind]);
      return true;
    };
    /** tries `put` at random s along the field */
    const somewhere = (t: number, h: number, kind: number, tries = 12) => { for (let i = 0; i < tries; i++) if (put(S0 + (S1 - S0) * (0.1 + 0.8 * rnd()), t, h, kind)) return true; return false; };
    const along = () => deg + (rnd() < 0.5 ? 0 : 180);
    const sw = swaths(v, n), lines = sw ? Array.from({ length: Math.max(0, Math.floor((T1 - sw[1]) / sw[0]) - Math.ceil((T0 - sw[1]) / sw[0]) + 1) }, (_, i) => (Math.ceil((T0 - sw[1]) / sw[0]) + i) * sw[0] + sw[1]).filter((t) => t > T0 + 2 && t < T1 - 2) : [];
    /** where the combine laid its straw (the swaths of a field that is baled by now): t = 3 + 6k, as swaths() */
    const straw = Array.from({ length: Math.max(0, Math.floor((T1 - 3) / 6) - Math.ceil((T0 - 3) / 6) + 1) }, (_, i) => (Math.ceil((T0 - 3) / 6) + i) * 6 + 3).filter((t) => t > T0 + 2 && t < T1 - 2);
    /** round bales left along every swath line (a baled field): one per BALE_EVERY m, lying across the line */
    const bales = (ls: number[]) => { for (const t of ls) for (let s = S0 + BALE_EVERY * rnd(); s < S1; s += BALE_EVERY * (0.7 + 0.6 * rnd())) put(s, t + (rnd() - 0.5) * 0.8, deg + 90 + (rnd() - 0.5) * 30, K.bale); };
    const baler = () => { if (lines.length) somewhere(lines[Math.floor(rnd() * lines.length)], along(), K.tractorbaler); };
    /** an item near the field's edge on the low-t side (where the track usually runs) */
    const edge = (kind: number, h: number) => somewhere(T0 + YARD_SIZES[kind][1] / 2 + 2.5, h, kind, 20) || somewhere(T1 - YARD_SIZES[kind][1] / 2 - 2.5, h, kind, 20);

    if (v === C("cereal")) {
      const state = cerealState(n);
      if (state === "harvesting") { // the combine cuts the next strip: its header over the cut edge, the trailer waiting on the stubble
        const cut = cutAt(n, T0, T1), h = along();
        if (somewhere(cut + 2.8, h, K.combine) && rnd() < 0.6) somewhere(cut - 7, h, K.tractortrailer);
      } else if (state === "harvested") {
        if (n < 82) baler(); // swaths still lying: baling under way
        else if (n >= 90 && n < 96) bales(straw); // baled, swaths gone
        else if (n >= 96) { edge(K.squarebales, deg); if (rnd() < 0.5) edge(K.squarebales, deg); } // carted to a stack at the edge
      }
    } else if (v === C("stubble")) {
      if (n < 20) baler();
      else if (n >= 50 && n < 80) bales(straw);
    } else if (v === C("meadow") || v === C("ley")) {
      if (meadowMown(n)) { if (n < 12) bales(lines); else if (n < 20) baler(); }
      else if (n < 40) edge(K.silage, deg + (rnd() - 0.5) * 6);
    } else if (v === C("vines")) {
      if (n < 6) { const k = Math.floor((T0 + (T1 - T0) * (0.2 + 0.6 * rnd())) / 2); somewhere(k * 2 + 1, along(), K.vinetractor); } // between two rows (rows at even t)
      if (n >= 90 && n < 93) { // a stone hut at one of the vineyard's corners
        const c = r.reduce((q, p) => [q[0] + p[0] / r.length, q[1] + p[1] / r.length], [0, 0]);
        for (const p of r) {
          const d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < 8) continue;
          const [s, t] = toST(a)([p[0] + ((c[0] - p[0]) / d) * 4, p[1] + ((c[1] - p[1]) / d) * 4]);
          if (put(s, t, deg, K.hut)) break;
        }
      }
    }
    out.push(...mine);
  }
  return out;
}

/** the fields' item counts by kind, for the log */
export const fieldStats = (items: YardItem[]) => YARD_KINDS.slice(K.combine).map((k) => `${items.filter((it) => it[3] === K[k]).length} ${k}`).join(", ");
