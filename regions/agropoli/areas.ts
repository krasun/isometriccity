/**
 * Agropoli: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The test patch
 * is `agropoli-borgo`. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  /** Agropoli: the town within the region's outline, Trentova to the north end of the lungomare (~6 × 6 km). */
  agropoli: { title: "Agropoli", bbox: [40.330, 14.950, 40.383, 15.022] },
  /** Agropoli east and south: Madonna del Carmine, Fuonti, Frascinelle and Moio, beyond the first area's bbox. */
  "agropoli-est": { title: "Agropoli · est e sud", bbox: [40.317, 14.974, 40.360, 15.040] },
  /** Agropoli's sea: the water the map edge fades over, west and north of the coast. */
  "agropoli-mare": { title: "Agropoli · mare", bbox: [40.320, 14.925, 40.392, 14.985] },
  /** The hills north-east of the town that no other area of the comune covers. */
  "agropoli-colline": { title: "Agropoli · colline", bbox: [40.352, 15.012, 40.388, 15.045] },
  /** Agropoli's north: the comune's northern hills and the sea off Paestum's coast. */
  "agropoli-nord": { title: "Agropoli · nord", bbox: [40.378, 14.925, 40.418, 15.052] },
  /** Agropoli's south sea, off Trentova. */
  "agropoli-sud": { title: "Agropoli · sud", bbox: [40.298, 14.925, 40.322, 15.000] },
  /** Agropoli's east edge: the comune's last kilometre towards Torchiara. */
  "agropoli-levante": { title: "Agropoli · levante", bbox: [40.314, 15.036, 40.382, 15.052] },
  /** Agropoli test patch: the castle, the Borgo Medievale, Porta Monumentale and the Scaloni, the port's root (~1 km). */
  "agropoli-borgo": { title: "Agropoli · Borgo Medievale", bbox: [40.3485, 14.981, 40.3575, 14.993] },
});
