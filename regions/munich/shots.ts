/** Munich: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  // the README clip (--city munich --seconds 12): the test patch (marienplatz) until the city is rendered
  munich: { settle: true, moveZoomOut: 0.4, shots: [
    { at: [48.13730, 11.57560], scale: 0.85, hold: 1.4, note: "Marienplatz: the Neues Rathaus and its tower, the Mariensäule, pigeons" },
    { at: [48.13860, 11.57360], scale: 0.8, hold: 1.2, note: "the Frauenkirche and its two domed towers" },
    { at: [48.13530, 11.57620], scale: 0.75, hold: 1.2, note: "Viktualienmarkt: the stalls and the maypole" },
    { at: [48.13920, 11.56610], scale: 0.7, hold: 1.2, note: "Karlsplatz (Stachus): the fountain, trams round the square" },
    { at: [48.13800, 11.57500], scale: 0.15, hold: 2.4, out: 0, title: true, note: "the Altstadt (title)" },
  ] },
};
