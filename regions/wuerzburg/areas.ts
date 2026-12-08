/**
 * Würzburg: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The first
 * is the test patch. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  "wuerzburg-altstadt": { title: "Altstadt · Alte Mainbrücke · Festung · Residenz", bbox: [49.787, 9.915, 49.7975, 9.941] },
  "wuerzburg-dallenberg": { title: "AKON Arena · Dallenbergbad", bbox: [49.764, 9.926, 49.773, 9.941] },
  "wuerzburg-north-west": { title: "Zellerau · Dürrbachtal", bbox: [49.775, 9.865, 49.85, 9.95] },
  "wuerzburg-north-east": { title: "Altstadt · Grombühl · Lengfeld · Versbach", bbox: [49.775, 9.94, 49.85, 10.02] },
  "wuerzburg-south-west": { title: "Steinbachtal · Heidingsfeld", bbox: [49.705, 9.865, 49.785, 9.95] },
  "wuerzburg-south-east": { title: "Sanderau · Frauenland · Heuchelhof · Rottenbauer", bbox: [49.705, 9.94, 49.785, 10.02] },
});
