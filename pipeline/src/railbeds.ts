import type { P2 } from "./landmarks/shapes.ts";

const STEP = 8, REACH = 25, RADIUS = 13;

/** Octagons of ballast over the station yard: wherever three or more tracks run within 25 m of each other. */
export function railBeds(tracks: P2[][]): P2[][] {
  const cells = new Map<string, number[]>();
  const key = (x: number, y: number) => `${Math.floor(x / REACH)}_${Math.floor(y / REACH)}`;
  const samples: Array<{ p: P2; track: number }> = [];
  tracks.forEach((l, track) => {
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
      for (let k = 0; k < n; k++) samples.push({ p: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], track });
    }
  });
  samples.forEach(({ p }, i) => { const c = cells.get(key(...p)); c ? c.push(i) : cells.set(key(...p), [i]); });
  const beds = new Set<string>(), rings: P2[][] = [];
  for (const { p, track } of samples) {
    const others = new Set<number>();
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      for (const j of cells.get(key(p[0] + dx * REACH, p[1] + dy * REACH)) ?? [])
        if (samples[j].track !== track && Math.hypot(samples[j].p[0] - p[0], samples[j].p[1] - p[1]) < REACH) others.add(samples[j].track);
    const id = `${Math.round(p[0] / STEP)}_${Math.round(p[1] / STEP)}`;
    if (others.size < 2 || beds.has(id)) continue;
    beds.add(id);
    rings.push(Array.from({ length: 9 }, (_, k) => [p[0] + RADIUS * Math.cos((k % 8) * Math.PI / 4), p[1] + RADIUS * Math.sin((k % 8) * Math.PI / 4)] as P2));
  }
  return rings;
}
