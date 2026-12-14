/**
 * The foreground mask from the render's height pass, for regions whose renderer doesn't write one (every region
 * without `life.foreground`; export.ts exportForeground). The same test as the renderer's mask (page/renderer.ts
 * fgMaterial): a pixel is foreground where the visible surface stands at least 2.5 m above the terrain under it
 * (tree crowns, walls and roofs over a car's height). The height pass has one sample per 4 × 4 art px, so the mask is
 * made at that size and smoothed up to the tile's (edges ~4 px soft). Bridge decks are cut out by the caller (cars
 * drive on them). Needs no re-render: the height pass and the terrain grid are kept for every area.
 */
import sharp from "sharp";
import { CAMERA, axes } from "./camera.ts";
import { readHeights } from "./heights.ts";

const EARTH_R = 6371000;
/** what stands this much over the terrain covers a car (the renderer's mask: step(2.5, z - terrain)) */
const OVER = 2.5;

/**
 * Mask of render tile (tx, ty), `size`² one channel (255 foreground; default CAMERA.tile, the size of the tile's
 * art pixels). `terrainU` is the ground's ENU up at (e, n) (null outside the terrain grids: not foreground). `decks`
 * (optional, an SVG of the tile): where it is opaque the mask is cleared.
 */
export async function heightMask(heightFile: string, tx: number, ty: number, terrainU: (e: number, n: number) => number | null, decks?: Buffer | null, size: number = CAMERA.tile) {
  const T = CAMERA.tile, m = CAMERA.mpp, h = await readHeights(heightFile);
  const S = Math.round(Math.sqrt(h.length)), k = T / S;
  const { right: r, up: v } = axes();
  const det = r[0] * v[1] - r[1] * v[0];
  const small = Buffer.alloc(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const hh = h[j * S + i];
    if (Number.isNaN(hh)) continue;
    // the art pixel and its surface height -> ENU (enuToPixel inverted at a known up; the height pass stores the
    // ellipsoid height, camera.ts enuHeight: up = h - (e² + n²) / 2R, a few steps to settle the curvature)
    const X = (tx * T + (i + 0.5) * k) * m, Y = -(ty * T + (j + 0.5) * k) * m;
    let z = hh, e = 0, n = 0;
    for (let it = 0; it < 3; it++) {
      const a = X - z * r[2], b = Y - z * v[2];
      e = (a * v[1] - r[1] * b) / det; n = (r[0] * b - a * v[0]) / det;
      z = hh - (e * e + n * n) / (2 * EARTH_R);
    }
    const t = terrainU(e, n);
    if (t !== null && z - t >= OVER) small[j * S + i] = 255;
  }
  const mask = await sharp(small, { raw: { width: S, height: S, channels: 1 } }).resize(size, size, { kernel: "linear" }).extractChannel(0).raw().toBuffer();
  if (decks) {
    const a = await sharp(decks).resize(size, size).ensureAlpha().extractChannel(3).raw().toBuffer();
    for (let p = 0; p < mask.length; p++) if (a[p]) mask[p] = Math.round((mask[p] * (255 - a[p])) / 255);
  }
  return mask;
}
