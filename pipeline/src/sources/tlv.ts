/**
 * Tel Aviv-Yafo municipal GIS: building footprints with surveyed heights and the 2024 tree canopy (fetched by
 * sources/tlv.fetch.ts, built in scene.ts); Copernicus GLO-30 terrain.
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "tlv",
  attribution: "Tel Aviv-Yafo Municipality open data",
});
