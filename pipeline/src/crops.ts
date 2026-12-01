/** Crops of the farm fields (preset crops): FIONA Nutzungscodes (fiona.ts) to what a field shows in mid-July.
 *  No node imports: the ground page (page/crops.ts) bundles it. */
/** What a field shows in mid-July (the map's season), by Nutzungscode: index into CROPS. */
export const CROPS = ["cereal", "stubble", "maize", "beet", "potato", "vegetables", "ley", "meadow", "vines", "orchard",
  "asparagus", "berries", "fallow", "turf", "tall", "legumes", "bare"] as const;
export type Crop = (typeof CROPS)[number];
const C = (c: Crop) => CROPS.indexOf(c);
export function cropOf(code: string): number {
  const n = Number(code);
  // winter barley, rapeseed, peas, early potatoes and the like come off the field by early July: stubble
  if ([131, 311, 210, 212, 601].includes(n)) return C("stubble");
  if (n >= 110 && n < 200) return C("cereal"); // wheat, spelt, durum, rye, triticale, oats, summer barley, mixtures
  if ([171, 172, 411].includes(n)) return C("maize");
  if ([603, 604, 639].includes(n)) return C("beet");
  if ([602, 606, 607].includes(n)) return C("potato");
  if (n === 860) return C("asparagus");
  if (n === 707 || n === 827 || n === 851) return C("berries");
  if (n === 702) return C("turf");
  if ([320, 801, 802, 852, 701].includes(n)) return C("tall"); // sunflowers, energy crops, silphie, miscanthus, hemp
  if (n >= 600 && n < 800) return C("vegetables"); // beds of cabbage, lettuce, carrots, leeks, herbs, flowers
  if (n >= 200 && n < 400) return C("legumes"); // beans, soy, lupins, oil crops still green
  if (n >= 420 && n < 440) return C("ley"); // clover, lucerne, grass leys
  if ((n >= 440 && n < 500) && n !== 481) return C("meadow");
  if (n === 20 || n === 21) return C("meadow");
  if (n === 843 || n === 848) return C("vines");
  if (n === 844 || n === 49) return C("bare"); // cleared vineyard or orchard, waiting for replanting
  if ((n >= 820 && n < 840) || n === 481) return C("orchard");
  if ((n >= 560 && n < 600) || n === 915 || n === 777 || n === 917) return C("fallow");
  if (n >= 990) return C("bare"); // stores of straw, fodder or dung
  return C("ley");
}
