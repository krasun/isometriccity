/** City of Zagreb ZG3D 2022: one Shapefile per district (zg3d.ts). */
import { downloadZg3d } from "../zg3d.ts";

export async function fetchSource() {
  await downloadZg3d();
}
