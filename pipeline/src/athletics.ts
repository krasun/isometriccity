import type { P2 } from "./landmarks/shapes.ts";

const LANES = 8, LANE_M = 1.22, SEGMENTS = 24;

/** A running track around a rectangular pitch: an outer and an inner ring (even-odd), straights on its long axis. */
export function trackRings(pitch: P2[]): P2[][] {
  const edges = [0, 1].map((i) => Math.hypot(pitch[i + 1][0] - pitch[i][0], pitch[i + 1][1] - pitch[i][1]));
  const long = edges[0] >= edges[1] ? 0 : 1, [a, b] = [pitch[long], pitch[long + 1]];
  const ux = (b[0] - a[0]) / edges[long], uy = (b[1] - a[1]) / edges[long];
  const cx = pitch.slice(0, 4).reduce((s, p) => s + p[0], 0) / 4, cy = pitch.slice(0, 4).reduce((s, p) => s + p[1], 0) / 4;
  const inner = edges[1 - long] / 2 + 4, half = Math.max(0, edges[long] / 2 - inner * 0.5);
  const stadium = (r: number): P2[] => {
    const ring: P2[] = [];
    for (let k = 0; k <= SEGMENTS * 2; k++) {
      const theta = -Math.PI / 2 + (k / SEGMENTS) * Math.PI, along = (k <= SEGMENTS ? half : -half) + r * Math.cos(theta), across = r * Math.sin(theta);
      ring.push([cx + ux * along - uy * across, cy + uy * along + ux * across]);
    }
    return ring;
  };
  return [stadium(inner + LANES * LANE_M), stadium(inner)];
}
