/** Würzburg: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

const BAYERN = "Bayerische Vermessungsverwaltung – www.geodaten.bayern.de, CC BY 4.0 (verändert)";

export default defineRegion({
  id: "wuerzburg",
  region: {
    title: "Würzburg",
    origin: { lat: 49.79446, lon: 9.92976, h: 0 }, // Marktplatz, in front of the Marienkapelle
    headingDeg: 240,
    country: "Germany",
    municipalities: [
      "Würzburg",
      "Würzburg Altstadt", "Zellerau", "Dürrbachtal", "Grombühl", "Lindleinsmühle", "Frauenland", "Sanderau",
      "Steinbachtal", "Heidingsfeld", "Heuchelhof", "Rottenbauer", "Lengfeld", "Versbach",
    ],
    adminLevels: ["6", "10"],
    boundariesFrom: "extract",
    pigeons: [[49.79446, 9.92976], [49.79289, 9.93787]],
    credits: [
      `Map data © OpenStreetMap contributors · ${BAYERN}`,
      "Buildings: LoD2 · Terrain: DGM1, Copernicus DEM © DLR, Airbus DS · Trees: Einzelbäume · Lawns: DOP40 · Heights: DOM20",
    ],
    osmExtract: "https://download.geofabrik.de/europe/germany/bayern/unterfranken-latest.osm.pbf",
    geoidM: 48.18, // EGM2008 at the Marktplatz (PROJ grid us_nga_egm08_25)
    groundH: 225,
    // the Main ~165 m NHN to the Frankenwarte ~355 m, the Dom's towers ~ +70 m: 213…475 m ellipsoid
    heightBase: 300,
    sources: "bayern",
    look: "styled",
    style: "wuerzburg",
    edgeFade: 0.3,
    outline: { relations: [62464] },
  },
  cities: {
    wuerzburg: { title: "Würzburg", center: [49.7857, 9.9227], widthM: 2600 },
  },
  site: {
    painted: false,
    madeBy: { slug: "lorenz-pfeifer", name: "Lorenz Pfeifer" },
    sources: [OSM, { text: BAYERN, href: "https://www.geodaten.bayern.de" }, DEM],
    credits: [
      `Bayerische Vermessungsverwaltung – <a href="https://www.geodaten.bayern.de">www.geodaten.bayern.de</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (verändert)`,
    ],
  },
});
