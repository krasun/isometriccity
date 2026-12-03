/**
 * City of Zagreb ZG3D 2022 LoD2 buildings (zg3d.ts); OSM fills the buildings it lacks, trees and crowns from OSM,
 * Copernicus GLO-30 terrain fitted to the building bases.
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "zg3d",
  attribution: "Grad Zagreb, ZG3D 2022, data.zagreb.hr (Otvorena dozvola; izmijenjeno)",
  styled: true,
  osmFill: true,
  fountains: true,
});
