/** Rolling stock "tbilisi": the metro, Georgian Railway trains, the Mtatsminda funicular. */
import { GLASS, WHITE, type Add, type Livery, type RGB, type StockLine } from "./types.ts";

// Tbilisi. Metro 81-717M (light grey, red lines at the waist and under the roof); Georgian Railway: the Stadler KISS
// (white, red band between the decks, grey roof), the 4E10 locomotive (dark red over grey) with coaches whose white
// and red is assumed; the funicular (red frame, black glass)
const METRO_GREY: RGB = [222, 221, 220], GE_RED: RGB = [200, 34, 44], BLACK: RGB = [26, 28, 32];
const M81717: Livery = { body: METRO_GREY, roof: [186, 187, 190], bands: [[0.95, 1.15, GE_RED], [1.5, 2.4, GLASS], [2.95, 3.2, GE_RED]] };
const KISS: Livery = { body: WHITE, roof: [150, 153, 158], bands: [[0.75, 1.5, GLASS], [1.95, 2.45, GE_RED], [2.75, 3.5, GLASS]] };
const E4E10: Livery = { body: [126, 40, 50], roof: [132, 128, 128], bands: [[0.3, 1.4, [118, 122, 134]], [2.4, 3.1, GLASS]] };
const GR_COACH: Livery = { body: WHITE, roof: [168, 170, 174], bands: [[0.5, 1.1, GE_RED], [1.55, 2.4, GLASS]] };
const FUNICULAR: Livery = { body: GE_RED, roof: [60, 62, 68], bands: [[0.5, 2.7, BLACK]] };

/** Tbilisi's stock: kind 0 metro, 6 funicular cars, mainline trains (801–804 to Batumi: KISS) */
export default function consist(line: StockLine, _rand: () => number, add: Add) {
  if (line.k === 0) add(4, { len: 19, wid: 2.7, hei: 3.65, liv: M81717 }, 0.6);
  else if (line.k === 6) add(1, { len: 11, wid: 2.4, hei: 3.2, liv: FUNICULAR, tilt: true }, 0);
  else if (/^80\d$/.test(line.ref)) add(4, { len: 25, wid: 2.9, hei: 4.6, liv: KISS }, 0.6);
  else {
    add(1, { len: 19, wid: 2.95, hei: 4.2, liv: E4E10 }, 1);
    add(5, { len: 24.5, wid: 2.9, hei: 4, liv: GR_COACH }, 0.8);
  }
}
