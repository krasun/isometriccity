/**
 * Rolling stock of the animated trains (trains.ts): what a region's `rail.stock` names. One module per stock in this
 * folder (its liveries and which cars run on a line), listed once in index.ts; without one, a region's trains run in
 * Stuttgart's SSB and DB looks (trains.ts).
 */
export type RGB = [number, number, number];
/** body colour, roof colour, bands on the sides and ends: [from, to] height (m) and colour */
export interface Livery { body: RGB; roof: RGB; bands: Array<[number, number, RGB]> }
/** `tilt`: the body follows the track's grade (a funicular car on its incline); otherwise it stands level */
export interface Car { len: number; wid: number; hei: number; liv: Livery; gap: number; tilt?: boolean }
/** a line as a stock sees it: its kind (export.ts exportTrains) and its ref */
export type StockLine = { k: number; ref: string };
/** add `n` cars `c`, `gap` metres apart */
export type Add = (n: number, c: Omit<Car, "gap">, gap: number) => void;
/** The cars of one train of a line: called once per train, `rand` seeded per train. */
export type Consist = (line: StockLine, rand: () => number, add: Add) => void;

export const RED: RGB = [206, 32, 38], LIGHT: RGB = [208, 210, 214], GLASS: RGB = [34, 40, 52], WHITE: RGB = [236, 237, 236];
/** ICE (DB's white with the red band): runs in more than one region */
export const ICE: Livery = { body: [242, 242, 242], roof: [214, 216, 220], bands: [[0.9, 1.15, RED], [1.55, 2.4, GLASS]] };
