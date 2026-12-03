/**
 * Brussels: UrbIS 3D LoD2 buildings (Paradigm, CC0, urbis.ts; OSM fills the ones it lacks), Bruxelles Mobilité's
 * street-tree inventory (CC0, bxl.ts) along the regional roads, OSM trees and crowns generated from OSM land cover
 * elsewhere, Copernicus GLO-30 terrain.
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "bxl",
  attribution: "Buildings: UrbIS - 3D Constructions, Paradigm, datastore.brussels (CC0) · Street trees: Bruxelles Mobilité, arbres d'alignement, data.mobility.brussels (CC0)",
  osmFill: true,
});
