/**
 * Agropoli's landmarks (region agropoli, landmarks.ts). The Aragonese castle is a bare stone fortress on the
 * promontory: ashlar walls without windows, round corner towers, a stone wall-walk instead of a tiled roof.
 * Hand-modelled: the Porta Monumentale, the Faro, the Scoglio di Trentova, the Scoglio di San Francesco and its
 * cross, the Madonna on the Lungomare, the piazzetta's fountain; places from OSM or the author's map notes.
 */
import { box, boulder, cone, frame, hexa, PieceSink, rgb, type Tri, WHITE, GLASS, METAL } from "../townprops.ts";
import type { P2, Piece } from "./shapes.ts";

/** Named buildings whose OSM tags give no look (merged over their tags, scene.ts); listing one also fetches it. */
export const LOOKS: Record<string, Record<string, string>> = {
  "Castello Aragonese di Agropoli": { "building:material": "stone" },
};

/** Looks set directly (scene.ts): masonry walls (renderer style 11) in the castle's grey-ochre stone. */
export const PAINT: Record<string, { wall?: number[]; roof?: number[]; style?: number }> = {
  "Castello Aragonese di Agropoli": { wall: [0.64, 0.57, 0.44], roof: [0.55, 0.49, 0.38], style: 11 },
};

const STONE = rgb("#b3a27f");
/** A model drawn as triangles round its centre on flat ground at `z`. */
const model = (draw: (tri: Tri, c: P2, z: number) => void) => (c: P2, _base: number, ground: number): Piece[] => {
  const sink = new PieceSink(() => ground);
  draw(sink.tri, c, ground);
  return sink.pieces();
};

/** a crenellated parapet of merlons round a square of half-size `half` at height h */
function merlons(tri: Tri, P: ReturnType<typeof frame>, half: number, h: number, color: number[]) {
  for (let t = -half + 0.3; t <= half - 0.3; t += 0.9)
    for (const [f, s] of [[t, -half], [t, half], [-half, t], [half, t]] as Array<[number, number]>)
      box(tri, P, f - 0.225, f + 0.225, s - 0.225, s + 0.225, h, h + 0.6, color);
}

/** The Porta Monumentale: rough golden stone wall, a grey-framed arch, a lower side arch, pinnacles and stone balls. */
const porta = (heading: number, L = 13, D = 3.5) => model((tri, [x, y], z) => {
  const P = frame(x, y, z, heading), H = L * 0.72, gap = L * 0.3, arch = L * 0.46;
  const stone = rgb("#b39a6c"), patch = rgb("#c9b48a"), grey = rgb("#5b5853"), dark = rgb("#3f3b35");
  const c2 = L / 2 - L * 0.17, w2 = L * 0.2, a2 = L * 0.34; // side arch: centre, width, height
  box(tri, P, -L / 2, -gap / 2, -D / 2, D / 2, -2, H, stone);
  box(tri, P, gap / 2, c2 - w2 / 2, -D / 2, D / 2, -2, H, stone);
  box(tri, P, c2 + w2 / 2, L / 2, -D / 2, D / 2, -2, H, stone);
  box(tri, P, -gap / 2, gap / 2, -D / 2, D / 2, arch, H, stone);
  box(tri, P, c2 - w2 / 2, c2 + w2 / 2, -D / 2, D / 2, a2, H, stone);
  for (const [c, w, top] of [[0, gap, arch], [c2, w2, a2]]) { // passages in shade, the main one framed in grey stone
    box(tri, P, c - w / 2, c + w / 2, -D / 2 + 0.3, D / 2 - 0.3, top - 0.6, top, dark);
    if (c !== 0) continue;
    for (const e of [-1, 1]) box(tri, P, e * w / 2 - 0.25, e * w / 2 + 0.25, -D / 2 - 0.08, D / 2 + 0.08, 0, top, grey);
    box(tri, P, -w / 2 - 0.25, w / 2 + 0.25, -D / 2 - 0.08, D / 2 + 0.08, top, top + 0.6, grey);
  }
  for (const side of [-1, 1]) { // weathered plaster patches and the coat of arms above the arch
    box(tri, P, -L * 0.3, -L * 0.08, side * (D / 2 + 0.02), side * (D / 2 + 0.03), arch + 1.4, H - 0.6, patch);
    box(tri, P, -0.55, 0.55, side * (D / 2 + 0.02), side * (D / 2 + 0.18), arch + 1, arch + 2.3, rgb("#e2dccd"));
  }
  for (let t = -L / 2 + 0.9, k = 0; t < L / 2 - 0.5; t += L / 7, k++) { // pinnacles and stone balls in turn
    const Q = (f: number, s: number, h: number) => P(f + t, s, h);
    box(tri, Q, -0.35, 0.35, -0.35, 0.35, H, H + 0.6, stone);
    if (k % 2) { cone(tri, Q, 0.3, 0.42, H + 0.6, H + 0.9, [stone]); cone(tri, Q, 0.42, 0, H + 0.9, H + 1.3, [stone]); }
    else cone(tri, Q, 0.32, 0.05, H + 0.6, H + 1.6, [stone]);
  }
});

/** The Faro: a stone block with a white crenellated top, a stone tower, a white band, the lantern. */
const faro = model((tri, [x, y], z) => {
  const P = frame(x, y, z, 0.2);
  box(tri, P, -3.5, 3.5, -3.5, 3.5, 0, 5, STONE);
  box(tri, P, -3.8, 3.8, -3.8, 3.8, 5, 5.9, WHITE);
  merlons(tri, P, 3.6, 5.9, WHITE);
  box(tri, P, -1.6, 1.6, -1.6, 1.6, 5.9, 11.6, STONE);
  box(tri, P, -1.95, 1.95, -1.95, 1.95, 11.6, 12.5, WHITE);
  merlons(tri, P, 1.8, 12.5, WHITE);
  cone(tri, P, 0.85, 0.85, 12.5, 13.4, [WHITE]);
  cone(tri, P, 0.8, 0.8, 13.4, 14.2, [GLASS]);
  cone(tri, P, 1.0, 0, 14.2, 14.9, [METAL], false);
});

/** The Scoglio di Trentova: stacked sandstone slabs, each smaller and shifted, sloping to one side. */
const trentova = model((tri, [x, y], z) => {
  const strata = ["#a39882", "#c7bda9", "#958a74", "#bdb39e", "#8f846f"].map(rgb), R = frame(x, y, Math.max(0, z) - 1, 0.6);
  for (let k = 0; k < 5; k++) {
    const h0 = k * 3.2, h1 = h0 + 3.3, L = 18 - k * 2.8, W = 10 - k * 1.5, off = -k * 2;
    hexa(tri, [R(off - L, -W, h0), R(off + L, -W * 0.9, h0), R(off + L * 0.95, W, h0), R(off - L * 0.9, W * 0.95, h0),
      R(off - L * 0.92, -W * 0.85, h1), R(off + L * 0.85, -W * 0.8, h1), R(off + L * 0.8, W * 0.85, h1), R(off - L * 0.85, W * 0.85, h1)], strata[k]);
  }
});

/** The Scoglio di San Francesco: a sea rock with an iron cross on top. */
const crossRock = model((tri, [x, y], z) => {
  const g = Math.max(0, z);
  boulder(tri, frame(x, y, g - 1.2, 0.3), 5, 3.4, rgb("#9c9384"), 16);
  const C = frame(x, y, g + 1.9, 0.3), iron = rgb("#3b3a38");
  box(tri, C, -0.12, 0.12, -0.12, 0.12, 0, 3.2, iron);
  box(tri, C, -0.12, 0.12, -0.9, 0.9, 2.2, 2.45, iron);
});

/** A statue of the Madonna: stone pedestal, white robe, pale blue mantle, head. */
const madonna = model((tri, [x, y], z) => {
  const P = frame(x, y, z, 0);
  box(tri, P, -0.7, 0.7, -0.7, 0.7, -0.5, 1.4, rgb("#b9b09c"));
  cone(tri, P, 0.5, 0.32, 1.4, 3.0, [WHITE]);
  cone(tri, P, 0.42, 0.2, 2.0, 3.0, [rgb("#9fc3e6")]);
  cone(tri, P, 0.16, 0.2, 3.0, 3.2, [WHITE]); cone(tri, P, 0.2, 0, 3.2, 3.45, [WHITE]);
});

/** The piazzetta's fountain: a round stone basin, water, a mound of rocks with a jet. */
const fountain = model((tri, [x, y], g) => {
  const P = frame(x, y, g, 0.4);
  cone(tri, P, 4.8, 4.8, 0, 0.75, [rgb("#e3dccd")], false); // open rim: the water shows inside
  cone(tri, P, 4.8, 4.4, 0.75, 0.75, [rgb("#efe9dc")], false);
  cone(tri, P, 4.4, 4.4, 0, 0.55, [rgb("#4e9fc4")]);
  const rocks = ["#8f8676", "#a69d8b", "#7d7466", "#b3aa96"].map(rgb);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, r = k < 6 ? 1.7 : 0.5, s = k < 6 ? 2.1 : 1.5, z = k < 6 ? 0.2 : 1.4 + (k - 6) * 0.9;
    boulder(tri, frame(x + Math.cos(a) * r, y + Math.sin(a) * r, g + z, a), s, s * 1.1, rocks[k % rocks.length], k);
  }
  cone(tri, P, 0.3, 0.05, 3.5, 5.5, [rgb("#eaf4f8")], false);
  cone(tri, P, 2.4, 0.6, 0.55, 1.3, [rgb("#cfe6ef")], false); // spray falling back
});

/** Models at a point (landmarks.ts PLACED); `replace`: footprints there go (the Faro stands on its own). */
export const PLACED = [
  // the gate is OSM's building passage (way 1315144514), its wall running east–west
  { name: "Porta Monumentale", at: [40.352633, 14.986208] as [number, number], clear: 9, model: porta(0) },
  { name: "Faro di Agropoli", at: [40.35494, 14.98697] as [number, number], clear: 6, replace: 6, model: faro },
  { name: "Scoglio di Trentova", at: [40.34588, 14.97163] as [number, number], clear: 20, model: trentova },
  // not in OSM: just off the Spiaggia di San Francesco, seaward of the coastline
  { name: "Scoglio di San Francesco", at: [40.349767, 14.977364] as [number, number], clear: 4, model: crossRock },
  { name: "Madonna del Lungomare", at: [40.35441, 14.98268] as [number, number], clear: 3, model: madonna },
  { name: "Fontana della piazzetta", at: [40.34986, 14.99127] as [number, number], clear: 10, model: fountain },
];

/** OSM park ways that are a paved square with a bed of green inside each (ground.ts). */
export const PAVED_PARKS = new Set([1050808850, 1050808851, 1050808852, 1050808853, 1050808854]);
/** OSM ways tagged building that outline a whole plot (Casa Buon Samaritano's; way 1197854902 is the building). */
export const NOT_BUILDINGS = new Set(["osm-way-1197854901"]);

/** Hand-placed spots of the town props (scene.ts, preset townProps); [lat, lon]. */
export const SPOTS = {
  /** the national flag at public buildings, next to the European one (bands from the hoist) */
  flag: ["#2e8b4a", "#f4f4f0", "#cf2e2e"],
  /** a playground OSM has no outline for */
  playgrounds: [[40.34875, 14.99751]] as Array<[number, number]>,
  /** the harbour side of the breakwater, mapped only as coastline (OSM way 10430792): boats moor along it */
  moorings: [[[40.3523069, 14.9835153], [40.3514565, 14.9842341]]] as Array<[[number, number], [number, number]]>,
  /** the Area Mercatale (OSM way 686807459, Thursday market) with its car bays (lat, lon, radius m) left free */
  market: { way: 686807459, free: [40.338514, 15.006588, 55] as [number, number, number] },
  /** ground the map shows bare that is a park: its kind (scrub, park) and outline [lat, lon], traced from the old render */
  parks: [
    { kind: "scrub", ring: [[40.34951, 14.99726], [40.34938, 14.99748], [40.34918, 14.99745], [40.34880, 14.99730], [40.34853, 14.99723], [40.34833, 14.99697], [40.34860, 14.99661], [40.34907, 14.99669]] },
    { kind: "park", ring: [[40.34899, 14.99735], [40.34897, 14.99733], [40.34898, 14.99730], [40.34899, 14.99728], [40.34902, 14.99727], [40.34904, 14.99728], [40.34904, 14.99732], [40.34904, 14.99734], [40.34902, 14.99736], [40.34900, 14.99736]] },
    { kind: "park", ring: [[40.34872, 14.99731], [40.34871, 14.99728], [40.34871, 14.99725], [40.34873, 14.99723], [40.34875, 14.99722], [40.34878, 14.99723], [40.34878, 14.99727], [40.34878, 14.99730], [40.34876, 14.99732], [40.34874, 14.99732]] },
    { kind: "park", ring: [[40.34853, 14.99726], [40.34852, 14.99723], [40.34852, 14.99720], [40.34854, 14.99717], [40.34857, 14.99716], [40.34860, 14.99717], [40.34860, 14.99721], [40.34860, 14.99724], [40.34858, 14.99727], [40.34856, 14.99727]] },
    { kind: "park", ring: [[40.34832, 14.99712], [40.34831, 14.99709], [40.34832, 14.99706], [40.34833, 14.99704], [40.34836, 14.99703], [40.34838, 14.99704], [40.34839, 14.99708], [40.34839, 14.99711], [40.34837, 14.99713], [40.34835, 14.99713]] },
    { kind: "park", ring: [[40.34964, 14.99674], [40.34969, 14.99699], [40.34933, 14.99704], [40.34914, 14.99715], [40.34899, 14.99695], [40.34909, 14.99673], [40.34924, 14.99672], [40.34926, 14.99658], [40.34922, 14.99635], [40.34928, 14.99627], [40.34949, 14.99656]] },
  ] as Array<{ kind: string; ring: Array<[number, number]> }>,
  /** football pitches the map lacks (outline [lat, lon], four corners): the school's synthetic one, the Landolfi school's courtyard, two in the hills, traced from the old render */
  pitches: [
    [[40.35031, 14.99407], [40.35025, 14.99443], [40.35008, 14.99441], [40.35006, 14.99399]],
    [[40.3493, 14.99142], [40.34923, 14.99129], [40.3491, 14.9914], [40.34917, 14.99153]],
    [[40.33603, 14.98073], [40.33598, 14.98101], [40.33560, 14.98092], [40.33564, 14.98062]],
    [[40.33544, 14.98073], [40.33530, 14.98081], [40.33514, 14.98045], [40.33529, 14.98035]],
  ] as Array<Array<[number, number]>>,
  /** school blocks built round a courtyard the footprint fills (centre [lat, lon], half sides along and across the longest edge m, roof colour) */
  courtyards: [
    { at: [40.3492, 14.99141], half: [10, 8.5], roof: [0.3, 0.36, 0.47] },
  ] as Array<{ at: [number, number]; half: [number, number]; roof: number[] }>,
  /** rocks and breakwater stubs of the bay north of the harbour (outline [lat, lon]), traced from the old render */
  rocks: [
    [[40.35593, 14.99352], [40.35575, 14.99339], [40.35564, 14.99345], [40.35581, 14.99386], [40.35589, 14.99400], [40.35599, 14.99386], [40.35598, 14.99370]],
    [[40.35528, 14.99346], [40.35524, 14.99342], [40.35524, 14.99334], [40.35528, 14.99330], [40.35532, 14.99325], [40.35536, 14.99325], [40.35540, 14.99330], [40.35544, 14.99334], [40.35544, 14.99342], [40.35541, 14.99346], [40.35537, 14.99351], [40.35532, 14.99351]],
    [[40.35490, 14.99341], [40.35486, 14.99337], [40.35486, 14.99328], [40.35490, 14.99324], [40.35495, 14.99319], [40.35499, 14.99319], [40.35503, 14.99324], [40.35507, 14.99328], [40.35507, 14.99337], [40.35503, 14.99341], [40.35499, 14.99346], [40.35495, 14.99346]],
  ] as Array<Array<[number, number]>>,
  /** swimming pools the map lacks (outline [lat, lon]), traced from the old render */
  pools: [
    [[40.34709, 14.98058], [40.34702, 14.98070], [40.34697, 14.98065], [40.34704, 14.98052]],
    [[40.34251, 14.98173], [40.34249, 14.98186], [40.34240, 14.98183], [40.34236, 14.98167], [40.34243, 14.98164]],
  ] as Array<Array<[number, number]>>,
  /** buildings that stand bare, with no rooftop panels or machinery (lat, lon): the old kiln's oval hall */
  bareRoofs: [[40.34976, 14.99681]] as Array<[number, number]>,
  /** buildings with no balconies (lat, lon, radius m): the castle */
  noBalconies: [[40.35338, 14.98826, 90]] as Array<[number, number, number]>,
  /** the Stadio Guariglia (OSM way 146983059): a second stand opposite the mapped one (its blue track: osm-fixes/agropoli.json) */
  stadium: [40.34094, 14.99991] as [number, number],
  /** where the centre of that second stand stands */
  standTwin: [40.34084, 14.99924] as [number, number],
  /** curved roofs over the building under the point (rise m, roof colour): the sports hall's green vault, the school hall, the market's canopy */
  domes: [
    { at: [40.34852, 14.99578], rise: 8, open: false, roof: [0.3, 0.5, 0.28] },
    { at: [40.34362, 15.00070], rise: 4, open: false, roof: [0.36, 0.38, 0.41] },
    { at: [40.35000, 14.99246], rise: 6, open: true },
  ] as Array<{ at: [number, number]; rise: number; open: boolean; roof?: number[] }>,
};

/**
 * A curved roof over `ring` (ENU), along its longest side: walls from `z0` to `eaves` (posts only when `open`),
 * a barrel vault rising `rise` m above them.
 */
export function vault(ring: P2[], z0: number, eaves: number, rise: number, open: boolean, wall: number[], roof: number[]): Piece[] {
  let a = 0, best = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d > best) { best = d; a = Math.atan2(q[1] - p[1], q[0] - p[0]); }
  }
  const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], us = ring.map((p) => p[0] * u[0] + p[1] * u[1]), vs = ring.map((p) => p[0] * v[0] + p[1] * v[1]);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const c: P2 = [((u0 + u1) / 2) * u[0] + ((v0 + v1) / 2) * v[0], ((u0 + u1) / 2) * u[1] + ((v0 + v1) / 2) * v[1]];
  const L = (u1 - u0) / 2, W = (v1 - v0) / 2, sink = new PieceSink(() => z0), P = frame(c[0], c[1], z0, a), h = eaves - z0;
  if (open) for (const f of [-L, -L / 3, L / 3, L]) for (const s of [-W, W]) box(sink.tri, P, f - 0.2, f + 0.2, s - 0.2, s + 0.2, 0, h, METAL);
  else box(sink.tri, P, -L, L, -W, W, 0, h, wall);
  const N = 12, arc = (k: number): [number, number] => { const t = Math.PI * (k / N); return [-Math.cos(t) * W, h + Math.sin(t) * rise]; };
  for (let k = 0; k < N; k++) {
    const [s0, z0k] = arc(k), [s1, z1k] = arc(k + 1);
    sink.tri(P(-L, s0, z0k), P(L, s0, z0k), P(L, s1, z1k), roof); sink.tri(P(-L, s0, z0k), P(L, s1, z1k), P(-L, s1, z1k), roof);
    sink.tri(P(-L, 0, h), P(-L, s0, z0k), P(-L, s1, z1k), open ? roof : wall); sink.tri(P(L, 0, h), P(L, s1, z1k), P(L, s0, z0k), open ? roof : wall);
  }
  return sink.pieces();
}
