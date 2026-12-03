/** Brussels: Bruxelles Mobilité's street-tree inventory (bxl.ts) and the UrbIS 3D release (urbis.ts). */
import { downloadBxlTrees } from "../bxl.ts";
import { downloadUrbis3d } from "../urbis.ts";

export async function fetchSource() {
  await downloadBxlTrees();
  await downloadUrbis3d();
}
