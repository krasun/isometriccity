/** Raster masks to polygons: 4-connected components traced as rings, simplified (cadastre, land cover). */

type P2 = [number, number];

/** 4-connected components of the mask as closed rings in pixel-corner coordinates: [outer, ...holes]. */
export function tracePolygons(mask: Uint8Array, W: number, H: number, minPx = 90): P2[][][] {
  const label = new Int32Array(W * H), out: P2[][][] = [];
  const at = (x: number, y: number, id: number) => x >= 0 && y >= 0 && x < W && y < H && label[y * W + x] === id;
  let next = 0;
  for (let start = 0; start < W * H; start++) {
    if (!mask[start] || label[start]) continue;
    const id = ++next, px: number[] = [start];
    label[start] = id;
    for (let k = 0; k < px.length; k++) {
      const p = px[k], x = p % W, y = (p - x) / W;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]])
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && mask[ny * W + nx] && !label[ny * W + nx]) { label[ny * W + nx] = id; px.push(ny * W + nx); }
    }
    if (px.length < minPx) continue;
    // directed boundary edges with the component on the right (y down), chained into loops
    const edges = new Map<string, P2[]>();
    const add = (a: P2, b: P2) => { const k = `${a[0]},${a[1]}`; (edges.get(k) ?? edges.set(k, []).get(k)!).push(b); };
    for (const p of px) {
      const x = p % W, y = (p - x) / W;
      if (!at(x, y - 1, id)) add([x, y], [x + 1, y]);
      if (!at(x + 1, y, id)) add([x + 1, y], [x + 1, y + 1]);
      if (!at(x, y + 1, id)) add([x + 1, y + 1], [x, y + 1]);
      if (!at(x - 1, y, id)) add([x, y + 1], [x, y]);
    }
    const loops: P2[][] = [];
    for (const [k, list] of edges) while (list.length) {
      const first = k.split(",").map(Number) as P2, loop: P2[] = [first];
      let prev = first, cur = list.pop()!;
      while (`${cur[0]},${cur[1]}` !== k || loop.length < 2) {
        loop.push(cur);
        const opts = edges.get(`${cur[0]},${cur[1]}`)!;
        // at a pinch vertex keep the right turn, so diagonal neighbours stay separate loops
        const dx = cur[0] - prev[0], dy = cur[1] - prev[1];
        let pick = opts.findIndex((o) => o[0] - cur[0] === -dy && o[1] - cur[1] === dx);
        if (pick < 0) pick = 0;
        prev = cur;
        cur = opts.splice(pick, 1)[0];
      }
      loops.push(simplify(loop, 1.2));
    }
    const area = (r: P2[]) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
    const rings = loops.filter((r) => r.length >= 3).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
    if (rings.length) out.push(rings.map((r) => [...r, r[0]]));
  }
  return out;
}

/** Douglas-Peucker on a closed ring (pixels). */
function simplify(ring: P2[], tol: number): P2[] {
  const dp = (pts: P2[]): P2[] => {
    if (pts.length < 3) return pts;
    const [a, b] = [pts[0], pts[pts.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    let far = 0, dmax = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
      if (d > dmax) { dmax = d; far = i; }
    }
    return dmax <= tol ? [a, b] : [...dp(pts.slice(0, far + 1)).slice(0, -1), ...dp(pts.slice(far))];
  };
  let mid = 0;
  ring.forEach((p, i) => { if (Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) > Math.hypot(ring[mid][0] - ring[0][0], ring[mid][1] - ring[0][1])) mid = i; });
  return [...dp(ring.slice(0, mid + 1)).slice(0, -1), ...dp([...ring.slice(mid), ring[0]]).slice(0, -1)];
}
