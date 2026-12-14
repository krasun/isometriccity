/** Agropoli: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

const CC_BY = `<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>`;

// the comune (OSM relation 40441, simplified to ~40 m) and a straight sea strip to the west
const OUTLINE: Array<[number, number]> = [
  [40.3888, 15.0405], [40.3920, 15.0369], [40.3922, 15.0350], [40.3922, 15.0288], [40.3898, 15.0256],
  [40.3890, 15.0208], [40.3864, 15.0191], [40.3860, 15.0179], [40.3874, 15.0170], [40.3875, 15.0159],
  [40.3859, 15.0060], [40.3857, 15.0057], [40.3873, 15.0036], [40.3429, 14.9455], [40.3286, 14.9641],
  [40.3291, 14.9647], [40.3273, 14.9668], [40.3283, 14.9730], [40.3259, 14.9726], [40.3228, 14.9745],
  [40.3212, 14.9747], [40.3185, 14.9810], [40.3188, 14.9834], [40.3164, 14.9862], [40.3204, 14.9935],
  [40.3225, 14.9990], [40.3254, 15.0025], [40.3247, 15.0046], [40.3262, 15.0072], [40.3273, 15.0125],
  [40.3302, 15.0125], [40.3289, 15.0160], [40.3267, 15.0190], [40.3264, 15.0260], [40.3268, 15.0294],
  [40.3289, 15.0344], [40.3293, 15.0404], [40.3303, 15.0423], [40.3313, 15.0428], [40.3349, 15.0419],
  [40.3364, 15.0453], [40.3374, 15.0451], [40.3376, 15.0470], [40.3391, 15.0464], [40.3399, 15.0485],
  [40.3405, 15.0487], [40.3410, 15.0484], [40.3401, 15.0444], [40.3398, 15.0368], [40.3406, 15.0347],
  [40.3425, 15.0355], [40.3439, 15.0339], [40.3459, 15.0346], [40.3473, 15.0332], [40.3511, 15.0337],
  [40.3521, 15.0331], [40.3524, 15.0318], [40.3539, 15.0328], [40.3552, 15.0320], [40.3591, 15.0353],
  [40.3629, 15.0344], [40.3639, 15.0357], [40.3671, 15.0356], [40.3697, 15.0392], [40.3739, 15.0429],
  [40.3781, 15.0416], [40.3851, 15.0427], [40.3877, 15.0439],
];

export default defineRegion({
  id: "agropoli",
  region: {
    title: "Agropoli",
    origin: { lat: 40.3504, lon: 14.9899, h: 0 }, // Piazza Vittorio Veneto
    headingDeg: 45, // NE: diagonal to the N–S streets, the sea toward the bottom-left
    country: "Italy",
    municipalities: ["Agropoli"],
    credits: [
      "Map data © OpenStreetMap contributors · Edifici: Agenzia delle Entrate, cartografia catastale (CC BY 4.0)",
      "LiDAR: MASE, Piano Straordinario di Telerilevamento (CC BY 4.0) · Regione Campania, CTR 2020 (CC BY 4.0)",
      "Terrain: Copernicus DEM © DLR, Airbus DS · Land cover: ESA WorldCover 2021, contains modified Copernicus Sentinel data (2020–2024)",
    ],
    oneArea: true,
    detail: 2,
    geoidM: 47.2, // EGM2008 at Piazza Vittorio Veneto (GeographicLib GeoidEval: 47.2245 m)
    groundH: 67, // the town lies ~0–40 m above sea level, + geoid
    sources: "campania",
    osmExtract: "https://download.geofabrik.de/europe/italy/sud-latest.osm.pbf", // the town is too big for Overpass
    look: "styled",
    style: "cilento",
    // Borgo Medievale on the promontory top: Porta Monumentale, Scaloni, the churches, the castle
    oldTown: [
      [40.3520, 14.9852], [40.3532, 14.9842], [40.3550, 14.9850], [40.3556, 14.9870],
      [40.3550, 14.9895], [40.3532, 14.9898], [40.3520, 14.9885], [40.3517, 14.9865],
    ],
    // the whole comune and the sea off it, ~3 km out, where the map edge fades
    outline: { relations: [], polygons: [OUTLINE], fadePx: 700 },
    effects: { search: true, guide: true, edgeClouds: "tight" },
    avif: { quality: 56, effort: 2 }, // ~8× faster encodes, same PSNR as the default (export.ts)
    // place names at their OSM positions (the guide's landmarks); drawn in this order: the first of two colliding labels stays
    labels: {
      sights: [
        ["Castello Aragonese", 40.35338, 14.98826], ["Borgo Medievale", 40.35333, 14.9865], ["Porta Monumentale", 40.35263, 14.98621],
        ["Piazza Vittorio Veneto", 40.3504, 14.9899], ["Porto", 40.3518, 14.9835], ["Faro", 40.35494, 14.98697],
        ["Lungomare San Marco", 40.3631, 15.0002], ["Scoglio di Trentova", 40.34588, 14.97163],
        ["Stadio Raffaele Guariglia", 40.34094, 14.99991], ["Santi Pietro e Paolo", 40.3532, 14.98718],
        ["Santa Maria delle Grazie", 40.34974, 14.99069], ["Scoglio di San Francesco", 40.349767, 14.977364],
      ],
    },
    life: {
      walkers: [
        { name: "Piazza Vittorio Veneto", path: [[40.3504, 14.9899]], r: 60 },
        // the palm-lined promenade: OSM way 219839958 (Via San Marco), simplified to 4 m
        { name: "Lungomare San Marco", r: 12, path: [[40.369978, 15.000837], [40.36862, 15.000922], [40.367852, 15.001161], [40.367365, 15.001222],
          [40.365586, 15.001155], [40.364668, 15.000601], [40.359745, 14.99933], [40.356484, 14.997657]] },
      ],
    },
  },
  cities: {
    agropoli: { title: "Agropoli", center: [40.3515, 14.9885], widthM: 1500 },
  },
  site: {
    painted: false,
    madeBy: { slug: "gaetano-chiriaco", name: "Gaetano Chiriaco" },
    sources: [
      OSM,
      { text: "Agenzia delle Entrate, cartografia catastale (CC BY 4.0)", href: "https://www.agenziaentrate.gov.it/portale/web/guest/schede/fabbricatiterreni/consultazione-cartografia-catastale" },
      { text: "MASE, Piano Straordinario di Telerilevamento (CC BY 4.0)", href: "https://gn.mase.gov.it/portale/distribuzione-dati-pst" },
      { text: "Regione Campania, CTR 2020 (CC BY 4.0)", href: "https://geomaps.regione.campania.it" },
      DEM,
      { text: "ESA WorldCover 2021 (CC BY 4.0)", href: "https://esa-worldcover.org" },
      { text: "Copernicus Sentinel-2", href: "https://dataspace.copernicus.eu" },
    ],
    credits: [
      `Edifici: <a href="https://www.agenziaentrate.gov.it/portale/web/guest/schede/fabbricatiterreni/consultazione-cartografia-catastale">Agenzia delle Entrate, cartografia catastale</a> (${CC_BY})`,
      `LiDAR: <a href="https://gn.mase.gov.it/portale/distribuzione-dati-pst">MASE, Piano Straordinario di Telerilevamento</a> (${CC_BY})`,
      `<a href="https://geomaps.regione.campania.it">Regione Campania, CTR 2020</a> (${CC_BY})`,
      `Land cover: <a href="https://esa-worldcover.org">© ESA WorldCover project 2021</a> (${CC_BY}); contains modified Copernicus Sentinel data (2020–2024)`,
    ],
  },
});
