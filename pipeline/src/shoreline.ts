import type { P2 } from "./landmarks/shapes.ts";
import { inside, segDist } from "./townprops.ts";

type Feature = { k: string; r?: P2[][]; l?: P2[]; w?: number };

/** True for points on the sea or on a pier or pontoon (their strip and 1 m either side). */
export function overWater(feats: Feature[]): (p: P2) => boolean {
  const sea = feats.filter((f) => f.k === "sea" && f.r).map((f) => f.r!);
  const piers = feats.filter((f) => f.k === "pier" && f.l);
  const onSea = (p: P2) => sea.some((rs) => rs.filter((r) => inside(p, r)).length % 2 === 1);
  const onPier = (p: P2) => piers.some((f) => f.l!.some((b, i) => i > 0 && segDist(p, f.l![i - 1], b) < (f.w ?? 4) / 2 + 1));
  return (p) => onSea(p) || onPier(p);
}
