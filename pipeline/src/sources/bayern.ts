/**
 * Bayerische Vermessungsverwaltung open data (bayern.ts): LoD2 buildings (the same AdV CityGML as LGL's), DGM1
 * terrain, tree crowns from the Einzelbäume inventory (each tree's position and height).
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "bayern",
  attribution: "Bayerische Vermessungsverwaltung – www.geodaten.bayern.de, CC BY 4.0 (LoD2, DGM1, Einzelbäume; verändert)",
  lod2: true,
  survey: "bayern",
  dgm: true,
  fountains: true,
  lawns: true,
});
