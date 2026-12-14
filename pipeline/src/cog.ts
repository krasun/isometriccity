/**
 * Minimal Cloud-Optimized GeoTIFF reader: one window of the full-resolution image over HTTP range requests.
 * Enough for Sentinel-2 L2A (uint16, deflate, predictor 2) and ESA WorldCover (uint8, deflate): little-endian
 * classic TIFF, tiled, one sample per pixel, north-up with ModelPixelScale + ModelTiepoint.
 */
import { inflateSync } from "node:zlib";

/** A north-up raster window: (x0, y0) is the top-left corner in the file's CRS, row 0 = north. */
export interface Raster { x0: number; y0: number; dx: number; dy: number; w: number; h: number; v: Float32Array }

interface Cog { url: string; w: number; h: number; tw: number; th: number; bits: number; predictor: number; offsets: number[]; counts: number[]; x0: number; y0: number; dx: number; dy: number }

const UA = { "User-Agent": "isometric-world/0.3 (open-data isometric map)" };

async function range(url: string, start: number, end: number): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { headers: { ...UA, Range: `bytes=${start}-${end - 1}` } }).catch((e: Error) => e);
    if (!(r instanceof Error) && (r.status === 206 || r.status === 200)) return Buffer.from(await r.arrayBuffer());
    if (attempt === 5) throw new Error(`cog ${url} [${start}, ${end}): ${r instanceof Error ? r.message : r.status}`);
    await new Promise((res) => setTimeout(res, 2000 * attempt));
  }
}

export async function openCog(url: string): Promise<Cog> {
  let head = await range(url, 0, 1 << 16);
  if (head.toString("latin1", 0, 4) !== "II*\0") throw new Error(`cog ${url}: not a little-endian classic TIFF`);
  const need = async (end: number) => { if (end > head.length) head = Buffer.concat([head, await range(url, head.length, end + (1 << 16))]); };
  const ifd = head.readUInt32LE(4);
  await need(ifd + 2);
  const n = head.readUInt16LE(ifd);
  await need(ifd + 2 + n * 12);
  const SIZE: Record<number, number> = { 3: 2, 4: 4, 12: 8 };
  const tags = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12, tag = head.readUInt16LE(e), type = head.readUInt16LE(e + 2), count = head.readUInt32LE(e + 4), size = SIZE[type];
    if (!size) continue; // ASCII and other tags are not needed
    const at = count * size <= 4 ? e + 8 : head.readUInt32LE(e + 8);
    await need(at + count * size);
    const read = (o: number) => type === 3 ? head.readUInt16LE(o) : type === 4 ? head.readUInt32LE(o) : head.readDoubleLE(o);
    tags.set(tag, Array.from({ length: count }, (_, k) => read(at + k * size)));
  }
  const one = (t: number, d?: number) => tags.get(t)?.[0] ?? d ?? (() => { throw new Error(`cog ${url}: tag ${t} missing`); })();
  const compression = one(259, 1);
  if (![1, 8, 32946].includes(compression)) throw new Error(`cog ${url}: compression ${compression} not supported`);
  if (one(277, 1) !== 1) throw new Error(`cog ${url}: one sample per pixel expected`);
  const [dx, dy] = tags.get(33550)!, tie = tags.get(33922)!;
  return {
    url, w: one(256), h: one(257), tw: one(322), th: one(323), bits: one(258), predictor: one(317, 1),
    offsets: tags.get(324)!, counts: tags.get(325)!, x0: tie[3] - tie[0] * dx, y0: tie[4] + tie[1] * dy, dx, dy,
  };
}

function decodeTile(c: Cog, raw: Buffer): Float32Array {
  const buf = raw.length ? inflateSync(raw) : Buffer.alloc(c.tw * c.th * (c.bits / 8));
  const px = c.tw * c.th, out = new Float32Array(px);
  if (c.bits === 16) { const v = new Uint16Array(buf.buffer, buf.byteOffset, px); for (let i = 0; i < px; i++) out[i] = v[i]; }
  else if (c.bits === 8) for (let i = 0; i < px; i++) out[i] = buf[i];
  else throw new Error(`cog ${c.url}: ${c.bits}-bit samples not supported`);
  if (c.predictor === 2) { // horizontal differencing, wrapping like the integer type
    const mod = 2 ** c.bits;
    for (let y = 0; y < c.th; y++) for (let x = 1; x < c.tw; x++) out[y * c.tw + x] = (out[y * c.tw + x] + out[y * c.tw + x - 1]) % mod;
  }
  return out;
}

/** Pixels covering [X0, X1] × [Y0, Y1] in the file's CRS (Y up), clamped to the image. */
export async function readWindow(c: Cog, [X0, Y0, X1, Y1]: number[]): Promise<Raster> {
  const c0 = Math.max(0, Math.floor((X0 - c.x0) / c.dx)), c1 = Math.min(c.w, Math.ceil((X1 - c.x0) / c.dx));
  const r0 = Math.max(0, Math.floor((c.y0 - Y1) / c.dy)), r1 = Math.min(c.h, Math.ceil((c.y0 - Y0) / c.dy));
  const w = Math.max(0, c1 - c0), h = Math.max(0, r1 - r0), v = new Float32Array(w * h), across = Math.ceil(c.w / c.tw);
  for (let ty = Math.floor(r0 / c.th); h && ty <= Math.floor((r1 - 1) / c.th); ty++)
    for (let tx = Math.floor(c0 / c.tw); w && tx <= Math.floor((c1 - 1) / c.tw); tx++) {
      const k = ty * across + tx, tile = decodeTile(c, c.counts[k] ? await range(c.url, c.offsets[k], c.offsets[k] + c.counts[k]) : Buffer.alloc(0));
      for (let y = Math.max(r0, ty * c.th); y < Math.min(r1, (ty + 1) * c.th); y++)
        for (let x = Math.max(c0, tx * c.tw); x < Math.min(c1, (tx + 1) * c.tw); x++)
          v[(y - r0) * w + x - c0] = tile[(y - ty * c.th) * c.tw + x - tx * c.tw];
    }
  return { x0: c.x0 + c0 * c.dx, y0: c.y0 - r0 * c.dy, dx: c.dx, dy: c.dy, w, h, v };
}

/** Bilinear sample at (X, Y) between pixel centres; NaN outside or where a corner is NaN. */
export function bilinear(r: Raster, X: number, Y: number): number {
  const fx = (X - r.x0) / r.dx - 0.5, fy = (r.y0 - Y) / r.dy - 0.5, ix = Math.floor(fx), iy = Math.floor(fy);
  const cx = Math.max(0, Math.min(r.w - 2, ix)), cy = Math.max(0, Math.min(r.h - 2, iy));
  if (r.w < 2 || r.h < 2 || fx < -0.5 || fy < -0.5 || fx > r.w - 0.5 || fy > r.h - 0.5) return NaN;
  const ax = Math.max(0, Math.min(1, fx - cx)), ay = Math.max(0, Math.min(1, fy - cy)), k = cy * r.w + cx;
  return (r.v[k] * (1 - ax) + r.v[k + 1] * ax) * (1 - ay) + (r.v[k + r.w] * (1 - ax) + r.v[k + r.w + 1] * ax) * ay;
}

/** Nearest pixel at (X, Y); NaN outside. */
export function nearest(r: Raster, X: number, Y: number): number {
  const ix = Math.floor((X - r.x0) / r.dx), iy = Math.floor((r.y0 - Y) / r.dy);
  return ix < 0 || iy < 0 || ix >= r.w || iy >= r.h ? NaN : r.v[iy * r.w + ix];
}

export function saveRaster(file: string, r: Raster, write: (f: string, d: string | Buffer) => void) {
  write(`${file}.json`, JSON.stringify({ x0: r.x0, y0: r.y0, dx: r.dx, dy: r.dy, w: r.w, h: r.h }));
  write(file, Buffer.from(r.v.buffer, r.v.byteOffset, r.v.byteLength));
}

export function loadRaster(file: string, read: (f: string) => Buffer): Raster {
  const b = read(file);
  return { ...JSON.parse(read(`${file}.json`).toString("utf8")), v: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
}
