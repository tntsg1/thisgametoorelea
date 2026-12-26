// 蜜獾城：蜜獾王国的国都（423、487–516）。坐标 oasis:mihuan，米，x 向东、z 向南，原点是河堤的圆心。
// 写到的：高耸的河堤，郊区麦田里有碉堡和战壕；城里有城主府，粮仓在它旁边不远；王室有自己的城堡和宫廷；在册八万户，粮仓里只有六千吨粮；街道两旁有住家（487）；这里挡了军团三天，后来两个小时就被收复（487）；王国多山（459），民风保守（548）。
// 推测：圈里有一座石灰岩山丘，城堡在丘顶，白石灰的房子顺着南坡一层层往上叠，下面一家的屋顶挨着上面一家的门前小路；北面是悬崖，一条坡道斜着凿上去；山脚下一圈是带小院子的老街坊。
import { hash3, mix } from '../../../../shared/noise.ts';
import { rng } from '../honghe/lib.ts';
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import type { P } from '../../poly.ts';
import { STEP, polar } from '../oasis/dam.ts';
import { smooth, wn, type Oasis } from '../oasis/plan.ts';
import { dem } from './dem.ts';

const { PI, abs, atan2, cos, floor, hypot, max, min, round, sin } = Math;
export const SITE = 'oasis:mihuan', TAU = PI * 2;
/** 军团七天打下王国（423）、收复（487）、救灾（488 起）、收拾干净（推测） */ export const T = { lost: 423, held: 426, war: 487, aid: 488, calm: 500, /** 军工生产线搬过来 */ works: 501 } as const;
export const HUB = 1500, GATE = { n: 180, e: 0, s: 60, w: 120 } as const;
const PLANE: [number, number, number] = [1122.09, -.00075, .00964];
export const level = (x: number, z: number): number => PLANE[0] + PLANE[1] * x + PLANE[2] * z;
/** 没有山丘时的地面，和场地的公式一样 */ export const base = (x: number, z: number): number => level(x, z) + .5 * wn(x, z, 420, 62);
/** 西门外的厂区：中心、半长、半宽 */ export const WORK = { x: -11120, z: 420, a: 262, b: 172 } as const;
export const O: Oasis = { id: 'mh', seed: 487, plane: PLANE, nat: dem, near: 12900, bald: { from: T.war, to: T.calm, at: (x, z) => scarred(x, z) }, dam: { plane: level, gates: Object.values(GATE) }, hub: HUB, own: [[WORK.x - WORK.a - 30, WORK.z - WORK.b - 60, WORK.x + WORK.a + 30, WORK.z + WORK.b + 30]], roads: [{ k: GATE.n, hw: 11, out: 7000, palms: true }, { k: GATE.e, hw: 9, out: 6500, palms: true }, { k: GATE.s, hw: 7, out: 3000, palms: true }, { k: GATE.w, hw: 8, out: 6500, palms: true }] };

// ───────── 山丘 ─────────
/** 高度、台地层数、每层高 */ export const HILL = 91, LV = 26, TH = HILL / LV;
/** 丘顶：一条脊线两头各 SP，四周让出 R0；整座山往南弯一点 */ export const SP = 300, R0 = 85, BEND = .00016, PER = SP * 4 + TAU * R0;
const bend = (x: number, z: number): P => [x, z + BEND * x * x];
/** 沿丘顶边走 p 米：边上的点（没有弯之前）和朝外的方向。p 从南边西头起，先往东 */
export function rimAt(p: number): { q: P; n: P } {
  p = (p % PER + PER) % PER; const A = SP * 2, B = PI * R0; if (p < A) return { q: [p - SP, R0], n: [0, 1] }; p -= A; if (p < B) { const f = p / R0; return { q: [SP + R0 * sin(f), R0 * cos(f)], n: [sin(f), cos(f)] }; } p -= B; if (p < A) return { q: [SP - p, -R0], n: [0, -1] }; const f = (p - A) / R0; return { q: [-SP - R0 * sin(f), -R0 * cos(f)], n: [-sin(f), -cos(f)] };
}
/** 从丘顶边往外 d 米的点 */ export const out = (p: number, d: number): P => { const { q, n } = rimAt(p); return bend(q[0] + n[0] * d, q[1] + n[1] * d); };
/** 山坡有多宽：南面三百多米，北面一百米，边上有凸有凹 */
const widthOf = (q: P, n: P): number => { const x = q[0] + n[0] * 330, z = q[1] + n[1] * 330; return mix(82, 396, smooth(-.5, .28, n[1])) * (1 + .15 * wn(x, z, 270, 81) + .045 * wn(x, z, 90, 82)); };
export const width = (p: number): number => { const { q, n } = rimAt(p); return widthOf(q, n); };
/** 倒过来：地面上一点离丘顶边多远、归哪个方向 */
export function toHill(x: number, z: number): { d: number; q: P; n: P; x: number } { z -= BEND * x * x; const c = max(-SP, min(SP, x)), dx = x - c, L = hypot(dx, z) || 1e-6, n: P = [dx / L, z / L]; return { d: L - R0, q: [c + n[0] * R0, n[1] * R0], n, x }; }
/** 坡道：沿北面悬崖从西头山脚到东北角的城门。x 是没弯之前的横坐标 */ export const RAMP = { x0: -300, x1: 284, hw: 4.6 } as const, CLIFF = 1.25;
export const rampH = (x: number): number => HILL * max(0, min(1, (x - RAMP.x0) / (RAMP.x1 - RAMP.x0)));
export const rampD = (x: number): number => max(6.5, (1 - (rampH(x) / HILL) ** (1 / CLIFF)) * widthOf([x, -R0], [0, -1]));
/** 山丘比平地高多少 */
export function hill(x: number, z: number): number {
  const h = toHill(x, z); if (h.d <= 0) return HILL; if (h.d > 480) return 0; const W = widthOf(h.q, h.n); let y = 0; if (h.d < W) { const u = h.d / W, k = smooth(205, 255, W); let a = 0, b = 0; if (k < 1) { /* 石灰岩一层硬一层软：陡坎和窄台交替 */ const s = max(0, min(1, u - .034 * sin(TAU * 4.6 * u + 2.4 * wn(x, z, 70, 84)) * smooth(0, .1, u) * smooth(1, .86, u))); a = HILL * (1 - s) ** CLIFF + 2 * wn(x, z, 17, 83) * smooth(0, .12, u) * smooth(1, .8, u); } if (k > 0) { const v = u * LV, j = floor(v), e = .9 / (W / LV); b = HILL - j * TH - TH * smooth(0, e, v - j); } y = mix(a, b, k); }
  if (h.n[1] < -.9 && x > RAMP.x0 - 8 && x < SP + 24) { const q = abs(h.d - rampD(min(x, RAMP.x1))); if (q < RAMP.hw + 1.7) y = mix(rampH(x), y, max(smooth(RAMP.hw, RAMP.hw + 1.7, q) * (x > RAMP.x1 && h.d < rampD(RAMP.x1) ? 0 : 1), smooth(RAMP.x1 + 9, RAMP.x1 + 15, x))); } return y;
}
export const top = (x: number, z: number): number => base(x, z) + HILL;

// ───────── 大水井 ─────────
/** 阶梯水井：一圈圈往下缩的石阶，井底是水（推测）。中心、半边长、几层、每层多高多宽 */ export const TANK = { x: -640, z: -390, R: 27, n: 7, h: 2, w: 2.5 } as const;
export const tankD = (x: number, z: number): number => max(abs(x - TANK.x), abs(z - TANK.z)) - TANK.R;

export function mound(x: number, z: number, g: Ground): void {
  const h = toHill(x, z); if (h.d < 480) { const y = hill(x, z); if (y > .02) { g.h += y; const W = widthOf(h.q, h.n), cliff = smooth(255, 205, W) * smooth(-1, 3, h.d); g.surf = Surf.Dirt; g.surfW = .95; g.veg = 0; void cliff; } }
  const t = tankD(x, z); if (t < 1) { g.h -= min(TANK.n * TANK.h + 3, max(0, (1 - t) / TANK.w) * TANK.h + 1); g.surf = Surf.Concrete; g.surfW = .9; g.veg = 0; }
}

// ───────── 台地上的房子 ─────────
export interface House { x: number; z: number; g: number; a: number; b: number; fl: number; seed: number; /** 第几层台地；平地上是 −1 */ lv: number }
/** 台地 j：占 [j, j+1] 份坡宽，外沿有一堵挡土墙，墙里四米是小路，再往里是房子 */ export const ALLEY = 4.3, BACK = .95;
export const depth = (p: number): number => width(p) / LV;
/** 有台地的方向范围 */ export const P0 = -128, P1 = SP * 2 + 128;
/** 上山的台阶巷：越往下山坡越长，中间再加几条 */
export function lanes(j: number): number[] { const o: number[] = []; for (let i = 0; i <= 12; i++) o.push(P0 + 10 + i * (P1 - P0 - 20) / 12); if (j > 6) for (const p of [-78, -30, SP * 2 + 30, SP * 2 + 78]) o.push(p); if (j > 14) for (const p of [-104, -54, -10, SP * 2 + 10, SP * 2 + 54, SP * 2 + 104]) o.push(p); /* 每下一层挪开几米，台阶不会一条直线通到底 */ return o.map((p, i) => max(P0 + 3, min(P1 - 3, p + 13 * sin(j * .9 + i * 2.1) * (abs(p - SP) > SP ? .5 : 1)))).sort((a, b) => a - b).filter((p, i, q) => !i || p - q[i - 1] > 6); }
/** 台地上离外沿 t 米的点 */ export const on = (j: number, p: number, t: number): P => out(p, (j + 1) * depth(p) - t);
/** 曲线在 p 处的朝向：−t 朝山下 */ export const turn = (j: number, p: number, t: number): number => { const a = on(j, p - .6, t), b = on(j, p + .6, t); return atan2(b[1] - a[1], b[0] - a[0]) + PI; };
export function slopeHouses(j: number): House[] {
  const o: House[] = [], L = lanes(j), step = .5; let p = P0, start = P0, run = 0, i = 0, want = 0; const size = () => 7.6 + hash3(i, j, 21) * 6.4, close = () => { if (run > 6.2) { const c = (start + p) / 2, D = depth(c), b = (D - ALLEY - BACK) / 2, h = hash3(i, j, 22), seed = floor(hash3(i, j, 23) * 65535); if (D > 11 && width(c) > 240 && h > .035) { const [x, z] = on(j, c, ALLEY + b); o.push({ x, z, g: turn(j, c, ALLEY + b), a: run / 2 - .04, b: b - (seed % 4 ? 0 : .5), fl: h < .5 ? 1 : h < .88 ? 2 : 3, seed, lv: j }); } } i++; run = 0; start = p; want = size(); }; want = size();
  while (p < P1) { const lane = L.find(q => { const s = hypot(on(j, p, 8)[0] - on(j, q, 8)[0], on(j, p, 8)[1] - on(j, q, 8)[1]); return s < 1.9; }); if (lane !== undefined) { if (run) close(); while (p < P1) { const a = on(j, p, 8), b = on(j, lane, 8); if (p > lane && hypot(a[0] - b[0], a[1] - b[1]) > 1.9) break; p += step; } start = p; run = 0; continue; } const a = on(j, p, 8); p += step; const b = on(j, p, 8); run += hypot(b[0] - a[0], b[1] - a[1]); if (run >= want) close(); } close(); return o;
}

// ───────── 山脚下的老街坊 ─────────
/** 手工做的几处：中心、半径 */
export const LOT = { gov: [-190, -470, 104], granary: [130, -480, 92], market: [560, -400, 100], tank: [TANK.x, TANK.z, 56], temple: [-60, 760, 86], barracks: [-1010, 330, 128], inn: [980, 330, 74], cattle: [1130, -430, 104], school: [470, 800, 58], clinic: [-560, 780, 60] } as const;
export type Own = keyof typeof LOT; const LOTS = Object.values(LOT);
/** 四条大路：北边对着城主府前面的空场，另外三条走到山脚 */ const HW = [9, 7, 8, 11] as const;
export const roadAt = (x: number, z: number): number => { const h = toHill(x, z), w = widthOf(h.q, h.n); return min(x > 0 ? abs(z - 60) - HW[0] : 1e9, z > 0 ? abs(x) - HW[1] : 1e9, x < 0 ? abs(z - 60) - HW[2] : 1e9, z < 0 ? abs(x) - HW[3] : 1e9, abs(h.d - w - 13) - 6); };
/** 离山脚多远 */ export const offFoot = (x: number, z: number): number => { const h = toHill(x, z); return h.d - widthOf(h.q, h.n); };
export const dens = (x: number, z: number): number => { const f = offFoot(x, z), r = hypot(x, z), m = roadAt(x, z); if (r > HUB - 25) return 0; return max(0, min(.985, 1.02 * smooth(860, 500, f + 170 * wn(x, z, 380, 73)) + .9 * smooth(190, 40, m) * smooth(HUB - 20, HUB - 320, r))); };
export const taken = (x: number, z: number, m: number): boolean => offFoot(x, z) < 21 + m || roadAt(x, z) < 1.5 + m || LOTS.some(q => hypot(x - q[0], z - q[1]) < q[2] + m);
export interface Ward { i: number; c: P; g: number; dr: number; poly: P[]; seed: number }
const seeds: P[] = []; for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = (i + (j & 1) * .5 + (hash3(i, j, 31) - .5) * .62) * 262, z = (j + (hash3(i, j, 32) - .5) * .6) * 236; if (hypot(x, z) < HUB + 200 && offFoot(x, z) > -60) seeds.push([x, z]); }
const clip = (p: P[], a: P, b: P): P[] => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], f = (q: P) => (q[0] - mx) * dx + (q[1] - mz) * dz, o: P[] = []; for (let i = 0; i < p.length; i++) { const q = p[i], w = p[(i + 1) % p.length], u = f(q), v = f(w); if (u <= 0) o.push(q); if (u < 0 !== v < 0 && u !== v) { const t = u / (u - v); o.push([q[0] + (w[0] - q[0]) * t, q[1] + (w[1] - q[1]) * t]); } } return o; };
export const wards: Ward[] = seeds.map((c, i) => { let poly: P[] = [[-2400, -2400], [2400, -2400], [2400, 2400], [-2400, 2400]]; for (const [j, d] of seeds.entries()) if (j !== i) poly = clip(poly, c, d); const h = toHill(...c), k = hash3(i, 3, 33); return { i, c, g: atan2(h.n[1], h.n[0]) + PI / 2 + (k - .5) * (k * 9 % 1 > .5 ? .5 : 2.2), dr: 37.5 + hash3(i, 4, 33) * 4, poly, seed: floor(hash3(i, 5, 33) * 65535) }; });
const inset = (w: Ward, x: number, z: number): number => { let d = 1e9; for (let i = 0; i < w.poly.length; i++) { const a = w.poly[i], b = w.poly[(i + 1) % w.poly.length], L = hypot(b[0] - a[0], b[1] - a[1]) || 1, s = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / L, q = (b[0] - a[0]) * (w.c[1] - a[1]) - (b[1] - a[1]) * (w.c[0] - a[0]); if (s * q < 0) return -abs(s); d = min(d, abs(s)); } return d; };
/** 小巷微微弯一点 */ const warp = (x: number, z: number): P => { const A = 15 * smooth(18, 120, roadAt(x, z)) * smooth(20, 120, offFoot(x, z)); return A ? [x + A * wn(x, z, 210, 91), z + A * wn(x, z, 210, 92)] : [x, z]; };
export interface Row { q: number; h: House[]; b: ReturnType<typeof boxAt> }
export function rows(w: Ward): Row[] {
  const o: Row[] = [], C = cos(w.g), S = sin(w.g), at = (u: number, v: number): P => [w.c[0] + u * C - v * S, w.c[1] + u * S + v * C]; for (let j = -6; j <= 6; j++) for (const f of [-1, 1]) {
    const b = w.dr / 4 - .95, v = j * w.dr + (f < 0 ? 1.9 + b : w.dr - 1.9 - b), hs: House[] = []; let u = -250 + hash3(j, f, w.seed) * 16, i = 0, run = 0; while (u < 250) {
      const h = hash3(i, j * 2 + (f + 1) / 2, w.seed + 3), a = 5.3 + h * 3.1, um = u + a; u += a * 2; run += a * 2; i++; if (run > 60 + h * 40) { u += 3; run = 0; } const c0 = at(um, v); if (inset(w, ...c0) < 3.6 + b * .7 || hash3(i, j, w.seed + 4 + f) > dens(...c0)) continue; const c = warp(...c0), p1 = warp(...at(um + .5, v)), p2 = warp(...at(um - .5, v)), g = atan2(p1[1] - p2[1], p1[0] - p2[0]); if (taken(c[0], c[1], hypot(a, b) * .8)) continue; const t = hash3(i, j + 40, w.seed + 5 + f); hs.push({ x: c[0], z: c[1], g: f < 0 ? g : g + PI, a: a - .05, b, fl: t < .42 ? 1 : t < .9 ? 2 : 3, seed: floor(h * 40000 + t * 25000) & 65535, lv: -1 }); }
    for (let k = 0; k < hs.length; k += 24) { const q = hs.slice(k, k + 24); o.push({ q: w.i, h: q, b: boxAt(q.map(v => [v.x, v.z] as P), 14) }); } }
  return o;
}
export const boxAt = (p: P[], m = 0) => ({ x0: min(...p.map(v => v[0])) - m, x1: max(...p.map(v => v[0])) + m, z0: min(...p.map(v => v[1])) - m, z1: max(...p.map(v => v[1])) + m });
export interface Street { p: P[]; hw: number; k: number }
export function streets(): Street[] {
  const o: Street[] = [], ok = (v: P) => offFoot(...v) > 8 && roadAt(...v) > .8 && hypot(...v) < HUB && !LOTS.some(q => hypot(v[0] - q[0], v[1] - q[1]) < q[2] - 3), add = (a: P, b: P, hw: number, k: number) => { const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(L / 90)); for (let i = 0; i < n; i++) { const q = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (dens(...q((i + .5) / n)) < .16) continue; let run: P[] = []; for (let j = 0; j <= 9; j++) { const v = j < 9 ? q((i + j / 8) / n) : undefined; if (v && ok(v)) run.push(v); else { if (run.length > 1) o.push({ p: run.map(w => warp(...w)), hw, k: k + i }); run = []; } } } };
  for (const w of wards) { for (let i = 0; i < w.poly.length; i++) { const a = w.poly[i], b = w.poly[(i + 1) % w.poly.length], m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let j = -1, best = 1e9; for (const v of wards) if (v !== w) { const d = hypot(v.c[0] - m[0], v.c[1] - m[1]); if (d < best) { best = d; j = v.i; } } if (j > w.i || hypot(...m) > HUB) add(a, b, 3.1, 100000 + w.i * 200 + i * 12); }
    const C = cos(w.g), S = sin(w.g); for (let j = -6; j <= 6; j++) { const v = j * w.dr, ox = w.c[0] - v * S, oz = w.c[1] + v * C; let u0 = 1e9, u1 = -1e9; for (let u = -260; u <= 260; u += 5) if (inset(w, ox + u * C, oz + u * S) > 0) { u0 = min(u0, u); u1 = max(u1, u); } if (u1 - u0 > 24) add([ox + u0 * C, oz + u0 * S], [ox + u1 * C, oz + u1 * S], 1.8, w.i * 400 + (j + 6) * 12); } }
  return o;
}
/** 打坏的几片：中心、半径（487，在哪里是推测） */ export const HIT: [number, number, number][] = [[900, -150, 170], [620, 520, 120], [1240, 190, 150], [-420, -760, 110], [250, -900, 140], [-880, -120, 90], [330, 270, 70]];
export const hit = (x: number, z: number): number => { let k = 0; for (const q of HIT) k = max(k, smooth(q[2], q[2] * .35, hypot(x - q[0], z - q[1]) + q[2] * .3 * wn(x, z, 60, 74))); return k; };

// ───────── 堤外的战场 ─────────
/** 打起来的两面：东面、北面。[方位角, 半张角] */ export const SIDES: [number, number][] = [[.015, .24], [-PI / 2, .17]];
/** 前后两道主壕离圆心多远 */ export const LINE = [12650, 11700] as const;
const wrap = (a: number) => ((a + PI) % TAU + TAU) % TAU - PI; export const gateD = (a: number, r: number): number => min(...Object.values(GATE).map(g => abs(wrap(a - g * STEP)) * r));
/** k：0 弹坑，1 掀翻的土，2 烧焦的麦田 */ export interface Scar { x: number; z: number; r: number; k: 0 | 1 | 2; side: number }
let had: { all: Scar[]; by: Map<number, Scar[]> } | undefined; const G = 160, key = (i: number, j: number) => i * 4096 + j;
function field(): { all: Scar[]; by: Map<number, Scar[]> } {
  if (had) return had; const all: Scar[] = [], by = new Map<number, Scar[]>(), add = (a: number, q: number, r: number, k: 0 | 1 | 2, side: number) => { if (gateD(a, q) < r + 16) return; const [x, z] = polar(a, q); all.push({ x, z, r, k, side }); };
  for (const [side, [am, half]] of SIDES.entries()) { const r = rng(487 + side), w = () => am + (r() * 2 - 1) * half, m = side ? .72 : 1; for (let i = 0; i < 60 * m; i++) add(w(), 10300 + r() * 2700, 34 + r() * 80, 2, side); for (let i = 0; i < 420 * m; i++) add(w(), LINE[i & 1] + 40 + (r() + r() - 1) * 230, 15 + r() * 34, 1, side); for (let i = 0; i < 1500 * m; i++) add(w(), i % 5 ? LINE[i % 5 & 1] + 50 + (r() + r() + r() - 1.5) * 520 : 10200 + r() * 3000, 2.4 + r() ** 2 * 10, 0, side); }
  for (const s of all) { const R = s.r * 1.6; for (let i = floor((s.x - R) / G); i <= floor((s.x + R) / G); i++) for (let j = floor((s.z - R) / G); j <= floor((s.z + R) / G); j++) { const k = key(i, j), q = by.get(k); if (q) q.push(s); else by.set(k, [s]); } } return had = { all, by };
}
export const scars = (): Scar[] => field().all;
const scarred = (x: number, z: number): boolean => { const q = field().by.get(key(floor(x / G), floor(z / G))); return !!q?.some(s => hypot(s.x - x, s.z - z) < s.r * (s.k ? .92 + .24 * wn(x, z, 24, 88) : 1.55)); };
