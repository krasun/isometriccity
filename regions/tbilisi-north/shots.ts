/** Tbilisi: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  // the clip (--city tbilisi --seconds 9): the sulphur baths under Narikala, the Bridge of Peace and Rike Park,
  // Freedom Square, the city. Poses are art px of the search index (on the ground at each
  // place's own height: the old town lies well off groundH)
  tbilisi: { settle: true, moveZoomOut: 0.4, shots: [
    { at: [2650, 330], px: true, scale: 0.55, hold: 1.2, note: "Abanotubani: the sulphur baths under Narikala fortress" },
    { at: [2450, -1000], px: true, scale: 0.65, hold: 1.0, note: "the Bridge of Peace over the Mtkvari, Rike Park" },
    { at: [0, -1310], px: true, scale: 0.75, hold: 1.0, note: "Freedom Square: the St George column, the start of Rustaveli Avenue" },
    { at: [900, -2500], px: true, scale: 0.08, hold: 2.0, out: 0, title: true, note: "the city along the Mtkvari, Mtatsminda above it (title)" },
  ] },
};
