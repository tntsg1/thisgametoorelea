// 清泉市繁荣纪元的新城：四环以内每个大街区（约一平方公里）整块是一种建筑，地面还给公园。原文只写了四环内最低的楼也有六百米、楼的外墙就是车道（85），楼的样子和分区都是推测。
// 五种：flow 连续曲面（住宅）、frame 外露骨架（拼装住宅和物流）、twist 扭转塔群（办公）、ring 悬空环楼（大学和研究）、mount 梯田山城（休闲和农业）。成片分布，边界沿环线和放射干道。
import { rng, smooth } from '../../../../../shared/noise.ts';
import { M, type Bld } from '../../../city.ts';
import { C as MC, mx } from '../../../pal.ts';
import { CENTER, RINGS, beltAt, sdRing1, sdRing4 } from '../../../plan.ts';
import { inside, sdPoly, thin, bbox, type P } from '../../../poly.ts';
import { riverD } from '../../../terrain.ts';

export type Kind = 'flow' | 'frame' | 'twist' | 'ring' | 'mount';
const hash = (a: number, b: number, c = 0) => { let n = Math.imul(Math.round(a) | 0, 374761393) ^ Math.imul(Math.round(b) | 0, 668265263) ^ Math.imul(c | 0, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
/** 每一圈按方位分成几片，从正东起顺时针，单位是度 */
const WARD: Record<number, [number, Kind][]> = {
  0: [[360, 'twist']], 1: [[70, 'twist'], [150, 'ring'], [250, 'twist'], [360, 'flow']],
  2: [[45, 'ring'], [95, 'frame'], [175, 'mount'], [265, 'twist'], [318, 'flow'], [360, 'ring']],
  3: [[38, 'mount'], [88, 'frame'], [140, 'flow'], [182, 'ring'], [225, 'twist'], [300, 'flow'], [360, 'mount']],
  4: [[42, 'twist'], [92, 'frame'], [132, 'mount'], [180, 'flow'], [222, 'frame'], [262, 'ring'], [308, 'mount'], [360, 'flow']],
};
const KINDS: Kind[] = ['flow', 'twist', 'ring', 'mount'];
/** 这一块是哪种建筑；四环以外照旧 */
export function kindAt(x: number, z: number): Kind | undefined {
  const b = beltAt(x, z), w = WARD[b]; if (!w) return; const a = (Math.atan2(z - CENTER[1], x - CENTER[0]) * 57.2958 + 360) % 360, h = hash(x, z, 5); if (h < .1) return KINDS[Math.floor(h * 40)]; return w.find(q => a < q[0])![1];
}
/** 空中城带沿内环外面这一圈走，离地一千二百多米 */
export const SKY = 1240, LOOP: P[] = RINGS[1];
/** 正中留给塔簇和湖的半径 */
export const HUB = 1250;
/** 五条绿谷从市中心旋出去，一直到四环：里面不盖楼，只有公园、运河和悬空的车流主干 */
export const ARMS = 5; const TWIST = 1.15, A0 = .55;
export const armAt = (i: number, r: number): P => { const a = A0 + i / ARMS * 6.28318 + TWIST * (r / 12000) ** .8 + .05 * Math.sin(r / 1500 + i * 2); return [CENTER[0] + Math.cos(a) * r, CENTER[1] + Math.sin(a) * r]; };
export function armD(x: number, z: number): number { const r = Math.hypot(x - CENTER[0], z - CENTER[1]); if (r < 600) return 0; let d = 1e9; for (let i = 0; i < ARMS; i++) for (const e of [-.12, -.06, 0, .06, .12]) { const p = armAt(i, r * (1 + e)); d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); } return d; }
/** 楼高的大势：四环边上六百多米，往市中心升到一千二三；城带底下和塔簇旁边压低，让这两样露出来 */
export const crest = (x: number, z: number) => { const d = -sdRing4(x, z), k = smooth(0, 11500, d), h = 640 + 620 * k ** 1.25, s = Math.abs(sdRing1(x, z)), c = Math.hypot(x - CENTER[0], z - CENTER[1]); return Math.min(h, 800 + 500 * smooth(330, 1500, s), 820 + 480 * smooth(HUB, 3600, c)); };

/** 贴着街区边界走的底盘：从街区最深处往四周量，每个方位能伸多远。写进建筑记录的 seed 是街区号，造型时按它来取 */
export const SHAPE = new Map<number, Float32Array>(), RAYS = 48;
const TINT = mx(MC.ceramic, MC.alloy, .1), one = (x: number, z: number, w: number, a: number, b: number, h: number, tag: string, seed: number, dir = 0, lit = .5, tint = TINT): Bld => ({ x, z, ux: Math.cos(w), uz: Math.sin(w), a, b, h, m: M.Custom, sty: 'flow', mat: 'concrete', tint, roof: 'concrete', rtint: TINT, seed: Math.floor(seed) & 65535, keep: 1, lean: 0, dir, wear: .04, green: 0, soot: 0, lit, hive: 0, tag });
const box = (x: number, z: number, w: number, a: number, b: number): P[] => { const c = Math.cos(w), s = Math.sin(w); return ([[-a, -b], [0, -b], [a, -b], [a, 0], [a, b], [0, b], [-a, b], [-a, 0]] as P[]).map(([p, q]) => [x + c * p - s * q, z + s * p + c * q]); };

/** 一个大街区里的全部建筑：少而大，一平方公里只有几座。poly 是街区边界，e 是每条边上道路的半宽 */
export function quarter(poly: P[], e: number[], c: P, seed: number): Bld[] {
  if (Math.hypot(c[0] - CENTER[0], c[1] - CENTER[1]) < HUB) return []; let kind = kindAt(c[0], c[1])!; const r = rng(seed * 31 + 11), out: Bld[] = [], bb = bbox(poly), wet = (x: number, z: number, R: number) => riverD(x, z) < R || armD(x, z) < R + 190;
  const depth = (x: number, z: number) => -sdPoly(poly, x, z), ok = (x: number, z: number, m: number) => inside(poly, x, z) && depth(x, z) > m && !wet(x, z, 14), fits = (q: P[], m: number) => q.every(p => ok(p[0], p[1], m));
  let L = 0, w = 0; const t = thin(poly, 4); for (let i = 0; i < t.length; i++) { const a = t[i], b = t[(i + 1) % t.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; w = Math.atan2(b[1] - a[1], b[0] - a[0]); } } const cw = Math.cos(w), sw = Math.sin(w), at = (s: number, q: number): P => [c[0] + cw * s - sw * q, c[1] + sw * s + cw * q], R0 = Math.hypot(bb.x1 - bb.x0, bb.z1 - bb.z0) / 2;
  let deep: P = c, D = 0; for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) { const x = bb.x0 + (bb.x1 - bb.x0) * i / 14, z = bb.z0 + (bb.z1 - bb.z0) * j / 14; if (!inside(poly, x, z)) continue; const d = Math.min(depth(x, z), riverD(x, z), armD(x, z) - 190); if (d > D) { D = d; deep = [x, z]; } }
  const H = crest, clear = (x: number, z: number, R: number) => out.every(b => Math.hypot(b.x - x, b.z - z) > Math.max(b.a, b.b) + R);
  const needles = (n: number, R: number, gap = 90) => { for (let i = 0; i < 60 && n > 0; i++) { const [x, z] = at((r() * 2 - 1) * R0, (r() * 2 - 1) * R0); if (!ok(x, z, R + 40) || wet(x, z, R + 20) || !clear(x, z, R + gap)) continue; out.push(one(x, z, r() * 6.28, R, R, H(x, z) * (.5 + .55 * r()), 'q_twist', r() * 65535, 1)); n--; } };
  /** 底盘：四周伸到离路边 m 米的地方，再把尖角磨圆 */
  const fill = (m: number, soft: number) => { let T = Array.from({ length: RAYS }, (_, i) => { const a = i / RAYS * 6.28318, x = Math.cos(a), z = Math.sin(a); let d = 0; while (d < 720 && ok(deep[0] + x * (d + 12), deep[1] + z * (d + 12), m)) d += 12; return d; }); for (let k = 0; k < 24; k++) T = T.map((v, i) => Math.min(v, T[(i + 1) % RAYS] * 1.1 + 6, T[(i + RAYS - 1) % RAYS] * 1.1 + 6)); for (let k = 0; k < soft; k++) T = T.map((v, i) => Math.min(v * 1.02, (v * 2 + T[(i + 1) % RAYS] + T[(i + RAYS - 1) % RAYS]) / 4)); SHAPE.set(seed & 65535, Float32Array.from(T)); return Math.max(...T); };
  if (D < 230 && (kind === 'ring' || kind === 'mount')) kind = 'flow';
  if (kind === 'flow') { // 一排排像山脊一样起伏的长楼
    const pitch = 225, n = Math.ceil(R0 / pitch), ph = r() * 6, bow = (r() - .5) * 130; for (let k = -n; k <= n; k++) { const q = (k + .5) * pitch, bend = (s: number) => bow * Math.cos(s / R0 * 1.4); let s0 = 1e9, best: P = [0, 0]; for (let s = -R0; s <= R0 + 30; s += 24) { const good = [-34, 34].every(o => ok(...at(s, q + bend(s) + o), 34)); if (good) { if (s0 > 1e8) s0 = s; } else { if (s0 < 1e8 && s - 24 - s0 > best[1] - best[0]) best = [s0, s - 24]; s0 = 1e9; } } const len = best[1] - best[0]; if (len < 190) continue;
      const m = len > 1050 ? 2 : 1; for (let j = 0; j < m; j++) { const a = len / m / 2 - (m > 1 ? 22 : 0), s = best[0] + len * (j + .5) / m, y = bend(s), p = at(s, q + y), sl = Math.atan2(bend(s + 40) - bend(s - 40), 80); out.push(one(p[0], p[1], w + sl, a, 31, H(p[0], p[1]) * (.86 + .22 * Math.sin(k * 1.3 + ph) + .1 * r()), 'q_flow', r() * 65535, bow * (a / R0) ** 2 * .9)); } } }
  else if (kind === 'frame') { const px = 440, pz = 345; for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) { const [x, z] = at(i * px + (k & 1 ? px / 2 : 0), k * pz), turn = hash(i, k, seed) < .3 ? Math.PI / 2 : 0; let a = 160, b = 96, good = false; for (; a >= 96; a -= 32, b = Math.min(b, a)) if (fits(box(x, z, w + turn, a, b), 36)) { good = true; break; } if (good) out.push(one(x, z, w + turn, a, b, H(x, z) * (.74 + .5 * r()), 'q_frame', r() * 65535, 0, .5, mx(MC.alloy, MC.sand, .3, .8))); } }
  else if (kind === 'twist') { const R = Math.min(190, D - 60); if (R > 90) out.push(one(deep[0], deep[1], r() * 6.28, R, R, H(deep[0], deep[1]) * (1.12 + .3 * r()), 'q_twist', r() * 65535)); needles(3, 82, 150); }
  else if (kind === 'ring') { const A = fill(34, 14); out.push(one(deep[0], deep[1], 0, A, A, H(deep[0], deep[1]) * (.8 + .22 * r()), 'q_ring', seed)); }
  else if (kind === 'mount') { const A = fill(20, 5); out.push(one(deep[0], deep[1], 0, A, A, Math.max(610, Math.min(820, H(deep[0], deep[1]), A * (1.35 + .25 * r()))), 'q_mount', seed)); }
  // 车流走廊：贴着街区边界，悬在大路上空。每个街区画自己这一侧的单向车道
  for (let i = 0; i < t.length; i++) { const a = t[i], b = t[(i + 1) % t.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 200) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, k = poly.indexOf(a), hw = e[k] ?? 16, mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], side = inside(poly, mid[0] - dz * 30, mid[1] + dx * 30) ? 1 : -1, o = (Math.min(hw, 24) * .55 + 4) * side; if (hw < 11 || wet(mid[0], mid[1], 0) && l < 260) continue; out.push(one(mid[0] - dz * o, mid[1] + dx * o, Math.atan2(dz, dx), l / 2 + 6, 6, 520, 'q_lane', hash(mid[0], mid[1]) * 65535, side)); }
  return out;
}
