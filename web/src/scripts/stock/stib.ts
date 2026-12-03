/** Rolling stock "stib": Brussels (STIB trams and metro, SNCB trains, Eurostar, ICE). */
import { GLASS, ICE, LIGHT, WHITE, type Add, type Livery, type RGB, type StockLine } from "./types.ts";

// Brussels. STIB: the Bombardier Flexity Outlook trams T3000 (32 m, 5 sections) and T4000 (43 m, 7 sections) in silver
// grey with a dark skirt, the older PCC 7900 (articulated, 28 m) in cream yellow; the metro (lines 1, 2, 5, 6) as CAF
// M7 sets in silver (mostly in its tunnels). SNCB: white with a blue skirt and a dark window band, as the Desiro AM08
// (S trains), the AM96 (P and L trains) and the M6/M7 double-deck coaches behind an HLE 18 (IC trains); Eurostar
// navy, ICE white with its red band (approximations of the liveries, not exact)
const STIB: RGB = [178, 182, 188], STIB_DARK: RGB = [58, 62, 70], PCC: RGB = [232, 206, 128], SNCB: RGB = [24, 92, 170];
const T3000: Livery = { body: STIB, roof: [204, 206, 210], bands: [[0.22, 0.62, STIB_DARK], [0.9, 2.45, GLASS], [2.45, 2.7, WHITE]] };
const PCC7900: Livery = { body: PCC, roof: [200, 196, 184], bands: [[0.25, 0.7, [120, 112, 96]], [1.1, 2.2, GLASS]] };
const STIB_M7: Livery = { body: STIB, roof: [196, 198, 204], bands: [[0.3, 0.8, STIB_DARK], [1.05, 2.3, GLASS]] };
const SNCB_EMU: Livery = { body: WHITE, roof: LIGHT, bands: [[0.3, 1.0, SNCB], [1.4, 2.35, GLASS]] };
const SNCB_DD: Livery = { body: WHITE, roof: [196, 198, 202], bands: [[0.3, 0.75, SNCB], [1.05, 1.85, GLASS], [2.75, 3.55, GLASS]] };
const HLE18: Livery = { body: WHITE, roof: [150, 152, 158], bands: [[0.3, 1.0, SNCB], [1.0, 1.15, [244, 200, 16]], [2.7, 3.3, GLASS]] };
const EUROSTAR: Livery = { body: [28, 38, 82], roof: [176, 180, 188], bands: [[0.9, 1.1, [244, 200, 16]], [1.55, 2.35, GLASS]] };

/** Brussels' stock: kind 4 STIB trams, 0 the STIB metro, mainline trains in SNCB colours, Eurostar and ICE */
export default function consist(line: StockLine, rand: () => number, add: Add) {
  if (line.k === 4) {
    const r = rand();
    if (r < 0.45) for (const len of [7.6, 5.6, 6.0, 5.6, 7.6]) add(1, { len, wid: 2.3, hei: 3.4, liv: T3000 }, 0.02); // T3000
    else if (r < 0.8) for (const len of [7.6, 5.6, 6.0, 5.6, 6.0, 5.6, 7.6]) add(1, { len, wid: 2.3, hei: 3.4, liv: T3000 }, 0.02); // T4000
    else add(2, { len: 13.8, wid: 2.2, hei: 3.2, liv: PCC7900 }, 0.02); // PCC 7900, articulated
  } else if (line.k === 0) add(6, { len: 17.5, wid: 2.7, hei: 3.6, liv: STIB_M7 }, 0.5); // M7, 6 cars
  else if (/^ICE/i.test(line.ref)) add(8, { len: 25.5, wid: 2.95, hei: 3.85, liv: ICE }, 0.8);
  // Eurostar (ES, ex-Thalys; the Paris, London and Amsterdam trains carry 9xxx numbers): e320 / PBKA sets
  else if (/^(ES|EST|THA)\b|^9\d{3}$/i.test(line.ref)) add(8, { len: 24.5, wid: 2.9, hei: 3.9, liv: EUROSTAR }, 0.8);
  else if (line.k === 3) { // IC: HLE 18 + M6/M7 double-deck coaches
    add(1, { len: 19.6, wid: 2.95, hei: 4.2, liv: HLE18 }, 1);
    add(4 + Math.floor(rand() * 3), { len: 26.8, wid: 2.85, hei: 4.6, liv: SNCB_DD }, 0.8);
  } else { // S trains (AM08 Desiro), P and L trains (AM96): one or two units of 3 cars
    const units = rand() < 0.4 ? 2 : 1;
    for (let u = 0; u < units; u++) add(3, { len: 26.4, wid: 2.9, hei: 4, liv: SNCB_EMU }, 0.5);
  }
}
