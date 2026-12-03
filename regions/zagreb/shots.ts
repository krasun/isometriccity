/** Zagreb: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  // the clip (video/zagreb.mp4, the README GIF; --city zagreb --seconds 12): Glavni kolodvor, the HNK, Jarun, the city.
  // Landmarks are in art px at their own height (pipeline/.scratch/landmark-px*.ts)
  zagreb: { settle: true, moveZoomOut: 0.4, shots: [
    { at: [-1415, 1892], px: true, scale: 0.6, hold: 1.3, note: "Glavni kolodvor, King Tomislav Square and the Art Pavilion" },
    { at: [-2768, -277], px: true, scale: 0.85, hold: 1.2, note: "the Croatian National Theatre (HNK)" },
    { at: [-12182, 1050], px: true, scale: 0.09, note: "wide: over Trešnjevka towards the lake" },
    { at: [-21596, 2377], px: true, scale: 0.12, hold: 1.4, out: 0, note: "Jarun: the whole lake, its islands and the regatta course" },
    { at: [45.8000, 15.9750], scale: 0.042, hold: 2.6, out: 0, title: true, note: "the city from the Sava to the foot of Medvednica (title)" },
  ] },
  // the launch clip (--city zagreb --film zagreb-launch --seconds 26), a loop: Gornji grad, Kaptol, Glavni kolodvor, the HNK, Jarun, the city with the
  // title, then back to St Mark's. Landmarks are in art px at their own height (the old town stands ~40 m above
  // groundH; pipeline/.scratch/landmark-px*.ts).
  "zagreb-launch": { settle: true, moveZoomOut: 0.4, loop: true, shots: [
    { at: [-227, -1888], px: true, scale: 0.95, hold: 1.5, note: "St Mark's Church: the tiled roof with the two coats of arms" },
    { at: [1024, -651], px: true, scale: 0.85, hold: 1.3, note: "Zagreb Cathedral on Kaptol: the two spires" },
    { at: [-1415, 1892], px: true, scale: 0.6, hold: 1.3, note: "Glavni kolodvor, King Tomislav Square and the Art Pavilion" },
    { at: [-2768, -277], px: true, scale: 0.85, hold: 1.2, note: "the Croatian National Theatre (HNK)" },
    { at: [-12182, 1050], px: true, scale: 0.09, note: "wide: over Trešnjevka towards the lake" },
    { at: [-21596, 2377], px: true, scale: 0.12, hold: 1.4, out: 0, note: "Jarun: the whole lake, its islands and the regatta course" },
    { at: [45.8000, 15.9750], scale: 0.042, hold: 2.6, out: 0, title: true, note: "the city from the Sava to the foot of Medvednica (title)" },
  ] },
};
