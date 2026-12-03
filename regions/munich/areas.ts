/**
 * Munich: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The first
 * is the test patch. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  /** Munich test patch: Marienplatz and the Neues Rathaus, the Frauenkirche, Karlsplatz (Stachus), Viktualienmarkt, the
   *  Hofbräuhaus, the Residenz's south front and Odeonsplatz (~1.3 × 1.3 km). */
  marienplatz: { title: "Marienplatz · Frauenkirche · Viktualienmarkt", bbox: [48.1325, 11.5655, 48.1445, 11.5845] },
  // The city (OSM relation 62428: 48.062–48.248 N, 11.361–11.723 E) in boxes of ≤ ~85 km² (≤ ~10 km tall: the 1.5 m
  // terrain grid), overlapping ≥ 1 km; the region's `outline` trims them to the city. Columns 11.355 | 11.44–11.47 | 11.52–
  // 11.535 | 11.62–11.635 | 11.73 E, rows 48.057 | 48.105–48.117 | 48.163–48.175 | 48.252 N; the south-west box holds
  // no city (its edge runs at ~11.465 E there): it is munich-south-west-2 below, for the towns.
  /** Altstadt, Lehel, Maxvorstadt, Ludwigsvorstadt, Schwanthalerhöhe, Au, Haidhausen, the Englischer Garten's south. */
  "munich-core": { title: "Altstadt · Maxvorstadt · Haidhausen", bbox: [48.105, 11.52, 48.175, 11.635] },
  "munich-west": { title: "Pasing · Aubing · Obermenzing", bbox: [48.105, 11.355, 48.175, 11.47] },
  "munich-mid-west": { title: "Laim · Neuhausen · Nymphenburg", bbox: [48.105, 11.455, 48.175, 11.535] },
  "munich-east": { title: "Bogenhausen · Berg am Laim · Trudering · Riem", bbox: [48.105, 11.62, 48.175, 11.73] },
  "munich-south-west": { title: "Hadern · Forstenried · Solln", bbox: [48.057, 11.44, 48.117, 11.535] },
  "munich-south": { title: "Sendling · Thalkirchen · Giesing · Harlaching", bbox: [48.057, 11.52, 48.117, 11.635] },
  "munich-south-east": { title: "Ramersdorf · Perlach", bbox: [48.057, 11.62, 48.117, 11.73] },
  "munich-north-west": { title: "Lochhausen · Langwied · Allach · Untermenzing", bbox: [48.163, 11.355, 48.252, 11.47] },
  "munich-north-mid-west": { title: "Moosach · Feldmoching · Hasenbergl", bbox: [48.163, 11.455, 48.252, 11.535] },
  "munich-north": { title: "Schwabing · Milbertshofen · Freimann", bbox: [48.163, 11.52, 48.252, 11.635] },
  "munich-north-east": { title: "Johanneskirchen · Daglfing · Englschalking", bbox: [48.163, 11.62, 48.252, 11.73] },
  // The municipalities around the city (the region's outline: 48.009–48.281 N, 11.283–11.760 E): a ring of boxes round the
  // ones above, ≤ ~10 km tall, overlapping them ≥ 1 km; the outline trims them.
  "munich-south-west-2": { title: "Planegg · Gräfelfing · Neuried", bbox: [48.057, 11.355, 48.117, 11.455] },
  "metro-north-1": { title: "Karlsfeld · Oberschleißheim (west)", bbox: [48.240, 11.42, 48.285, 11.535] },
  "metro-north-2": { title: "Oberschleißheim · Garching bei München", bbox: [48.240, 11.52, 48.285, 11.645] },
  "metro-north-3": { title: "Ismaning", bbox: [48.240, 11.63, 48.285, 11.77] },
  "metro-east-1": { title: "Haar · Putzbrunn · Feldkirchen", bbox: [48.040, 11.72, 48.150, 11.77] },
  "metro-east-2": { title: "Aschheim · Ismaning (south)", bbox: [48.140, 11.72, 48.250, 11.77] },
  "metro-south-1": { title: "Forstenrieder Park · Neuried", bbox: [48.005, 11.38, 48.067, 11.49] },
  "metro-south-2": { title: "Pullach im Isartal · Grünwald · Perlacher Forst", bbox: [48.005, 11.48, 48.067, 11.60] },
  "metro-south-3": { title: "Unterhaching · Neubiberg · Putzbrunn", bbox: [48.005, 11.59, 48.067, 11.735] },
  "metro-west-1": { title: "Germering · Puchheim", bbox: [48.100, 11.275, 48.175, 11.37] },
  "metro-west-2": { title: "Gröbenzell · Olching", bbox: [48.165, 11.275, 48.245, 11.37] },
});
