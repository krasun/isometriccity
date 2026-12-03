/** Brussels: camera shots of the social clips (pipeline/src/film.ts: `--city <slug>`, or `--film <name>`). */
import type { Film } from "../../pipeline/src/region.ts";

export const FILMS: Record<string, Film> = {
  // the README clip (--city brussels --seconds 12): the Grand-Place, the Mont des Arts, the Cinquantenaire, the Atomium, the
  // region. Landmarks in art px at their own ground height (the terrain from ground/height.bin: the upper town and
  // Heysel stand 10–55 m above groundH)
  brussels: { settle: true, moveZoomOut: 0.4, shots: [
    { at: [6, -188], px: true, scale: 0.85, hold: 1.4, note: "the Grand-Place: the Town Hall and the guild houses round the square" },
    { at: [1157, -700], px: true, scale: 0.7, hold: 1.2, note: "the Mont des Arts: the gardens climbing to the upper town" },
    { at: [6868, -7043], px: true, scale: 0.5, hold: 1.3, note: "the Cinquantenaire: the arcade, the park, Avenue de Tervueren's street trees" },
    { at: [50.8700, 4.3700], scale: 0.1, note: "wide: across the city to the north-west" },
    { at: [-21208, -3381], px: true, scale: 0.6, hold: 1.3, out: 0, note: "the Atomium and Heysel" },
    { at: [50.8450, 4.3600], scale: 0.04, hold: 2.4, out: 0, title: true, note: "the Brussels-Capital Region, its 19 communes (title)" },
  ] },
};
