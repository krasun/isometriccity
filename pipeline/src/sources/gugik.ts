/**
 * GUGiK (Poland) open data (gugik.ts; the powiats in the region's `teryt`): LoD2 + LoD1 2024 buildings with their
 * BDOT10k function, the buildings they lack from BDOT10k and OSM outlines (roofs fitted to the NMPT: fitroof.ts), tree
 * crowns from NMPT − NMT, NMT terrain, the orthophoto for roofings, lawns and foliage.
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "gugik",
  attribution: "Opracowano na podstawie materiałów państwowego zasobu geodezyjnego i kartograficznego (GUGiK: modele 3D budynków LoD1/LoD2, BDOT10k, NMT, NMPT, ortofotomapa)",
  lod2: true,
  dgm: true,
  fountains: true,
  lawns: true,
  bushes: true,
});
