/** Stuttgart: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  // a short clip for X (--seconds 8)
  stuttgart: { shots: [
    { at: [48.7845, 9.1830], scale: 0.7, hold: 1.5, note: "Hauptbahnhof: the Bonatz building, trains in the tracks, the S21 site" },
    { at: [48.7950, 9.2050], scale: 0.3, note: "wide: Schlossgarten and Rosensteinpark down to the Neckar" },
    { at: [48.8000, 9.2105], scale: 0.6, hold: 1.4, note: "the Neckar: König-Karls-Brücke, the rail bridge, Rosensteinpark, Leuze baths" },
    { at: [48.7965, 9.2230], scale: 0.3, note: "wide: up the river to Bad Cannstatt" },
    { at: [48.7922, 9.2320], scale: 0.6, hold: 2.0, note: "the Neckarpark: the stadium and its pitches (title)" },
  ] },
  // before/after: the same path rendered from production and from the dev cache (--city stuttgart --film stuttgart-before-after)
  "stuttgart-before-after": { shots: [
    { at: [48.7792, 9.1812], scale: 0.62, hold: 5.0, note: "Schlossplatz: Neues Schloss, Königsbau, Kunstgebäude, Landtag, Staatstheater" },
    { at: [2040, 0], px: true, scale: 0.62, hold: 5.0, note: "Hauptbahnhof: the Bonatz building, the tracks, the S21 site" },
    { at: [48.7950, 9.1960], scale: 0.3, note: "wide: through the Schlossgarten and Rosensteinpark" },
    { at: [48.8050, 9.2045], scale: 0.55, hold: 5.0, note: "the Wilhelma (title)" },
  ] },
};
