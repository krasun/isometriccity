/**
 * People strolling on the pavements of a region's busy spots (places.ts `life.walkers`): a square, a promenade.
 * Like the cats they keep to the kerb-side strip, stop for a chat now and then, hide behind buildings and only
 * show when zoomed in.
 */
import type { Road } from "./traffic.ts";

type Vec3 = [number, number, number];
/** busy strip in ENU metres: within `r` of the line `path` (one point: a circle) */
export interface Crowd { path: Array<[number, number]>; r: number }

function near(c: Crowd, x: number, y: number) {
  if (c.path.length === 1) return Math.hypot(x - c.path[0][0], y - c.path[0][1]) < c.r;
  for (let i = 1; i < c.path.length; i++) {
    const [ax, ay] = c.path[i - 1], [bx, by] = c.path[i], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < c.r) return true;
  }
  return false;
}
interface Walker { r: Road; cum: Float32Array; s: number; dir: 1 | -1; side: 1 | -1; lane: number; walk: boolean; timer: number; speed: number; shirt: string; legs: string; skin: string; phase: number }

const SHIRTS = ["#f2efe8", "#2f5f8f", "#c94f3d", "#3d7a4a", "#e2b94b", "#7a4f8f", "#1f2a36", "#e88ca0", "#5fa8c8"];
const LEGS = ["#2b3442", "#3f4a5c", "#e8dfcf", "#5a4a3a", "#1d1d22"];
const SKINS = ["#f1c9a5", "#e0ac83", "#c68b5e", "#8d5b3a", "#f6dcc4"];
const SCALE = 1.7; // a bit larger than life, or a person would be a dot at full zoom
// only the busy spots have people
const BUSY_PER_M = 1 / 14, QUIET_PER_M = 0;

export class Walkers {
  private people: Walker[] = [];
  private seed = 29;
  private t = 0;

  constructor(roads: Road[], private enu2px: number[][], crowds: Crowd[]) {
    for (const r of roads.filter((q) => q.c >= 1 && q.s.length >= 8)) {
      const n = r.s.length / 4, cum = new Float32Array(n);
      for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(r.s[i * 4] - r.s[i * 4 - 4], r.s[i * 4 + 1] - r.s[i * 4 - 3]);
      // metres of this street inside a crowd circle, sampled at its points
      let busy = 0;
      for (let i = 1; i < n; i++) if (crowds.some((c) => near(c, r.s[i * 4], r.s[i * 4 + 1]))) busy += cum[i] - cum[i - 1];
      const count = Math.floor(busy * BUSY_PER_M + (cum[n - 1] - busy) * QUIET_PER_M + this.rnd());
      for (let k = 0; k < count; k++) {
        // busy people are placed on the busy stretches
        let s = this.rnd() * cum[n - 1];
        for (let tries = 0; busy > 0 && tries < 8; tries++) {
          let i = 1;
          while (i < n - 1 && cum[i] < s) i++;
          if (crowds.some((c) => near(c, r.s[i * 4], r.s[i * 4 + 1]))) break;
          s = this.rnd() * cum[n - 1];
        }
        this.people.push({
          r, cum, s, dir: this.rnd() < 0.5 ? 1 : -1, side: this.rnd() < 0.5 ? 1 : -1, lane: this.rnd() * 1.6,
          walk: this.rnd() < 0.8, timer: this.rnd() * 30, speed: 1.0 + this.rnd() * 0.5, phase: this.rnd() * 6.28,
          shirt: this.pick(SHIRTS), legs: this.pick(LEGS), skin: this.pick(SKINS),
        });
      }
    }
  }

  get count() { return this.people.length; }

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private pick<T>(a: T[]) { return a[Math.floor(this.rnd() * a.length)]; }

  step(dt: number) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    for (const p of this.people) {
      p.timer -= dt;
      if (p.timer <= 0) { // walk 15–60 s, stop 4–15 s (a chat, a shop window), sometimes turn back
        p.walk = !p.walk;
        p.timer = p.walk ? 15 + this.rnd() * 45 : 4 + this.rnd() * 11;
        if (p.walk && this.rnd() < 0.3) p.dir = -p.dir as 1 | -1;
      }
      if (!p.walk) continue;
      const len = p.cum[p.cum.length - 1];
      p.s += p.dir * p.speed * dt;
      if (p.s < 1 || p.s > len - 1) { p.dir = -p.dir as 1 | -1; p.s = Math.max(1, Math.min(len - 1, p.s)); }
    }
  }

  /** `px` = canvas px per art px (people only show when zoomed in). */
  draw(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => [number, number], px: number, view: number[]) {
    if (px < 0.5) return;
    const M = this.enu2px;
    const proj = (p: Vec3) => toScreen(M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2], M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2]);
    for (const w of this.people) {
      const S = w.r.s, n = w.cum.length;
      let i = 1;
      while (i < n - 1 && w.cum[i] < w.s) i++;
      if (!S[i * 4 + 3] || !S[(i - 1) * 4 + 3]) continue; // behind a building or under a bridge
      const f = (w.s - w.cum[i - 1]) / Math.max(1e-3, w.cum[i] - w.cum[i - 1]);
      const k0 = (i - 1) * 4, k1 = i * 4, L = w.cum[i] - w.cum[i - 1] || 1;
      const dx = ((S[k1] - S[k0]) / L) * w.dir, dy = ((S[k1 + 1] - S[k0 + 1]) / L) * w.dir;
      const off = ((w.r.w ?? 6) / 2 + 0.8 + w.lane) * w.side * w.dir; // on the pavement
      const p: Vec3 = [S[k0] + (S[k1] - S[k0]) * f + dy * off, S[k0 + 1] + (S[k1 + 1] - S[k0 + 1]) * f - dx * off, S[k0 + 2] + (S[k1 + 2] - S[k0 + 2]) * f];
      const o = proj(p);
      if (o[0] < view[0] - 20 || o[1] < view[1] - 20 || o[0] > view[2] + 20 || o[1] > view[3] + 20) continue;
      const fx = proj([p[0] + dx, p[1] + dy, p[2]]), sy = proj([p[0] + dy, p[1] - dx, p[2]]), up = proj([p[0], p[1], p[2] + 1]);
      const ex = [(fx[0] - o[0]) * SCALE, (fx[1] - o[1]) * SCALE], ey = [(sy[0] - o[0]) * SCALE, (sy[1] - o[1]) * SCALE];
      const ez = [(up[0] - o[0]) * SCALE, (up[1] - o[1]) * SCALE];
      const at = (h: number) => ctx.setTransform(ex[0], ex[1], ey[0], ey[1], o[0] + ez[0] * h, o[1] + ez[1] * h);
      // shadow on the ground
      at(0); ctx.globalAlpha = 0.25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(0.05, 0.05, 0.22, 0.14, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      // upright figure: drawn in screen space from the projected up vector, legs swing while walking
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const swing = w.walk ? Math.sin(this.t * w.speed * 6 + w.phase) * 0.12 : 0;
      const pt = (fwd: number, side: number, h: number): [number, number] => [o[0] + ex[0] * fwd + ey[0] * side + ez[0] * h, o[1] + ex[1] * fwd + ey[1] * side + ez[1] * h];
      const seg = (a: [number, number], b: [number, number], width: number, color: string) => {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      };
      const unit = Math.hypot(ez[0], ez[1]); // screen px per (scaled) metre of height
      seg(pt(swing, -0.08, 0), pt(0, -0.07, 0.85), unit * 0.13, w.legs);
      seg(pt(-swing, 0.08, 0), pt(0, 0.07, 0.85), unit * 0.13, w.legs);
      seg(pt(0, 0, 0.85), pt(0, 0, 1.4), unit * 0.34, w.shirt); // torso
      ctx.fillStyle = w.skin; ctx.beginPath(); ctx.arc(...pt(0, 0, 1.58), unit * 0.12, 0, Math.PI * 2); ctx.fill(); // head
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
