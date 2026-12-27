// 里德布尔县共用的颜色和小零件。色调：湖边的赭黄土墙、砖红的瓦、刷白的墙脚、蓝绿的门窗。样子都是推测。
import { IRON, MC, Site, hypot, iron, jig, mx, type Era, type Mesh, type P, type RGB } from '../shizhou/kit.ts';
import { lotOf, plain } from './plan.ts';

export { At, CHAR, CLOTH, DARK, EARTH, GOLD, GRIT, IRON, LEG, M, MC, PI, PLANK, Pen, STONE2, STONEC, Site, TAU, TT, abs, arch, awning, bushes, cos, cow2, crate, crater, digger, fence, fire, flagOf, floor, folk, goods, hash, hypot, iron, jig, junk, laundry, max, min, mix, mx, near2, pales, person, rect, rng, round, rubble, sandbags, sin, slim, stall, steps, tent, tiled, tower, tree, trees, truck, wagon, well, wood, type Era, type Mesh, type P, type RGB } from '../shizhou/kit.ts';
export { mudhut } from '../shancun/kit.ts';
export { wreck } from '../xifan/kit.ts';
export { bales, dray, rick } from '../lima/kit.ts';
export { skiff } from '../yinyue/kit.ts';
export { fishMat, fishRack, willow } from '../liuxi/kit.ts';

/** 土墙：赭黄、粉红、米白 */ export const ADOBE: RGB[] = [mx(mx(MC.sand, MC.straw, .4), MC.hazard, .1, 1.02), mx(MC.sand, MC.rust, .28, 1.02), mx(MC.ceramic, MC.sand, .42, 1), mx(mx(MC.sand, MC.rust, .16), MC.straw, .3, .98), mx(MC.sand, MC.ceramic, .22, .98)];
/** 瓦：砖红，旧的发黑 */ export const CLAY: RGB[] = [mx(MC.rust, MC.sand, .26, .94), mx(MC.rust, MC.soil, .3, .92), mx(MC.rust, MC.hazard, .14, .94), mx(MC.rust, MC.graphite, .22, .86)];
/** 门窗的漆 */ export const PAINT: RGB[] = [mx(MC.vaultBlue, MC.olive, .4, .9), mx(MC.olive, MC.vaultBlue, .3, .86), mx(MC.vaultBlue, MC.ceramic, .2, .86), mx(MC.rust, MC.soil, .3, .8), mx(MC.soil, MC.sand, .2, .84)];
export const LIME: RGB = mx(MC.ceramic, MC.sand, .14, 1), BRICKC: RGB[] = [mx(MC.rust, MC.concrete, .3, .96), mx(MC.rust, MC.sand, .4, .94)], TRODDEN: RGB = mx(MC.sand, MC.soil, .42, .96), WET: RGB = mx(MC.soil, MC.graphite, .3, .72), THATCHY: RGB = mx(MC.straw, MC.soil, .4, .88), GREEN: RGB = mx(MC.olive, MC.straw, .3, .92);
/** 军团的铁灰，烧过的铁 */ export const GUNGREY: RGB = mx(MC.graphite, MC.scarlet, .14, .96), BURNT: RGB = mx(MC.rust, MC.graphite, .55, .72);
/** 一块地的场地：原点在正中 */ export const spot = (e: Era, id: string): { S: Site; a: number; b: number; y: number; r: number } => { const q = lotOf(id); return { S: new Site(e, [q.x, q.z], q.r), a: q.a, b: q.b, y: plain(q.x, q.z) + .06, r: q.r }; };
export const gy = (S: Site, s: number, t: number): number => { const q = S.w(s, t); return plain(q[0], q[1]); };
/** 边缘不齐的一片：压实的院子、打谷场 */ export const blob = (a: number, b: number, k: number, n = 26): P[] => Array.from({ length: n }, (_, i): P => { const g = i / n * 6.28318, q = .92 + .1 * Math.sin(g * 3 + k) + .06 * Math.sin(g * 7 + k * 2); return [Math.cos(g) * a * q, Math.sin(g) * b * q]; });

type V3 = number[];
/** 歪着、翻着的大件：按正着放的画，再绕车长转 roll、抬头 pitch、水平转 yaw，最后挪到 o */
export class Rig {
  private r: number[];
  constructor(readonly m: Mesh, readonly o: V3, yaw = 0, roll = 0, pitch = 0) { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), e = Math.cos(roll), f = Math.sin(roll); /* 列：s、y、t 三根轴转过以后的方向 */ this.r = [a * c, d, b * c, -a * d * e + b * f, c * e, -b * d * e - a * f, -a * d * f - b * e, c * f, -b * d * f + a * e]; }
  d(v: V3): V3 { const r = this.r; return [r[0] * v[0] + r[3] * v[1] + r[6] * v[2], r[1] * v[0] + r[4] * v[1] + r[7] * v[2], r[2] * v[0] + r[5] * v[1] + r[8] * v[2]]; }
  p(v: V3): V3 { const q = this.d(v); return [q[0] + this.o[0], q[1] + this.o[1], q[2] + this.o[2]]; }
  quad(q: V3[], n: V3, uv: number[][]): void { this.m.quad(q.map(v => this.p(v)), this.d(n), uv, .92); }
  /** 顺着车长拉出来的一根型材：prof 是横截面 [y, t]，绕一圈 */
  hull(prof: P[], s0: number, s1: number, k = 1): void { const n = prof.length, cy = prof.reduce((v, q) => v + q[0], 0) / n, ct = prof.reduce((v, q) => v + q[1], 0) / n, L = s1 - s0; let u = 0; for (let i = 0; i < n; i++) { const a = prof[i], b = prof[(i + 1) % n], w = hypot(b[0] - a[0], b[1] - a[1]) || 1; let ny = (b[1] - a[1]) / w, nt = -(b[0] - a[0]) / w; if (ny * ((a[0] + b[0]) / 2 - cy) + nt * ((a[1] + b[1]) / 2 - ct) < 0) { ny = -ny; nt = -nt; } this.quad([[s0, a[0], a[1]], [s1, a[0], a[1]], [s1, cy + (b[0] - cy) * 1, b[1]], [s0, b[0], b[1]]], [0, ny, nt], [[0, u], [L, u], [L, u + w], [0, u + w]]); u += w; }
    if (k) for (const [s, f] of [[s0, -1], [s1, 1]]) for (let i = 1; i + 1 < n; i += 2) { const q = [prof[0], prof[i], prof[i + 1], prof[Math.min(n - 1, i + 2)]]; this.quad(q.map(v => [s, v[0], v[1]]), [f, 0, 0], q.map(v => [v[1], v[0]])); } }
  box(s: number, y0: number, t: number, a: number, y1: number, b: number): void { this.hull([[y0, t - b], [y0, t + b], [y1, t + b], [y1, t - b]], s - a, s + a); }
  rod(p: V3, q: V3, r0: number, r1 = r0, n = 8): void { this.m.limb([this.p(p), this.p(q)], [r0, r1], n, true); }
  /** 一对车轮 */ axle(s: number, r: number, g: number, n = 10): void { for (const f of [-1, 1]) this.rod([s, r, f * (g - .08)], [s, r, f * (g + .08)], r, r, n); }
}
export const steel = (m: Mesh, c: RGB, wear = .5, soot = 0, seed = 1): Mesh => m.mat('metal', 'rust', c, { wear, soot, seed });
/** 朝天开着的坑：外面一圈翻起来的土，中间一块黑 */
export function mouth(m: Mesh, r: number, y: number, seed: number, c: RGB): void { m.mat('plain', 'dirt', c, { seed, wear: .7 }); m.tube(0, y - .4, 0, r * 1.7, y + .35, r * 1.12, 11, false); m.mat('plain', 'concrete', [.03, .028, .025]); m.tube(0, y - .3, 0, r * 1.1, y + .3, r * 1.1, 11); }
void [IRON, iron, jig];
