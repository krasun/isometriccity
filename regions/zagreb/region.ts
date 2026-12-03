/** Zagreb: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

export default defineRegion({
  id: "zagreb",
  region: {
    title: "Zagreb",
    origin: { lat: 45.81316, lon: 15.97722, h: 0 }, // Trg bana Jelačića
    // NNW: the Lower Town grid runs ~357° (measured on ZG3D footprints), so 330° shows two façades of every
    // block; Gornji grad and Medvednica rise behind the centre, the Sava lies in front
    headingDeg: 330,
    country: "Croatia",
    // the 17 city districts of Grad Zagreb (OSM admin_level 9, names as tagged)
    municipalities: [
      "Gradska četvrt Donji grad", "Gradska četvrt Gornji grad - Medveščak", "Gradska četvrt Trnje",
      "Gradska četvrt Maksimir", "Gradska četvrt Peščenica - Žitnjak", "Gradska četvrt Novi Zagreb - istok",
      "Gradska četvrt Novi Zagreb - zapad", "Gradska četvrt Trešnjevka - sjever", "Gradska četvrt Trešnjevka - jug",
      "Gradska četvrt Črnomerec", "Gradska četvrt Gornja Dubrava", "Gradska četvrt Donja Dubrava",
      "Gradska četvrt Stenjevec", "Gradska četvrt Podsused - Vrapče", "Gradska četvrt Podsljeme",
      "Gradska četvrt Sesvete", "Gradska četvrt Brezovica",
    ],
    adminLevels: ["9"],
    // Zagreb Airport (LDZA) runway 04: south-west threshold and true heading from OSM way 172330757; h = the
    // rendered terrain there (Copernicus, 142.9 m in the region's ENU frame). Planes come in from the south-west
    // over the faded edge, cross the threshold at 30 m, touch down ~570 m on and brake on the 3.25 km runway.
    airport: { lat: 45.7318639, lon: 16.0519638, runwayHeadingDeg: 46.8, h: 152, from: 6000, to: -2300, brake: 2.2 },
    // Jelačić, Zrinjevac, Kaptol (cathedral), Markov trg, Cvjetni trg, Tomislavov trg
    pigeons: [[45.8131, 15.9772], [45.8098, 15.9781], [45.8146, 15.9798], [45.8163, 15.9737], [45.8114, 15.9735], [45.8051, 15.9787]],
    // ZET: 15 day tram lines (1–9, 11–15, 17), most every 6–10 min on weekdays, 1, 8 and 15 less often (here 7.5
    // and 15 min: whole multiples of each other, so trains.ts can time the lines against each other); 31–34 run
    // only at night
    // HŽPP numbers its lines with two digits (80 Savski Marof–Dugo Selo…), its trains with three or more
    rail: {
      stock: "zet", tramInterval: 7.5, interval: { "1": 15, "8": 15, "15": 15 }, night: ["31", "32", "33", "34"],
      mainline: { line: "^\\d{1,2}$", every: 30, single: 240 },
    },
    credits: [
      // Otvorena dozvola: name the source and the date of its last change (data.zagreb.hr: 7 May 2025), mark changes
      "Map data © OpenStreetMap contributors · Buildings: Grad Zagreb, ZG3D 2022, data.zagreb.hr, 7. 5. 2025. (Otvorena dozvola, izmijenjeno)",
      "Terrain: Copernicus DEM © DLR, Airbus DS · Painted with AI",
    ],
    osmExtract: "https://download.geofabrik.de/europe/croatia-latest.osm.pbf",
    boundariesFrom: "extract",
    geoidM: 46.06, // EGM2008 at Trg bana Jelačića (PROJ cs2cs EPSG:4326+3855 -> 4979: 46.057 m)
    groundH: 166, // Lower Town ~120 m a.s.l. + geoid
    heightBase: 200, // Sava ~105 m a.s.l. (151 m ellipsoid) … foothills + towers below ~700 m a.s.l.: 100…755 m fits
    style: "zagreb",
    sources: "zg3d",
    // the 17 city districts (OSM admin_level 9, see municipalities) plus a box over Zagreb Airport (Velika Gorica)
    outline: {
      relations: [3173898, 2639024, 2630157, 2365257, 3173936, 3173894, 3173887, 2630379, 2629785, 3174289, 3178488, 3173945, 2631458, 3174275, 3178498, 3173895, 3173886],
      add: [[45.722, 16.040, 45.775, 16.095]], // reaches the city boundary north of the runway
      // Medvednica rises to 1033 m (Sljeme): beyond the height pass's 655 m span above the Sava. South of
      // 45.87° the ground stays below ~605 m, so the map ends there, across the forested slopes.
      clip: [45.5, 15.5, 45.87, 16.5],
    },
  },
  cities: {
    zagreb: { title: "Zagreb", center: [45.8131, 15.9772], widthM: 3000 },
  },
  site: {
    painted: true,
    madeBy: { slug: "andrej-simunaj", name: "Andrej Šimunaj" },
    sources: [OSM, { text: "Grad Zagreb, ZG3D 2022 (7. 5. 2025., Otvorena dozvola, izmijenjeno)", href: "https://data.zagreb.hr/dataset/zg3d-2022-3d-model-gz" }, DEM],
    credits: [
      // Otvorena dozvola: source, date of its last change, link, change notice
      `<a href="https://data.zagreb.hr/dataset/zg3d-2022-3d-model-gz">Grad Zagreb, ZG3D 2022</a> (7. 5. 2025.)`,
      `<a href="https://data.gov.hr/otvorena-dozvola">Otvorena dozvola</a>, izmijenjeno`,
    ],
  },
});
