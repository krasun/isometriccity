/**
 * Stuttgart: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The first
 * is the test patch. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  /** Stuttgart test patch: Schlossplatz, Königstraße, Altes Schloss, Hauptbahnhof's south end (~1 km). */
  schlossplatz: {
    title: "Schlossplatz",
    bbox: [48.774, 9.173, 48.783, 9.1865],
  },
  /** The Kessel from Heslach to the Neckar, with Bad Cannstatt. */
  "stuttgart-core": {
    title: "Stuttgart · Kessel · Bad Cannstatt",
    bbox: [48.755, 9.145, 48.81, 9.235],
  },
  // The rest of the city limits (+ EDDS) around the core, in boxes of ~150 km² (LoD2 + crowns in memory).
  // Neighbours overlap by ≥ 1 km so the inner seams stay opaque; the region's `outline` trims them to the city.
  /** Weilimdorf, Feuerbach, Zuffenhausen (west half). */
  "stuttgart-north-west": { title: "Weilimdorf · Feuerbach · Zuffenhausen", bbox: [48.798, 9.035, 48.87, 9.185] },
  /** Zuffenhausen (east), Stammheim, Mühlhausen, Münster. */
  "stuttgart-north-east": { title: "Stammheim · Mühlhausen · Münster", bbox: [48.798, 9.17, 48.87, 9.32] },
  /** Botnang, Rotwildpark. */
  "stuttgart-west": { title: "Botnang", bbox: [48.755, 9.035, 48.81, 9.16] },
  /** Untertürkheim, Wangen, Hedelfingen, Obertürkheim. */
  "stuttgart-east": { title: "Untertürkheim · Hedelfingen", bbox: [48.755, 9.22, 48.81, 9.32] },
  /** Vaihingen, Möhringen. */
  "stuttgart-south-west": { title: "Vaihingen · Möhringen", bbox: [48.668, 9.035, 48.767, 9.185] },
  /** Degerloch, Sillenbuch, Birkach, Plieningen, Stuttgart Airport (EDDS) and the Messe. */
  "stuttgart-south-east": { title: "Degerloch · Plieningen · Stuttgart Airport", bbox: [48.668, 9.17, 48.767, 9.32] },
  // The towns around the city (region outline): a ring of areas around the ones above.
  "metro-north-west": { title: "Ditzingen · Korntal-Münchingen · Kornwestheim", bbox: [48.865, 9.03, 48.935, 9.185] },
  "metro-north-east": { title: "Ludwigsburg · Remseck am Neckar", bbox: [48.865, 9.17, 48.935, 9.33] },
  // the eastern and western strips are split in two: a 17 km tall area's terrain mesh (>20 M vertices) crashes the render page
  "metro-east-north": { title: "Waiblingen", bbox: [48.855, 9.315, 48.935, 9.445] },
  "metro-east-north-2": { title: "Fellbach", bbox: [48.78, 9.315, 48.86, 9.445] },
  "metro-east-south": { title: "Esslingen am Neckar", bbox: [48.70, 9.315, 48.785, 9.445] },
  "metro-east-south-2": { title: "Ostfildern", bbox: [48.62, 9.315, 48.705, 9.445] },
  "metro-south-west": { title: "Leinfelden-Echterdingen (west) · Böblingen (east)", bbox: [48.62, 9.03, 48.673, 9.185] },
  "metro-south-east": { title: "Filderstadt · Leinfelden-Echterdingen", bbox: [48.62, 9.17, 48.673, 9.33] },
  "metro-west-north": { title: "Ditzingen (west)", bbox: [48.85, 8.9, 48.935, 9.04] },
  "metro-west-north-2": { title: "Leonberg · Gerlingen", bbox: [48.77, 8.9, 48.855, 9.04] },
  "metro-west-south": { title: "Sindelfingen", bbox: [48.70, 8.9, 48.775, 9.04] },
  "metro-west-south-2": { title: "Böblingen", bbox: [48.62, 8.9, 48.705, 9.04] },
});
