/** Brussels: the map (camera, borders, data sources, life on it), its cities and its credits. Its areas: areas.ts. */
import { DEM, OSM, defineRegion } from "../../pipeline/src/region.ts";

export default defineRegion({
  id: "brussels",
  region: {
    title: "Brussels",
    origin: { lat: 50.846725, lon: 4.352551, h: 0 }, // Grand-Place (centre of OSM way 3517898)
    // ENE: the Pentagon's main axes run ~20–35° (Rue Royale 19°, the central boulevards 33°) and ~108° (Rue de la Loi),
    // so 70° shows two façades of every block; the upper town and the eastern communes rise behind the centre, the
    // Senne valley and the canal lie in front
    headingDeg: 70,
    country: "Belgium",
    // the 19 communes of the Brussels-Capital Region (OSM admin_level 8, bilingual names as tagged)
    municipalities: [
      "Bruxelles - Brussel", "Anderlecht", "Auderghem - Oudergem", "Berchem-Sainte-Agathe - Sint-Agatha-Berchem",
      "Etterbeek", "Evere", "Forest - Vorst", "Ganshoren", "Ixelles - Elsene", "Jette", "Koekelberg",
      "Molenbeek-Saint-Jean - Sint-Jans-Molenbeek", "Saint-Gilles - Sint-Gillis",
      "Saint-Josse-ten-Noode - Sint-Joost-ten-Node", "Schaerbeek - Schaarbeek", "Uccle - Ukkel",
      "Watermael-Boitsfort - Watermaal-Bosvoorde", "Woluwe-Saint-Lambert - Sint-Lambrechts-Woluwe",
      "Woluwe-Saint-Pierre - Sint-Pieters-Woluwe",
    ],
    boundariesFrom: "extract", // every commune lies well inside the Belgium extract
    credits: [
      "Map data © OpenStreetMap contributors · Buildings: UrbIS 3D, Paradigm (CC0) · Street trees: Bruxelles Mobilité (CC0)",
      "Terrain: Copernicus DEM © DLR, Airbus DS",
    ],
    sources: "bxl", // UrbIS 3D buildings (urbis.ts), Bruxelles Mobilité's street trees (bxl.ts), OSM for the rest
    // STIB's trams (route=tram, every ~8 min) and metro (lines 1, 2, 5, 6) and SNCB's trains (trains.ts stibConsist):
    // the S and IC lines every 30 min, the numbered P trains, Eurostar, ICE and the night train as single trains
    rail: { stock: "stib", tramInterval: 8, mainline: { line: "^(S\\d+|IC-\\d+[a-z]?)$", every: 30, single: 240 } },
    osmExtract: "https://download.geofabrik.de/europe/belgium-latest.osm.pbf",
    geoidM: 45.41, // EGM2008 at the Grand-Place (PROJ cs2cs EPSG:4326+3855 -> 4979: 45.406 m)
    groundH: 65, // lower town ~20 m a.s.l. + geoid (the upper town ~70 m, the south-east ~120 m)
    // heightBase unset: the height pass's -100…555 m ellipsoid holds the Senne (~58 m), the Forêt de Soignes (~170 m)
    // and the towers (Tour du Midi, 150 m over ~65 m)
    // OSM buildings (roofs from roof:shape, else the town houses gabled; heights from height/building:levels) and
    // crowns from land cover
    look: "styled",
    style: "brussels", // Stuttgart's look with pitched slate and tile roofs and Brussels walls (styles.ts)
    // the Brussels-Capital Region (OSM relation 54094, admin_level 4): the union of its 19 communes
    outline: { relations: [54094] },
  },
  cities: {
    brussels: { title: "Brussels", center: [50.8467, 4.3525], widthM: 2000 },
  },
  site: {
    painted: false,
    madeBy: { slug: "vassilios-zalimidis", name: "Vassilios Zalimidis" },
    sources: [
      OSM,
      { text: "Buildings: UrbIS 3D, Paradigm (CC0)", href: "https://datastore.brussels/web/data/dataset/e9ec2aa4-cffd-11ee-bccc-00090ffe0001" },
      { text: "Street trees: Bruxelles Mobilité (CC0)", href: "https://data.mobility.brussels/fr/info/trees/" },
      DEM,
    ],
    credits: [
      // UrbIS 3D and the street-tree inventory are CC0: credited although they ask for nothing
      `Buildings: <a href="https://datastore.brussels/web/data/dataset/e9ec2aa4-cffd-11ee-bccc-00090ffe0001">UrbIS 3D, Paradigm</a> (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>)`,
      `Street trees: <a href="https://data.mobility.brussels/fr/info/trees/">Bruxelles Mobilité</a> (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>)`,
    ],
  },
});
