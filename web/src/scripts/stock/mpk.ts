/** Rolling stock "mpk": Kraków (MPK trams, Polish regional and long-distance trains). */
import { GLASS, LIGHT, type Add, type Livery, type RGB, type StockLine } from "./types.ts";

// Kraków. MPK's navy and silver: the low-floor Pesa Krakowiak (42 m, 4 sections) and Stadler Lajkonik and Bombardier
// NGT6 (26–33 m), the older pairs of Konstal 105Na; regional EMUs white with a navy skirt, long-distance coaches
// grey with a navy band (approximations of the liveries, not exact)
const MPK: RGB = [28, 44, 96], SILVER: RGB = [196, 200, 206], KM: RGB = [236, 236, 234];
const KRAKOWIAK: Livery = { body: MPK, roof: SILVER, bands: [[0.25, 0.65, [62, 66, 74]], [0.9, 2.45, GLASS], [2.45, 2.75, SILVER]] };
const NGT6: Livery = { body: MPK, roof: SILVER, bands: [[0.8, 0.95, SILVER], [1.0, 2.4, GLASS]] };
const N105: Livery = { body: MPK, roof: [184, 186, 190], bands: [[0.9, 1.05, SILVER], [1.1, 2.2, GLASS]] };
const PL_EMU: Livery = { body: KM, roof: LIGHT, bands: [[0.3, 1.0, MPK], [1.4, 2.35, GLASS]] };
const PL_LOCO: Livery = { body: [176, 180, 186], roof: [150, 152, 158], bands: [[0.3, 0.8, [60, 62, 68]], [1.0, 1.2, MPK], [2.7, 3.3, GLASS]] };
const PL_COACH: Livery = { body: [196, 200, 206], roof: [170, 174, 180], bands: [[0.5, 0.95, MPK], [1.55, 2.4, GLASS]] };

/** Kraków's stock: kind 4 MPK street trams, mainline trains as Polish regional EMUs and long-distance coaches */
export default function consist(line: StockLine, rand: () => number, add: Add) {
  if (line.k === 4) {
    const r = rand();
    if (r < 0.4) for (const len of [11.6, 9.4, 9.4, 11.6]) add(1, { len, wid: 2.4, hei: 3.4, liv: KRAKOWIAK }, 0.02); // Krakowiak
    else if (r < 0.8) for (const len of [9.6, 7.0, 9.6]) add(1, { len, wid: 2.4, hei: 3.3, liv: NGT6 }, 0.02); // NGT6 / Lajkonik
    else add(2, { len: 13.5, wid: 2.4, hei: 3.1, liv: N105 }, 0.9); // two Konstal 105Na
  } else if (line.k === 3) {
    add(1, { len: 19.5, wid: 2.95, hei: 4.2, liv: PL_LOCO }, 1);
    add(5 + Math.floor(rand() * 3), { len: 26.4, wid: 2.85, hei: 3.9, liv: PL_COACH }, 0.8);
  } else { // regional EMU, one or two units
    const units = rand() < 0.35 ? 2 : 1;
    for (let u = 0; u < units; u++) add(3, { len: 18.5, wid: 2.85, hei: 4, liv: PL_EMU }, 0.5);
  }
}
