/**
 * OpenStreetMap alone (a region without `sources`): OSM buildings and trees, Copernicus GLO-30 terrain.
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "osm",
  osmFill: true,
});
