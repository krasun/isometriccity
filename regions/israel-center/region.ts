/** Israel · Center: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

export default defineRegion({
  id: "israel-center",
  region: {
    title: "Israel · Center",
    origin: { lat: 32.0778, lon: 34.774, h: 0 }, // Dizengoff Square
    headingDeg: 340, // 20° west of north: diagonal to Tel Aviv's grid, sea on the left
    country: "Israel",
    municipalities: [
      "תל־אביב–יפו", // maqaf + en dash, as in OSM relation 1382494
      "רמת גן",
      "גבעתיים",
      "בני ברק",
      "חולון",
      "בת ים",
      "הרצליה",
      "רמת השרון",
      "פתח תקווה",
      "קריית אונו",
      "אור יהודה",
      "גבעת שמואל",
    ],
    airport: { lat: 32.0055, lon: 34.8854, runwayHeadingDeg: 117 }, // Ben Gurion, runway 12
    life: { parakeets: true }, // the feral parakeets roam over the streets' extent
    credits: [
      "Map data © OpenStreetMap contributors · Tel Aviv-Yafo Municipality",
      "Terrain: Copernicus DEM © DLR, Airbus DS · Painted with AI",
    ],
    geoidM: 19.1,
    groundH: 25,
    sources: "tlv",
  },
  cities: {
    "tel-aviv-yafo": { title: "Tel Aviv-Yafo", center: [32.0745, 34.7810], widthM: 5200 },
  },
  site: {
    painted: true,
    madeBy: { slug: "dmytro-krasun", name: "Dmytro Krasun" },
    sources: [OSM, { text: "Tel Aviv-Yafo Municipality", href: "https://opendatasource.tel-aviv.gov.il/" }, DEM],
    credits: [
      `<a href="https://opendatasource.tel-aviv.gov.il/">Tel Aviv-Yafo Municipality</a>`,
    ],
  },
});
