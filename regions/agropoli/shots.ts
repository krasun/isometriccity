/** Agropoli: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`) and the screenshot spots of the QA tour (tour.ts). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  // the README clip (--city agropoli --seconds 12): the castle on the promontory, the harbour, the lungomare, Trentova
  agropoli: { settle: true, moveZoomOut: 0.4, shots: [
    { at: [40.35338, 14.98826], scale: 0.85, hold: 1.4, note: "the Castello Aragonese and the Borgo Medievale on the promontory" },
    { at: [40.35263, 14.98621], scale: 0.8, hold: 1.2, note: "the Porta Monumentale at the top of the Scaloni" },
    { at: [40.3518, 14.9835], scale: 0.7, hold: 1.2, note: "the harbour and the Faro" },
    { at: [40.3631, 15.0002], scale: 0.6, hold: 1.2, note: "the Lungomare San Marco: palms, the beach, walkers" },
    { at: [40.3515, 14.9885], scale: 0.15, hold: 2.4, out: 0, title: true, note: "the town between the promontory and the bay (title)" },
  ] },
};

export const TOUR: Record<string, [number, number]> = {
  castello: [40.35338, 14.98826],
  faro: [40.35494, 14.98697],
  porta: [40.352633, 14.986208],
  porto: [40.3518, 14.9835],
  piazza: [40.3504, 14.9899],
  lungomare: [40.3631, 15.0002],
  trentova: [40.34588, 14.97163],
  stadio: [40.34094, 14.99991],
};
