/**
 * Munich's hand-modelled landmarks (registries merged in landmarks.ts). Shapes come from published dimensions
 * (de.wikipedia "Olympiaturm"); no photos were used.
 */
import { CLAD, disc, lathe, type P2, type Piece, piece } from "./shapes.ts";

const CONCRETE = [0.84, 0.84, 0.82], LIGHT = [0.92, 0.92, 0.91], GLASS = [0.2, 0.24, 0.29], STEEL = [0.7, 0.71, 0.72];

/**
 * Olympiaturm (1965–68), 291.28 m. Slip-formed concrete shaft 16.50 m wide at the foot, tapering to 8.60 m at 145 m;
 * concrete to 248 m. Two heads: the Postkorb (telecoms, 21.10 m wide, four storeys between 147.25 and 167.70 m, with
 * three antenna platforms reaching 3.60 m out, 7.90 m apart) and the Aussichtskorb (28.30 m wide, five storeys: plant
 * floor 178 m, revolving restaurant 182 m, enclosed observation deck 185 m, open platform 189 m, top platform 192 m,
 * reached by two outside stairs). Not published, chosen to look right: the bowl under the upper head, the stem's width
 * above it (6.4 → 3.6 m) and the antenna's colours (grey steel, the 2005 GFK top white). `base` is the ground at the foot.
 */
function olympiaturm(c: P2, base: number): Piece[] {
  const N = 40, top = 291.28;
  const shaft = piece(c, base, 8.25, 248, { roof: CONCRETE, wall: CONCRETE, style: CLAD });
  lathe(shaft, c, [[0, 8.25], [145, 4.3], [172, 4.3]], N);
  lathe(shaft, c, [[192, 3.2], [248, 1.8]], N); // the stem above the heads
  disc(shaft, c, 248, 1.8, 1.2, N);
  // Postkorb: a closed drum, the three antenna platforms round it
  const post = piece(c, base, 14.15, 167.7, { roof: CONCRETE, wall: CONCRETE, style: CLAD });
  disc(post, c, 147.25, 10.55, 4.3, N);
  lathe(post, c, [[147.25, 10.55], [167.7, 10.55]], N);
  disc(post, c, 167.7, 10.55, 4.3, N);
  const decks = piece(c, base, 14.15, 167.7, { roof: LIGHT, wall: LIGHT, style: CLAD });
  for (const z of [150.0, 157.9, 165.8]) {
    lathe(decks, c, [[z, 14.15], [z + 0.6, 14.15]], N);
    disc(decks, c, z + 0.6, 14.15, 10.55, N);
  }
  // Aussichtskorb: a bowl from the shaft out to 14.15 m, the plant floor, two glazed storeys, the open platforms
  const R = 14.15, Ri = 11;
  const bowl = piece(c, base, R, 192, { roof: CONCRETE, wall: CONCRETE, style: CLAD });
  lathe(bowl, c, [[172, 4.3], [178, R], [181.5, R]], N);
  const glass = piece(c, base, R, 189, { roof: GLASS, wall: GLASS, style: CLAD });
  lathe(glass, c, [[181.5, R], [184.7, R]], N);
  lathe(glass, c, [[185.3, R], [188.6, R]], N);
  const trim = piece(c, base, R + 0.25, 193.1, { roof: LIGHT, wall: LIGHT, style: CLAD });
  lathe(trim, c, [[184.7, R + 0.25], [185.3, R + 0.25]], N); // slab edge between restaurant and deck
  lathe(trim, c, [[188.6, R], [189, R], [190.1, R]], N);      // the open platform's deck edge and railing
  disc(trim, c, 189, R, Ri, N);
  lathe(trim, c, [[192, Ri], [193.1, Ri]], N);                 // the top platform's railing
  const core = piece(c, base, Ri, 192, { roof: LIGHT, wall: GLASS, style: CLAD });
  lathe(core, c, [[189, Ri], [192, Ri]], N);
  disc(core, c, 192, Ri, 3.2, N);
  // antenna: steel to the 19.2 m GFK top
  const mast = piece(c, base, 1.2, top, { roof: STEEL, wall: STEEL, style: CLAD });
  lathe(mast, c, [[248, 1.2], [top - 19.2, 0.75]], 16);
  const gfk = piece(c, base, 0.75, top, { roof: LIGHT, wall: LIGHT, style: CLAD });
  lathe(gfk, c, [[top - 19.2, 0.75], [top, 0.45]], 16);
  disc(gfk, c, top, 0.45, 0, 16);
  return [shaft, post, decks, bowl, glass, trim, core, mast, gfk];
}

/** towers and monuments replaced as a whole: model at the centre of the OSM outline, standing on `base` */
export const TOWERS: Record<string, (c: P2, base: number) => Piece[]> = {
  Olympiaturm: olympiaturm,
};
