/**
 * Tbilisi: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The first
 * is the test patch. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  /** Tbilisi core: from Vake to Avlabari, Didube to Marjanishvili, covering the dense city. */
  "tbn-core": { title: "Tbilisi · core", bbox: [41.683, 44.765, 41.738, 44.830] },
  // The built-up city around the core, overlapping it and each other by ~1 km, and the Tbilisi Sea east of
  // Nadzaladevi; the bare slopes and the mountain villages (Kojori, Tskneti …) stay out.
  "tbn-west": { title: "Vake · Saburtalo", bbox: [41.695, 44.682, 41.753, 44.779] },
  "tbn-dighomi": { title: "Dighomi · Didube", bbox: [41.728, 44.706, 41.782, 44.806] },
  "tbn-nadzaladevi": { title: "Nadzaladevi · Temka", bbox: [41.718, 44.793, 41.782, 44.866] },
  "tbn-gldani-west": { title: "Dighomi Massive · Mukhatgverdi", bbox: [41.772, 44.720, 41.812, 44.772] },
  "tbn-gldani": { title: "Gldani · Avchala", bbox: [41.772, 44.745, 41.834, 44.872] },
  "tbn-isani": { title: "Isani · Varketili", bbox: [41.656, 44.816, 41.724, 44.908] },
  "tbn-samgori": { title: "Samgori · Orkhevi", bbox: [41.664, 44.894, 41.724, 44.965] },
  "tbn-east": { title: "Orkhevi · Airport", bbox: [41.664, 44.950, 41.724, 45.020] },
  "tbn-ponichala": { title: "Ponichala", bbox: [41.614, 44.880, 41.676, 44.944] },
  "tbn-krtsanisi": { title: "Krtsanisi · Ortachala", bbox: [41.660, 44.742, 41.696, 44.830] },
  "tbn-sea": { title: "Tbilisi Sea", bbox: [41.716, 44.854, 41.782, 44.912] },
  // The rest of the city inside its outline (region.ts) where the ground stays below ~1000 m, the top of the height
  // pass: the hills west of Saburtalo and Dighomi, the slopes south of Krtsanisi, east of the Tbilisi Sea up to the
  // ridge, and the whole airport. The mountains south-west of Mtatsminda and the ridge north-east of the Sea stay out.
  "tbn-far-west": { title: "Lisi · Dighomi hills", bbox: [41.728, 44.668, 41.820, 44.746] },
  "tbn-south": { title: "Krtsanisi slopes · Ponichala west", bbox: [41.638, 44.790, 41.664, 44.886] },
  "tbn-sea-east": { title: "East of the Tbilisi Sea", bbox: [41.720, 44.905, 41.748, 45.020] },
  "tbn-airport": { title: "Tbilisi International Airport", bbox: [41.628, 44.935, 41.668, 45.005] },
});
