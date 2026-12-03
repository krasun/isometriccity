/** Rolling stock "zet": Zagreb (ZET trams, the Uspinjača, HŽPP trains). */
import { GLASS, LIGHT, WHITE, type Add, type Livery, type RGB, type StockLine } from "./types.ts";

// Zagreb. ZET blue: the low-floor TMK 2200 (blue, white waist stripe, grey skirt and roof equipment), the older
// ČKD T4 + B4 sets (blue with cream window surrounds and roofs), the Uspinjača cars (blue, cream window band);
// HŽPP: white EMUs with a blue skirt, blue locomotives, white coaches with a blue band
const ZET: RGB = [22, 82, 164], CREAM: RGB = [232, 222, 192], HZ: RGB = [26, 64, 140];
const TMK2200: Livery = { body: ZET, roof: [204, 208, 214], bands: [[0.22, 0.6, [74, 78, 86]], [0.78, 0.92, WHITE], [1.0, 2.4, GLASS]] };
const T4: Livery = { body: ZET, roof: [206, 200, 182], bands: [[0.95, 1.1, CREAM], [1.1, 2.15, GLASS], [2.15, 2.9, CREAM]] };
const USPINJACA: Livery = { body: ZET, roof: [190, 194, 200], bands: [[1.0, 1.2, CREAM], [1.2, 2.2, GLASS]] };
const HZ_EMU: Livery = { body: WHITE, roof: LIGHT, bands: [[0.3, 1.05, HZ], [1.4, 2.35, GLASS]] };
const HZ_LOCO: Livery = { body: HZ, roof: [150, 152, 158], bands: [[0.3, 0.8, [60, 62, 68]], [1.0, 1.15, WHITE], [2.7, 3.3, GLASS]] };
const HZ_COACH: Livery = { body: WHITE, roof: [196, 198, 202], bands: [[0.5, 0.95, HZ], [1.55, 2.4, GLASS]] };
/** Zagreb's stock: kind 4 street trams, 5 funicular cars, mainline trains in HŽPP colours */
export default function consist(line: StockLine, rand: () => number, add: Add) {
  if (line.k === 4) {
    if (rand() < 0.7) { // TMK 2200: 32 m in 5 sections (3 on bogies, 2 suspended between them), articulated
      for (const len of [7.4, 5.4, 6.4, 5.4, 7.4]) add(1, { len, wid: 2.3, hei: 3.4, liv: TMK2200 }, 0.02);
    } else add(2, { len: 14.6, wid: 2.5, hei: 3.1, liv: T4 }, 0.9); // ČKD T4YU motor car + B4YU trailer
  } else if (line.k === 5) add(1, { len: 6.5, wid: 2.2, hei: 3, liv: USPINJACA, tilt: true }, 0);
  else if (line.k === 3) {
    add(1, { len: 19.5, wid: 2.95, hei: 4.2, liv: HZ_LOCO }, 1);
    add(5 + Math.floor(rand() * 3), { len: 26.4, wid: 2.85, hei: 3.9, liv: HZ_COACH }, 0.8);
  } else { // Končar EMU, one or two units
    const units = rand() < 0.35 ? 2 : 1;
    for (let u = 0; u < units; u++) { add(3, { len: 18.5, wid: 2.85, hei: 4, liv: HZ_EMU }, 0.5); }
  }
}
