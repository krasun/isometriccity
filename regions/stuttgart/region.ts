/** Stuttgart: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

export default defineRegion({
  id: "stuttgart",
  region: {
    title: "Stuttgart",
    origin: { lat: 48.7784, lon: 9.18, h: 0 }, // Schlossplatz
    headingDeg: 257, // looks WSW from the Neckar side, where the Kessel opens; main grid (Königstraße, 212°) at 45°
    country: "Germany",
    municipalities: [
      "Stuttgart", "Fellbach", "Kernen im Remstal", "Esslingen am Neckar", "Ostfildern", "Denkendorf", "Neuhausen auf den Fildern",
      "Filderstadt", "Leinfelden-Echterdingen", "Sindelfingen", "Leonberg", "Gerlingen", "Ditzingen",
      "Korntal-Münchingen", "Kornwestheim", "Remseck am Neckar", "Waiblingen", "Ludwigsburg", "Böblingen",
    ],
    adminLevels: ["6", "8"], // Stuttgart is a city-county (admin_level 6), its neighbours are 8
    // pigeon flocks (web/src/scripts/sky.ts Pigeons): Schlossplatz, Marktplatz, Karlsplatz (OSM place=square
    // centroids) and Bad Cannstatt's Wilhelmsplatz (a junction in OSM: at the Wassersäule fountain)
    pigeons: [[48.7784, 9.17978], [48.7752, 9.17843], [48.77663, 9.1811], [48.80345, 9.21697]],
    credits: [
      "Map data © OpenStreetMap contributors · Datenquelle: LGL, www.lgl-bw.de, dl-de/by-2-0 (verändert)",
      "Buildings: LGL LoD2 · Terrain: LGL DGM1, Copernicus DEM © DLR, Airbus DS · Trees: LGL nDOM1 · Parcels: LGL ALKIS",
      "Crops: Datengrundlage: MLR (2025), Datenlizenz Deutschland – Namensnennung – Version 2.0 (verändert)",
      "Luftbilder: Landeshauptstadt Stuttgart, Stadtmessungsamt, CC BY 4.0; LGL DOP20 (verändert) · Centre painted with AI",
      // reference photos of the painted landmarks (ATTRIBUTION.md): the CC BY authors are named
      "Landmarks painted after Wikimedia Commons photos by J. Herzog, A. Praefcke, F. König, Enslin et al. (CC BY; verändert)",
      "Porscheplatz sculpture painted after a photo by qwesy qwesy (CC BY 3.0; verändert)",
    ],
    // Stuttgart Airport (EDDS) runway 25: threshold and true heading from OSM (way 164016757, node 10710079299),
    // threshold ground 359.9 m NHN from LGL DGM1 (+ geoid 48.4). Planes come in from the east over the faded
    // edge, cross the threshold at 30 m and roll out on the runway (the outline's airport box).
    // Ground traffic: exits, taxiways and the stands of apron north (9–75; 1–8 and 100+ are GA, US and cargo).
    airport: {
      lat: 48.6940216, lon: 9.2438069, runwayHeadingDeg: 254, h: 408.3, from: 6000, to: -2500,
      ground: { bbox: [48.676, 9.17, 48.702, 9.252], stands: "^(9|[1-9]\\d)A?$" },
    },
    // Pattonville (EDTQ) runway 28: ends from OSM (way 100261665), ground from LGL DGM1 (273.1 / 282.1 m NHN)
    // + geoid 48.4. No standard circuit (noise abatement): departures fly 305° to the reporting point
    // AUTOKINO and on to WASSERTURM, arrivals come via OEFFINGEN on 305°; the circuit is the unofficial
    // loop WASSERTURM → A81/B27 junction → BUND-Teich → OEFFINGEN around Ludwigsburg.
    airfield: {
      runway: [[48.8635017, 9.2291335, 321.5], [48.8649051, 9.2202219, 330.5]],
      agl: 300,
      out: [[48.8750, 9.1900, 200], [48.8717, 9.1383]], // AUTOKINO 48°52.5' 9°11.4', WASSERTURM 48°52.3' 9°08.3'
      exits: [[[48.8897, 9.0741, 450]], [[48.8528, 9.1260, 450]]], // west, south
      circuit: [[48.9029, 9.1549], [48.9200, 9.1567], [48.9279, 9.2323], [48.9233, 9.2767], [48.8836, 9.2933], [48.8612, 9.2842]], // A81/B27 48°55.2' 9°09.4', BUND-Teich 48°55.4' 9°16.6'
      in: [[48.8483, 9.2683, 250]], // OEFFINGEN 48°50.9' 9°16.1'
      entries: [[[48.8498, 9.3218, 400]], [[48.8350, 9.2840, 400]]], // from the east, from the south
    },
    // the star on the Hauptbahnhof's Bonatzbau tower (since 1952; taken down in 2021 for Stuttgart 21, due back on
    // the restored tower): tower roof centre and height from LGL LoD2 (56 m tower, roof 346.4 m ellipsoid);
    // ~5 m across in reality, drawn 8 m so it reads on the map; turning slowly
    signs: [{ lat: 48.783379, lon: 9.182763, h: 346.4, diameterM: 8, mastM: 1.5, rpm: 6 }],
    // place names: the 23 Stadtbezirke (admin_level 9) and sights at their OSM positions (2026-11-30)
    labels: {
      districts: { level: "9", in: "Stuttgart" },
      // drawn in this order: the first of two colliding labels stays
      sights: [
        ["Fernsehturm", 48.75576, 9.19017], ["Hauptbahnhof", 48.78561, 9.1834], ["Neues Schloss", 48.7781, 9.1814],
        ["Schlossplatz", 48.77852, 9.17985], ["Mercedes-Benz Museum", 48.7882, 9.23399],
        ["Porsche Museum", 48.83425, 9.15268], ["MHPArena", 48.79225, 9.23209], ["Cannstatter Wasen", 48.79694, 9.21737],
        ["Wilhelma", 48.80586, 9.20268], ["Flughafen", 48.69, 9.194], ["Messe Stuttgart", 48.69382, 9.18713],
        ["Schloss Ludwigsburg", 48.90008, 9.19592], ["Rathaus", 48.77475, 9.17793], ["Stiftskirche", 48.7767, 9.17791],
        ["Altes Schloss", 48.77701, 9.17943], ["Marktplatz", 48.77516, 9.17843], ["Königsbau", 48.77907, 9.1784],
        ["Kunstmuseum", 48.77831, 9.17757], ["Landtag", 48.77861, 9.18347], ["Staatsoper", 48.77957, 9.18457],
        ["Schauspielhaus", 48.78076, 9.18461], ["Staatsgalerie", 48.78019, 9.18706], ["Musikhochschule", 48.77829, 9.18616],
        ["Markthalle", 48.77615, 9.17934], ["Liederhalle", 48.77953, 9.16932], ["Rotebühlbau", 48.77473, 9.16918],
        ["Feuersee", 48.773, 9.16497], ["Linden-Museum", 48.78274, 9.16999],
        ["Universität Stuttgart (Stadtmitte)", 48.7823, 9.1748], ["Hochschule für Technik", 48.78015, 9.17239],
        ["Katharinenhospital", 48.78333, 9.17199], ["Olgahospital", 48.78453, 9.17211],
        ["Diakonie-Klinikum", 48.78151, 9.16379], ["Stadtbibliothek", 48.79017, 9.18311], ["Milaneo", 48.79112, 9.18316],
        ["Karlshöhe", 48.76715, 9.16484], ["Marienhospital", 48.76165, 9.16341],
        ["Birkenkopf „Monte Scherbelino“", 48.76537, 9.13148], ["Höhenpark Killesberg", 48.80535, 9.17165],
        ["Weissenhofsiedlung", 48.80064, 9.1769], ["Kunstakademie", 48.80017, 9.17435], ["Pragfriedhof", 48.79608, 9.18618],
        ["Robert-Bosch-Krankenhaus", 48.81412, 9.18652], ["Rosensteinpark", 48.80311, 9.19872],
        ["Karl-Olga-Krankenhaus", 48.78962, 9.20412], ["Straßenbahnwelt", 48.79919, 9.21866],
        ["Lutherkirche", 48.80426, 9.22396], ["Krankenhaus Bad Cannstatt", 48.81061, 9.23716],
        ["Max-Eyth-See", 48.83412, 9.21488], ["Grabkapelle Württemberg", 48.78204, 9.26874],
        ["Schloss Solitude", 48.78663, 9.08411], ["Bärensee", 48.76146, 9.08867],
        ["Universität Stuttgart (Vaihingen)", 48.74548, 9.10555], ["Hochschule der Medien", 48.74171, 9.10122],
        ["SI-Centrum", 48.724, 9.1635], ["Universität Hohenheim", 48.71247, 9.21389],
        ["Klinikum Ludwigsburg", 48.89847, 9.2033], ["Klinikum Esslingen", 48.7377, 9.32647],
      ],
    },
    osmExtract: "https://download.geofabrik.de/europe/germany/baden-wuerttemberg/stuttgart-regbez-latest.osm.pbf",
    minPixelRatio: 0.6,
    avif: { quality: 56, effort: 2 }, // ~8× faster encodes, same PSNR as the default (export.ts)
    geoidM: 48.4, // EGM2008 at Schlossplatz (GeographicLib GeoidEval: 48.373 m)
    groundH: 300, // Kessel floor ~245 m NHN + geoid
    heightBase: 250, // valley ~250 m, Fernsehturm top ~750 m ellipsoid: 150…805 m fits
    sources: "lgl",
    look: "styled",
    // Stuttgart (OSM relation 62375, Stadtkreis) and the towns around it (admin_level 8): Fellbach, Waiblingen,
    // Remseck am Neckar, Ludwigsburg, Kornwestheim, Korntal-Münchingen, Gerlingen, Ditzingen, Böblingen,
    // Sindelfingen, Leonberg, Esslingen am Neckar, Ostfildern, Denkendorf, Neuhausen auf den Fildern, Filderstadt,
    // Leinfelden-Echterdingen;
    // plus a box over Stuttgart Airport (EDDS) and the Messe, which straddle the borders
    outline: {
      relations: [62375, 401692, 401697, 405291, 405292, 405293, 405811, 405812, 405817, 722090, 722092, 722150, 2792882, 2793020, 2793022, 2796535, 2796536, 2796537],
      add: [[48.672, 9.17, 48.712, 9.262]],
    },
  },
  cities: {
    stuttgart: { title: "Stuttgart", center: [48.7784, 9.18], widthM: 3000 },
  },
  site: {
    painted: false,
    madeBy: { slug: "lukas-hermann", name: "Lukas Hermann" },
    sources: [
      OSM,
      { text: "LGL Baden-Württemberg, dl-de/by-2-0 (verändert)", href: "https://www.lgl-bw.de" },
      { text: "Datengrundlage: MLR (2025), Datenlizenz Deutschland – Namensnennung – Version 2.0 (verändert)", href: "https://mlr.baden-wuerttemberg.de" },
      DEM,
    ],
    credits: [
      `Datenquelle: <a href="https://www.lgl-bw.de">LGL</a>, <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a> (verändert)`,
      `Feldfrüchte: Datengrundlage: <a href="https://mlr.baden-wuerttemberg.de">MLR</a> (2025), <a href="https://www.govdata.de/dl-de/by-2-0">Datenlizenz Deutschland – Namensnennung – Version 2.0</a> (verändert)`,
      `<a href="https://opendata.stuttgart.de/dataset/luftbilder-2021">Luftbilder: Landeshauptstadt Stuttgart</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (verändert)`,
      // the painted landmarks' reference photos (CC BY authors named; all of them in ATTRIBUTION.md)
      `Landmarks after <a href="https://github.com/krasun/isometricworld/blob/main/ATTRIBUTION.md">Wikimedia Commons photos</a> by J. Herzog, A. Praefcke, F. König, Enslin et al. (CC BY, verändert)`,
      `Porscheplatz sculpture after a <a href="https://commons.wikimedia.org/wiki/File:Drei_wei%C3%9Fe_911er_jagen_in_den_Himmel,_Kunstwerk_vom_indischen_K%C3%BCnstler_Gerry_Judah_-_panoramio.jpg">photo by qwesy qwesy</a> (<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>, verändert)`,
    ],
  },
});
