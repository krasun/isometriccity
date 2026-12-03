/**
 * LGL Baden-Württemberg open data (lgl.ts): LoD2 buildings, nDOM1 tree crowns, DGM1 terrain; ALKIS parcels (alkis.ts)
 * and FIONA farm fields (fiona.ts) for the presets gardens and crops.
 */
import { defineSource } from "../source.ts";

export default defineSource({
  id: "lgl",
  attribution: "Datenquelle: LGL, www.lgl-bw.de, dl-de/by-2-0 (LoD2, DGM1, nDOM1, ALKIS; verändert) · Datengrundlage: MLR (2025), dl-de/by-2-0 (FIONA; verändert)",
  lod2: true,
  survey: "lgl",
  dgm: true,
  fountains: true,
  gardens: true,
  crops: true,
});
