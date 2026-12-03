/** Tbilisi: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

export default defineRegion({
  id: "tbilisi-north",
  /** Tbilisi, north up. The id keeps its "-north": the tiles are published under it (a first draft looked SSW). */
  region: {
    title: "Tbilisi",
    origin: { lat: 41.69338, lon: 44.80152, h: 0 }, // Freedom Square (Tavisuplebis moedani)
    headingDeg: 0, // north up, like a street map; the main grid runs NW-SE, so two facades show
    country: "Georgia",
    adminLevels: ["10"], // the ten districts (the city itself is level 4)
    municipalities: ["სამგორის რაიონი", "ნაძალადევის რაიონი", "დიდუბის რაიონი", "საბურთალოს რაიონი", "ვაკის რაიონი", "ისნის რაიონი", "კრწანისის რაიონი", "ჩუღურეთის რაიონი", "მთაწმინდის რაიონი", "გლდანის რაიონი"],
    credits: [
      "Map data © OpenStreetMap contributors",
      "Terrain: Copernicus DEM © DLR, Airbus DS",
    ],
    geoidM: 22.8,
    groundH: 473, // city centre ~450 m a.s.l. + geoid 22.8 m
    heightBase: 470, // TV tower tip ~1036 m, Mtkvari below Ponichala 359 m ellipsoid: 370…1025 m fits all but the antenna tip and the river bed there
    // search places (export), tree rows (scene) and POIs; read with osmium-tool (osmlocal.ts)
    osmExtract: "https://download.geofabrik.de/europe/georgia-latest.osm.pbf",
    look: "styled",
    style: "tbilisi",
    // metro: about every 5 min by day; OSM maps every mainline train as its own route (801, 6413…): single trains
    rail: { stock: "tbilisi", interval: { "1": 5, "2": 5 }, mainline: { line: "(?!)", every: 60, single: 240 } },
    effects: { fly: true, clouds: true, search: true },
    searchNames: ["name:en"], // OSM names are in Georgian script: "რუსთაველის გამზირი" is found as "Rustaveli Avenue" too
    life: { vehicles: "detailed", foreground: true },
    // the city of Tbilisi (OSM relation 1996871, admin_level 4): the map edge fades along it where the areas reach it;
    // the mountains south-west of Mtatsminda and the ridge north-east of the Tbilisi Sea, above the height pass, have no areas
    outline: { relations: [1996871] },
    // Tbilisi International (TBS/UGTB), runway 13R: threshold and heading from OSM (way of runway 13R/31L), ground
    // from Copernicus (479 m) + geoid; the approach from the north-west passes over Isani and Samgori. Jets taxi to
    // the terminal's stands 1–16 (OSM parking positions)
    airport: {
      lat: 41.67806, lon: 44.93986, runwayHeadingDeg: 136.6, h: 502, from: 8000, to: -2600, brake: 2.2,
      ground: { bbox: [41.650, 44.925, 41.685, 44.975], stands: "^([1-9]|1[0-6])$" },
    },
  },
  cities: {
    tbilisi: { title: "Tbilisi", center: [41.6945, 44.8045], widthM: 2200 },
  },
  site: {
    painted: false,
    madeBy: { slug: "jaba-shavishvili", name: "Jaba Shavishvili" },
    sources: [OSM, DEM],
    credits: [], // OSM and Copernicus only
  },
});
