/**
 * Brussels: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The first
 * is the test patch. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  /** Brussels test patch: the Grand-Place, the Bourse, Manneken Pis, the Galeries Royales Saint-Hubert, the Cathedral
   *  and the Mont des Arts (~1.1 × 1.2 km), the lower town climbing to the upper town. */
  "grand-place": { title: "Grand-Place · Mont des Arts", bbox: [50.8420, 4.3455, 50.8515, 4.3625] },
  // The whole Brussels-Capital Region (OSM relation 54094: 50.764–50.914 N, 4.244–4.482 E) in a grid of 3 × 3 boxes of
  // ~43 km² (≈ 6.5 × 6.7 km), overlapping ~1 km; the region's `outline` trims them to the 19 communes.
  "brussels-south-1": { title: "Anderlecht (south) · Forest (west)", bbox: [50.758, 4.238, 50.818, 4.331] },
  "brussels-south-2": { title: "Uccle · Forest · Ixelles (south)", bbox: [50.758, 4.317, 50.818, 4.410] },
  "brussels-south-3": { title: "Watermael-Boitsfort · Auderghem · Forêt de Soignes", bbox: [50.758, 4.396, 50.818, 4.489] },
  "brussels-mid-1": { title: "Anderlecht · Molenbeek · Koekelberg", bbox: [50.809, 4.238, 50.869, 4.331] },
  "brussels-mid-2": { title: "Pentagon · Saint-Gilles · Ixelles · Etterbeek", bbox: [50.809, 4.317, 50.869, 4.410] },
  "brussels-mid-3": { title: "Woluwe-Saint-Lambert · Woluwe-Saint-Pierre", bbox: [50.809, 4.396, 50.869, 4.489] },
  "brussels-north-1": { title: "Jette · Ganshoren · Berchem-Sainte-Agathe", bbox: [50.860, 4.238, 50.920, 4.331] },
  "brussels-north-2": { title: "Laeken · Heysel · Schaerbeek", bbox: [50.860, 4.317, 50.920, 4.410] },
  "brussels-north-3": { title: "Evere · Haren · Schaerbeek (east)", bbox: [50.860, 4.396, 50.920, 4.489] },
});
