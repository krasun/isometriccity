/** Israel · Center: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`) and the screenshot spots of the QA tour (tour.ts). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  "tel-aviv-yafo": { planeShot: 2, shots: [
  { at: [32.0988, 34.7990], scale: 0.62, hold: 1.1, note: "Yarkon Park: the river bends, jacarandas, flame trees" },
  { at: [10050, -4400], px: true, scale: 0.95, hold: 1.0, note: "Namir Rd crossing the Yarkon: traffic on the bridge and the Rokach junction" },
  { at: [32.0950, 34.7760], scale: 0.26, hold: 0.8, note: "wide: the river mouth, Tel Aviv Port, the sea (airliner passes)" },
  { at: [32.0860, 34.7690], scale: 0.34, note: "down the coast: marina, hotel towers" },
  { at: [32.0795, 34.7672], scale: 0.85, hold: 1.9, note: "Gordon/Frishman beach: surf, sand, cars on the promenade" },
  ] },
};

export const TOUR: Record<string, [number, number]> = {
  rothschild: [32.0636, 34.7745],
  dizengoff: [32.0778, 34.7740],
  beach: [32.0790, 34.7665],
  jaffa: [32.0540, 34.7520],
  port: [32.0985, 34.7735],
  yarkon: [32.0980, 34.8050],
  azrieli: [32.0745, 34.7920],
  arlozorov: [32.0838, 34.7978],
  ramatgan: [32.0835, 34.8035],
  florentin: [32.0560, 34.7700],
};
