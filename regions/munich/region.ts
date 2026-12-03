/** Munich: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

export default defineRegion({
  id: "munich",
  region: {
    title: "Munich",
    origin: { lat: 48.13723, lon: 11.57551, h: 0 }, // Marienplatz, the Mariensäule (OSM node, historic=memorial)
    // looks due north: the city as on its maps, the Isar running diagonally up the right side, the Englischer Garten top
    // right. Compared on the core at 330° (two façades per block, like Zagreb), north-up read better: the Altstadt is
    // irregular, the gridded Maxvorstadt still reads in 3D by its roofs and south fronts, and the Neues Rathaus shows its
    // main front. The styled look lights from the viewer's back-left at any heading
    headingDeg: 0,
    country: "Germany",
    // the city (Kreisfreie Stadt, admin_level 6), its 25 Stadtbezirke (admin_level 9) and the municipalities around it
    // (admin_level 8, with the two unincorporated forests between the city and Grünwald / Pullach), names as tagged
    municipalities: [
      "München",
      "Karlsfeld", "Oberschleißheim", "Garching bei München", "Ismaning", "Unterföhring", "Aschheim", "Feldkirchen", "Haar",
      "Putzbrunn", "Neubiberg", "Unterhaching", "Perlacher Forst", "Grünwald", "Pullach im Isartal", "Forstenrieder Park",
      "Neuried", "Planegg", "Gräfelfing", "Germering", "Puchheim", "Gröbenzell", "Olching",
      "Altstadt-Lehel", "Ludwigsvorstadt-Isarvorstadt", "Maxvorstadt", "Schwabing-West", "Au-Haidhausen", "Sendling",
      "Sendling-Westpark", "Schwanthalerhöhe", "Neuhausen-Nymphenburg", "Moosach@9", "Milbertshofen-Am Hart",
      "Schwabing-Freimann", "Bogenhausen", "Berg am Laim", "Trudering-Riem", "Ramersdorf-Perlach",
      "Obergiesing-Fasangarten", "Untergiesing-Harlaching", "Thalkirchen-Obersendling-Forstenried-Fürstenried-Solln",
      "Hadern", "Pasing-Obermenzing", "Aubing-Lochhausen-Langwied", "Allach-Untermenzing", "Feldmoching-Hasenbergl", "Laim",
    ],
    adminLevels: ["6", "8", "9"],
    boundariesFrom: "extract",
    // pigeon flocks (web/src/scripts/sky.ts Pigeons): Marienplatz and Karlsplatz (OSM place=square centroids),
    // Odeonsplatz (place=square), Viktualienmarkt (the marketplace's centroid)
    pigeons: [[48.13704, 11.57603], [48.13917, 11.56613], [48.14358, 11.57803], [48.13546, 11.5763]],
    credits: [
      // CC BY 4.0: name the source, link the licence (footer), mark the changes
      "Map data © OpenStreetMap contributors · Bayerische Vermessungsverwaltung – www.geodaten.bayern.de, CC BY 4.0 (verändert)",
      "Buildings: LoD2 · Terrain: DGM1, Copernicus DEM © DLR, Airbus DS · Trees: Einzelbäume · Old town and Oktoberfest painted with AI",
    ],
    osmExtract: "https://download.geofabrik.de/europe/germany/bayern/oberbayern-latest.osm.pbf",
    geoidM: 45.75, // EGM2008 at the Mariensäule (PROJ grid us_nga_egm08_25, bilinear: 45.752 m)
    groundH: 565, // Marienplatz ~519 m NHN + geoid
    // the city lies ~480 m (the Isar in the north) … ~580 m NHN (Forstenried), the Olympiaturm's top ~800 m: 526…846 m
    // ellipsoid; the height pass's 480…1135 m holds it
    heightBase: 580,
    sources: "bayern",
    look: "styled",
    style: "munich",
    // the city (OSM relation 62428, Kreisfreie Stadt München) and every municipality bordering it but Bergkirchen
    // (farmland touching the city's north-west corner): Karlsfeld, Oberschleißheim, Garching, Ismaning, Unterföhring,
    // Aschheim, Feldkirchen, Haar, Putzbrunn, Neubiberg, Unterhaching, Perlacher Forst, Grünwald, Pullach, Forstenrieder
    // Park, Neuried, Planegg, Gräfelfing, Germering, Puchheim, Gröbenzell, Olching. The Allianz Arena, ~1 km inside the
    // city's northern edge, is clear of the faded edge with them
    outline: {
      relations: [62428, 934461, 30973, 30971, 2168245, 2168251, 2168238, 2168242, 543186, 56350, 2168248, 497335, 929703,
        415806, 415807, 944960, 306684, 318693, 2168243, 933480, 933481, 933494, 933493],
    },
  },
  cities: {
    munich: { title: "Munich", center: [48.1420, 11.5800], widthM: 4500 },
  },
  site: {
    painted: false,
    madeBy: { slug: "anthony-simon", name: "Anthony Simon" },
    sources: [OSM, { text: "Bayerische Vermessungsverwaltung – www.geodaten.bayern.de, CC BY 4.0 (verändert)", href: "https://www.geodaten.bayern.de" }, DEM],
    credits: [
      // CC BY 4.0: the wording the Bayerische Vermessungsverwaltung asks for, the licence, the change notice
      `Bayerische Vermessungsverwaltung – <a href="https://www.geodaten.bayern.de">www.geodaten.bayern.de</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (verändert)`,
    ],
  },
});
