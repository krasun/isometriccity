/**
 * Zagreb: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The first
 * is the test patch. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  /** Zagreb test patch: Trg bana Jelačića, Dolac, Kaptol and the Cathedral, Gornji grad, Zrinjevac (~1.1 × 1.4 km). */
  jelacic: { title: "Trg bana Jelačića · Gornji grad", bbox: [45.808, 15.966, 45.818, 15.984] },
  // The city in boxes of ≤ ~60 km², overlapping ≥ 1 km; the region's `outline` trims them to the 17 districts.
  /** Donji and Gornji grad, Trnje, Trešnjevka sjever, Maksimir park, Glavni kolodvor. */
  "zagreb-core": { title: "Donji grad · Gornji grad · Trnje", bbox: [45.785, 15.935, 45.830, 16.030] },
  /** The Sava and its bridges, Novi Zagreb istok and zapad, Bundek, Arena. */
  "zagreb-south": { title: "Novi Zagreb · Sava", bbox: [45.745, 15.915, 45.795, 16.055] },
  /** Črnomerec, Stenjevec, Podsused–Vrapče, Jarun, Trešnjevka jug. */
  "zagreb-west": { title: "Črnomerec · Stenjevec · Jarun", bbox: [45.770, 15.840, 45.840, 15.945] },
  /** Maksimir, Peščenica–Žitnjak, Donja and Gornja Dubrava. */
  "zagreb-east": { title: "Maksimir · Dubrava · Peščenica", bbox: [45.770, 16.020, 45.845, 16.110] },
  /** Sesvete. */
  "zagreb-sesvete": { title: "Sesvete", bbox: [45.795, 16.100, 45.870, 16.190] },
  /** Podsljeme foothills: Šestine, Gračani, Markuševec (the ridge of Medvednica stays out). */
  "zagreb-north": { title: "Podsljeme", bbox: [45.825, 15.900, 45.865, 16.060] },
  /** Brezovica. */
  "zagreb-southwest": { title: "Brezovica", bbox: [45.700, 15.860, 45.775, 15.975] },
  /** Zagreb Airport (LDZA, in Velika Gorica): the runway the airliners land on. */
  "zagreb-airport": { title: "Zagreb Airport", bbox: [45.715, 16.035, 45.762, 16.100] },
  // The rest of the city inside the outline (found with a tile-coverage check): rural Brezovica, the edges.
  /** Brezovica's villages and fields, west (Kupinečki Kraljevec, Lučko's south). */
  "zagreb-brezovica-west": { title: "Brezovica (west)", bbox: [45.612, 15.770, 45.742, 15.875] },
  /** Brezovica, east (Odranski Obrež, Hrvatski Leskovac). */
  "zagreb-brezovica-east": { title: "Brezovica (east)", bbox: [45.612, 15.865, 45.742, 15.980] },
  /** Odra and Hrelić, south of Novi Zagreb. */
  "zagreb-odra": { title: "Odra · Hrelić", bbox: [45.700, 15.970, 45.750, 16.035] },
  /** Podsused, Gornje Vrapče and the hills above them, down to the Sava. */
  "zagreb-northwest": { title: "Podsused · Gornje Vrapče", bbox: [45.758, 15.815, 45.874, 15.910] },
  /** The strip under the outline's cut across Medvednica (45.87°). */
  "zagreb-ridge": { title: "Medvednica slopes", bbox: [45.858, 15.895, 45.874, 16.065] },
  /** Gornja Dubrava's and Sesvete's hills (Markuševec, Kašina's south). */
  "zagreb-northeast": { title: "Gornja Dubrava · Sesvete hills", bbox: [45.835, 16.050, 45.874, 16.170] },
  /** Sesvete, east (Dumovec, Soblinec, Glavnica). */
  "zagreb-sesvete-east": { title: "Sesvete (east)", bbox: [45.770, 16.160, 45.874, 16.245] },
  /** Between Žitnjak, the Sava and the airport (Kosnica, Ivanja Reka). */
  "zagreb-southeast": { title: "Žitnjak · Ivanja Reka", bbox: [45.755, 16.040, 45.800, 16.170] },
});
