/**
 * Campania (Italy): Agenzia delle Entrate cadastre footprints (and the OSM outlines it lacks) with roofs fitted to the
 * MASE PST LiDAR surface model (fitroof.ts), tree crowns from DSM − DTM, PST and CTR 2020 terrain (campania.ts).
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "campania",
  attribution: "Agenzia delle Entrate, cartografia catastale; MASE, Piano Straordinario di Telerilevamento (LiDAR); Regione Campania, CTR 2020 (CC BY 4.0)",
  lod2: true,
  dgm: true,
});
