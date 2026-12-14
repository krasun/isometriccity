/**
 * Clouds framing the map's edge (Region `effects.edgeClouds`, or `?edgeclouds` on any region): instead of fading into
 * the dark page, the map lies in a sea of cloud, thinning into fog and stray cumulus over its rim, as on a painted world map.
 *
 * Where the map ends: read from the region's coarsest tiles, which the viewer loads first anyway. Every pixel that is not
 * the page background they fade into is map; from that mask, a signed distance to the edge (metres, + on the map) goes
 * to the GPU as a texture. No new data, no export change.
 * The clouds: a WebGL2 fragment shader over the screen, at reduced resolution, drawn onto the overlay. Three layers, all
 * generated in ground metres (so they lie on the map's plane, foreshortened like it, and never repeat), back to front:
 *  - fog on the ground, opaque past the edge and over the map's dark rim, reaching onto it in wisps;
 *  - stratocumulus at ~300 m far out, hazy;
 *  - a bank of crisper cumulus at ~650 m on the edge, reaching onto the map, strays further in;
 *  - big heaps at ~1200 m over the sea of cloud;
 *  - thin streaks at ~2500 m, drawn out along the wind, over everything.
 * Cumulus: broad masses (domain-warped fractal noise) dressed with billows (inverted cellular noise), lit from the
 * upper left like the map, creases in a pale blue-grey, thin edges see-through, lower layers washed towards the fog.
 * Higher layers sit at their altitude (drawn up the screen by the camera's tilt) and pan a little faster than the
 * ground (subtle parallax). Both cloud layers cast their shade on the map. Without WebGL2: the fog alone.
 */

/** the haze the clouds float in: the page behind the map while they are on */
export const SKY = "#dfe4ed";
/** the colour the tiles fade into at the map's edge (export.ts BG) */
const BG = [14, 15, 18];
/** metres per art px */
const MPP = 0.25;
/** the cloud buffer: share of the screen's device px far out and zoomed in (sharper detail), and its longest side */
const RES = 0.5, RES_CLOSE = 0.75, MAXSIDE = 1600;
/** while the view stands still, the clouds (slow anyway) are redrawn at most this often (ms) */
const IDLE_MS = 33;

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

/** `tight` (effects.edgeClouds "tight"): the fog and the bank hug the edge, for a small map the default bank would bury. */
const frag = (tight: boolean) => `#version 300 es
precision highp float;
uniform vec2 uRes;       // buffer px
uniform float uScale;    // device px per buffer px
uniform float uK;        // device px per art px
uniform vec2 uT;         // device px = art px * uK + uT
uniform vec2 uCentre;    // the screen's centre (art px): parallax is about it
uniform mat2 uInv;       // art px -> ground metres (east, north)
uniform vec2 uUp;        // art px per metre of altitude
uniform vec4 uMask;      // the distance texture's top left and size (art px)
uniform sampler2D uSd;   // signed distance to the map's edge (km)
uniform vec2 uLight;     // towards the light, ground direction (unit)
uniform float uTime;
out vec4 o;

vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
// an octave fades to its mean once a pixel covers more than a quarter of its wavelength (lod: pixel size in p units)
float fade(float lod) { return 1. - smoothstep(.2, .5, lod); }
float fbm(vec2 p, float lod, int n) {
  float f = 0., a = .5, s = 0.;
  mat2 r = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 7; i++) { if (i >= n) break; f += a * mix(.5, vn(p), fade(lod)); s += a; p = r * p * 2.03 + 7.1; lod *= 2.03; a *= .5; }
  return f / s;
}
float worley(vec2 p) {
  vec2 i = floor(p), f = fract(p); float d = 1.5;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); d = min(d, length(g + hash2(i + g) - f)); }
  return d;
}
// round billows: inverted cellular noise, up to three sizes
float billows(vec2 p, float lod, int n) {
  float f = 0., a = .55, s = 0.;
  for (int i = 0; i < 3; i++) { if (i >= n) break; f += a * mix(.55, 1. - worley(p), fade(lod * .5)); s += a; p = p * 2.31 + 3.7; lod *= 2.31; a *= .6; }
  return f / s;
}
// a cloud field's height at p (layer units): warped broad masses with billows on them
float field(vec2 p, float lod, float puff, int n) {
  vec2 w = p + .45 * (vec2(vn(p * .6 + uTime * .004), vn(p * .6 + vec2(5.2, 1.3) - uTime * .004)) - .5);
  return fbm(w, lod, n + 1) + (billows(w * 2.2, lod * 2.2, n - 1) - .55) * puff * .7; // broad masses shape it, billows dress it
}
float sdAt(vec2 art) { return texture(uSd, (art - uMask.xy) / uMask.zw).r * 1000.; }

// a cloud layer: altitude (m), feature size (m), parallax (share), billows vs broad masses, crispness 0…1, wind (m/s);
// coverage: AMOUNT until the distance to the edge passes FROM, none from TO (+ on the map); with an inner rim,
// none further out than INFROM, full from INTO; SEED makes its banks and gaps its own
// haze: washed towards the fog (lower, further); streak: drawn out along the wind; opacity: at its thickest;
// strays: coverage everywhere else (stray clouds over the map); shadow: how dark its shade on the map (0: none, not computed)
struct Layer { float alt, size, par, puff, crisp; vec2 wind; float amount, from, to, inFrom, inTo, seed, haze, streak, opacity, strays, shadow; };

float coverage(Layer L, float sd, vec2 q) {
  float v = vn(q / 16000. + L.seed) * .65 + vn(q / 6000. + L.seed * 2.7) * .35; // banks and gaps
  return max(L.amount * (1. - smoothstep(L.from, L.to, sd)) * smoothstep(L.inFrom, L.inTo, sd), L.strays) * (.45 + 1.1 * v);
}
// where a layer has no coverage at all, it is skipped (most of the screen for most layers)
bool none(Layer L, float sd) { return L.strays <= 0. && (sd >= L.to || sd <= L.inFrom); }
float threshold(float cov) { return mix(.7, .36, clamp(cov, 0., 1.)); }

// one cloud layer over this pixel: premultiplied colour; shade: its density where it shadows the ground under the pixel
vec4 layer(vec2 art, float mpp, Layer L, float onMap, out float shade) {
  shade = 0.;
  // the ground's shadow: the cloud up-light of the ground under this pixel, coarse
  float lod = mpp / L.size;
  if (L.shadow > 0. && onMap > .01) {
    vec2 os = uLight * L.alt * 1.1, qs = uInv * art + os;
    float sds = sdAt(art + inverse(uInv) * os);
    if (!none(L, sds)) {
      float ts = threshold(coverage(L, sds, qs));
      shade = smoothstep(ts, ts + .25, field((qs - L.wind * uTime) / L.size, lod, L.puff, 2)) * L.shadow;
    }
  }
  vec2 a = uCentre + (art - uCentre) / (1. + L.par);
  vec2 g = a - uUp * L.alt;                       // the ground under the cloud
  vec2 q = uInv * g;                              // metres
  vec2 p = (q - L.wind * uTime) / L.size, wd = normalize(L.wind);
  if (L.streak > 0.) p = vec2(dot(p, wd) * (1. - L.streak), dot(p, vec2(-wd.y, wd.x)));
  float sd = sdAt(g);
  if (none(L, sd)) return vec4(0.);
  float t = threshold(coverage(L, sd, q));
  // octaves down to a few px (capped: cost), edges a little firmer close up
  float w = mix(.22, .1, L.crisp) * mix(1., .6, smoothstep(.004, .0004, lod));
  int n = clamp(int(log2(.45 / lod) / 1.02), 3, 6);
  float h = field(p, lod, L.puff, n);
  float dens = smoothstep(t, t + w, h), thick = clamp((h - t) / .3, 0., 1.);
  if (dens <= 0.) return vec4(0.);
  // light: denser towards the light is in shade
  // at three scales: the heap, the billow, and the finest detail on screen (so close up the relief stays sharp)
  // (the finest only zoomed in, where it shows)
  float ef = max(lod * 3., .004);
  float h1 = field(p + uLight * .05, lod, L.puff, n - 2), h2 = field(p + uLight * .13, lod, L.puff, 2);
  float occ = (h1 - h) * .9 + (h2 - h) * .5; // signed: facing the light brightens
  if (ef < .03) occ += (field(p + uLight * ef, lod, L.puff, n) - h) * (.05 / ef) * .45 * smoothstep(.03, .006, ef);
  float lit = clamp(.82 - occ * mix(2.6, 3.6, L.crisp) + thick * .2, .4, 1.);
  vec3 col = mix(mix(vec3(.74, .78, .86), vec3(1., 1., .99), lit), vec3(.875, .896, .929), L.haze);
  float al = dens * (mix(.5, .78, L.crisp) + mix(.5, .22, L.crisp) * thick) * L.opacity; // thin edges see-through
  return vec4(col * al, al);
}

void main() {
  vec2 dev = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uScale;
  vec2 art = (dev - uT) / uK;
  float mpp = uScale / uK * ${MPP.toFixed(3)};   // metres per buffer px
  vec2 q = uInv * art;
  float sd = sdAt(art);
  // fog on the ground: opaque over the dark rim, wisps a few hundred metres onto the map
  float fw = fbm(q / 2600. + 1.7, mpp / 2600., 4);
  float fog = max((1. - smoothstep(${tight ? "0., 400., sd + (fw - .5) * 400." : "80., 900., sd + (fw - .5) * 800."})) * (.85 + .15 * fw), 1. - smoothstep(100., 300., sd));
  vec4 c = vec4(vec3(.875, .896, .929) * fog, fog);
  const float NONE = -1e6;
  float sh1, sh2, sh3, sh4, onMap = 1. - fog;
  // a low deck of small cells far out; the bank on the edge, crisp, reaching onto the map; big heaps above the sea
  vec4 s = layer(art, mpp, Layer(300., 2400., .01, .62, 0., vec2(1.2, .45), .72, -2500., ${tight ? "100." : "300."}, NONE, NONE + 1., 3.1, .35, 0., 1., 0., 0.), onMap, sh1);
  vec4 e = layer(art, mpp, Layer(650., 2300., .022, .6, 1., vec2(1.6, .6), .95, ${tight ? "-400., 250." : "600., 2300."}, -5000., -2200., 11.3, .08, 0., 1., ${tight ? "0." : ".05"}, .26), onMap, sh2);
  vec4 u = layer(art, mpp, Layer(1200., 5200., .04, .5, .3, vec2(2., .75), .7, -5000., -800., NONE, NONE + 1., 7.7, 0., 0., 1., 0., .15), onMap, sh3);
  // thin streaks high above, over the sea and here and there over the map
  vec4 v = layer(art, mpp, Layer(2500., 7000., .07, 0., 0., vec2(4., 1.5), .62, -1500., ${tight ? "150." : "4000."}, NONE, NONE + 1., 19.9, 0., .65, .42, 0., 0.), onMap, sh4);
  // shade on the map (not on the fog), under the clouds
  float shade = clamp(sh2 + sh3, 0., .32) * onMap;
  c = vec4(c.rgb * (1. - shade) + vec3(.1, .13, .24) * shade, c.a + shade * (1. - c.a));
  c = s + c * (1. - s.a);
  c = e + c * (1. - e.a);
  c = u + c * (1. - u.a);
  c = v + c * (1. - v.a);
  o = c;
}`;

/** chamfer distance (px) from every cell to the nearest cell where `inside` is false */
function distance(inside: Uint8Array, W: number, H: number): Float32Array {
  const d = new Float32Array(W * H), BIG = 1e9;
  for (let i = 0; i < W * H; i++) d[i] = inside[i] ? BIG : 0;
  const a = 1, b = Math.SQRT2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!d[i]) continue;
    let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + a);
    if (y > 0) { v = Math.min(v, d[i - W] + a); if (x > 0) v = Math.min(v, d[i - W - 1] + b); if (x < W - 1) v = Math.min(v, d[i - W + 1] + b); }
    d[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x;
    if (!d[i]) continue;
    let v = d[i];
    if (x < W - 1) v = Math.min(v, d[i + 1] + a);
    if (y < H - 1) { v = Math.min(v, d[i + W] + a); if (x < W - 1) v = Math.min(v, d[i + W + 1] + b); if (x > 0) v = Math.min(v, d[i + W - 1] + b); }
    d[i] = v;
  }
  return d;
}

/** Off-map pixels no path joins to the outside become map (tight: dark spots inside a small town read as edge). */
function fillEnclosed(map: Uint8Array, W: number, H: number) {
  const outside = new Uint8Array(W * H), stack: number[] = [];
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (outside[i] || map[i]) continue;
    outside[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  for (let i = 0; i < W * H; i++) if (!map[i] && !outside[i]) map[i] = 1;
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class EdgeClouds {
  /** the distance field's placement: global art px of its top left, art px per cell, size in cells */
  private at: [number, number, number, number, number] = [0, 0, 1, 0, 0];
  private canvas = document.createElement("canvas");
  private gl: WebGL2RenderingContext | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private inv: number[] = [1, 0, 0, 1];
  private up: [number, number] = [0, 0];
  private light: [number, number] = [0, 1];
  private fog: HTMLCanvasElement | null = null;
  private t = 0;
  /** the view and time of the last cloud render */
  private last = { view: "", at: 0 };

  /**
   * @param tiles   the coarsest level's tiles: global tile index x, y and their URL
   * @param span    art px one of those tiles covers
   * @param enu2px  the camera's ENU → art px matrix
   */
  static async create(tiles: Array<{ x: number; y: number; url: string }>, span: number, enu2px: number[][], tight = false) {
    const e = new EdgeClouds();
    // the mask: the coarse tiles side by side, room around them for the sea of cloud; what is not background is map
    const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const res = 256, app = span / res, m = app * MPP;
    const PAD = Math.ceil(9000 / m), W = (Math.max(...xs) - x0 + 1) * res + 2 * PAD, H = (Math.max(...ys) - y0 + 1) * res + 2 * PAD;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    await Promise.all(tiles.map(async (t) => {
      const img = await createImageBitmap(await (await fetch(t.url)).blob());
      g.drawImage(img, PAD + (t.x - x0) * res, PAD + (t.y - y0) * res, res, res);
    }));
    const px = g.getImageData(0, 0, W, H).data, map = new Uint8Array(W * H), off = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const d = Math.max(Math.abs(px[i * 4] - BG[0]), Math.abs(px[i * 4 + 1] - BG[1]), Math.abs(px[i * 4 + 2] - BG[2]));
      map[i] = px[i * 4 + 3] > 128 && d > 48 ? 1 : 0; // the faded rim's darker half is outside: under the fog
      off[i] = 1 - map[i];
    }
    if (tight) {
      fillEnclosed(map, W, H);
      for (let i = 0; i < W * H; i++) off[i] = 1 - map[i];
    }
    const din = distance(map, W, H), dout = distance(off, W, H), sd = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) sd[i] = ((map[i] ? din[i] : -dout[i]) * m) / 1000;
    e.at = [x0 * span - PAD * app, y0 * span - PAD * app, app, W, H];
    // camera: art px -> ground metres, altitude on screen, the light (from the screen's upper left) on the ground
    const [[a, b, ux], [cc, d, uy]] = enu2px, det = a * d - b * cc;
    e.inv = [d / det, -cc / det, -b / det, a / det]; // column-major
    e.up = [ux, uy];
    const lx = (d * -0.6 - b * -1) / det, ly = (-cc * -0.6 + a * -1) / det, ll = Math.hypot(lx, ly);
    e.light = [lx / ll, ly / ll];
    if (!e.initGl(sd, W, H, tight)) e.fog = e.fogCanvas(sd, W, H);
    return e;
  }

  private initGl(sd: Float32Array, W: number, H: number, tight: boolean): boolean {
    const gl = this.canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); // kept: idle frames reuse it
    if (!gl) return false;
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("edge clouds:", gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = shader(gl.VERTEX_SHADER, VERT), fs = shader(gl.FRAGMENT_SHADER, frag(tight));
    if (!vs || !fs) return false;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("edge clouds:", gl.getProgramInfoLog(prog)); return false; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, H, 0, gl.RED, gl.FLOAT, sd);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    for (const n of ["uRes", "uScale", "uK", "uT", "uCentre", "uInv", "uUp", "uMask", "uSd", "uLight", "uTime"]) this.u[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(this.u.uSd, 0);
    this.gl = gl;
    return true;
  }

  /** without WebGL2: the fog alone, from the distance field */
  private fogCanvas(sd: Float32Array, W: number, H: number) {
    const img = new ImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      img.data[i * 4] = 231; img.data[i * 4 + 1] = 235; img.data[i * 4 + 2] = 241;
      img.data[i * 4 + 3] = Math.round(255 * (1 - smooth(0.15, 0.8, sd[i])));
    }
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    c.getContext("2d")!.putImageData(img, 0, 0);
    return c;
  }

  /**
   * Over the screen (device px w × h); the map's transform: canvas = global art px × k + (tx, ty); px: CSS px per art px;
   * dt: seconds since the last frame.
   */
  draw(ctx: CanvasRenderingContext2D, k: number, tx: number, ty: number, w: number, h: number, px: number, dt: number) {
    this.t += dt;
    const [x0, y0, app, W, H] = this.at;
    const gl = this.gl;
    if (!gl) {
      ctx.fillStyle = SKY;
      ctx.fillRect(0, 0, w, h);
      return void (this.fog && ctx.drawImage(this.fog, x0 * k + tx, y0 * k + ty, W * app * k, H * app * k));
    }
    const res = RES + (RES_CLOSE - RES) * smooth(0.02, 0.12, px);
    const s = Math.max(1 / res, Math.max(w, h) / MAXSIDE), bw = Math.ceil(w / s), bh = Math.ceil(h / s);
    // the view standing still: reuse the last render for a few frames
    const view = `${k} ${tx} ${ty} ${w} ${h}`, now = performance.now();
    ctx.imageSmoothingEnabled = true;
    if (view === this.last.view && now - this.last.at < IDLE_MS) return void ctx.drawImage(this.canvas, 0, 0, w, h);
    this.last = { view, at: now };
    if (this.canvas.width !== bw || this.canvas.height !== bh) { this.canvas.width = bw; this.canvas.height = bh; }
    gl.viewport(0, 0, bw, bh);
    gl.uniform2f(this.u.uRes, bw, bh);
    gl.uniform1f(this.u.uScale, s);
    gl.uniform1f(this.u.uK, k);
    gl.uniform2f(this.u.uT, tx, ty);
    gl.uniform2f(this.u.uCentre, (w / 2 - tx) / k, (h / 2 - ty) / k);
    gl.uniformMatrix2fv(this.u.uInv, false, this.inv);
    gl.uniform2f(this.u.uUp, this.up[0], this.up[1]);
    gl.uniform4f(this.u.uMask, x0, y0, W * app, H * app);
    gl.uniform2f(this.u.uLight, this.light[0], this.light[1]);
    gl.uniform1f(this.u.uTime, this.t);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(this.canvas, 0, 0, w, h);
  }
}
