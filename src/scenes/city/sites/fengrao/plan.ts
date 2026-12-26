// 丰饶之都：雄狮王国中部的粮仓，整座城在一圈环形河堤里（431–499）。坐标 oasis:fengrao，米，x 向东、z 向南，原点在河堤圆心。
// 写到的：离王都上百公里；河堤里外都是麦田，粮食足够守很久（431）；三万多守军，堤上摆了上千门滑膛炮、近百门铸铁臼炮、三十门榴弹炮，三面被围，敌人在五公里以内挖战壕（431）；439 章强攻，堤面起火冒烟，堤上开了一道门放坦克进来；442 章解围。
// 推测：城里的样子。做成以粮库为中心的农业城：战前留下的筒仓群在正中，外面是一圈运河，四条水渠和四条大路把城分成八瓣，土坯合院一排排住在里面。
import { hash3 } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { polar } from '../oasis/dam.ts';
import type { Oasis } from '../oasis/plan.ts';
import { dem } from './dem.ts';

const { PI, abs, atan2, cos, floor, hypot, max, min, round, sin } = Math;
export const SITE = 'oasis:fengrao', TAU = PI * 2;
/** 章号：被围、强攻、解围、收拾干净（推测）、通电（推测，和王都同时） */ export const T = { siege: 431, storm: 439, win: 442, calm: 446, power: 515 } as const;
export const HUB = 2150, GATE = { w: 120, n: 180, e: 0, s: 60 } as const;
const PLANE: [number, number, number] = [1459.9, -.00307, .00527];
export const level = (x: number, z: number): number => PLANE[0] + PLANE[1] * x + PLANE[2] * z;
export const O: Oasis = { id: 'fr', seed: 431, plane: PLANE, nat: dem, dam: { plane: level, gates: Object.values(GATE) }, hub: HUB, roads: [{ k: GATE.w, hw: 11, out: 7000, palms: true }, { k: GATE.e, hw: 11, out: 7000, palms: true }, { k: GATE.n, hw: 8, out: 5200, palms: true }, { k: GATE.s, hw: 7, out: 3600, palms: true }] };

// ───────── 水 ─────────
/** 粮库的半径、环形运河的中线和半宽、四条放射水渠的半宽 */ export const CORE = 440, QR = 486, QW = 12, CW4 = 8;
/** 环街的半径 */ export const RINGS = [545, 1080, 1620, 2105] as const;
/** 大路（四条，正东起）的半宽 */ export const MAIN = [11, 7, 11, 8] as const;
/** 离四条放射水渠的中线多远（里头是运河，外头接护城渠） */
export const spokeD = (x: number, z: number): number => { const r = hypot(x, z); if (r < QR - 4 || r > HUB + 160) return 1e9; const a = atan2(z, x) - PI / 4, k = round(a / (PI / 2)) * PI / 2; return abs(sin(a - k)) * r; };
export const quadD = (x: number, z: number): number => min(abs(hypot(x, z) - QR) - QW, spokeD(x, z) - CW4);
/** 过水的路：环街跨放射水渠，大路跨运河。返回离路中线多远减去半宽 */
export const causeway = (x: number, z: number): number => { const r = hypot(x, z); let d = 1e9; if (spokeD(x, z) < 40 && r > QR + QW + 6) for (const q of RINGS) d = min(d, abs(r - q) - 6); if (abs(r - QR) < 34) { const a = atan2(z, x), k = round(a / (PI / 2)); if (abs(a - k * PI / 2) < .3) d = min(d, abs(sin(a - k * PI / 2)) * r - MAIN[(k + 4) % 4] - 1); } return d; };

// ───────── 街坊 ─────────
/** 一瓣一圈切成的扇形大块 */ export interface Block { b: number; i: number; r0: number; r1: number; a0: number; a1: number; seed: number }
export const BANDS = [16, 24, 32] as const;
export const block = (b: number, i: number): Block => { const n = BANDS[b]; return { b, i, r0: RINGS[b], r1: RINGS[b + 1], a0: i / n * TAU, a1: (i + 1) / n * TAU, seed: floor(hash3(i, b, 431) * 65535) }; };
export const blocks: Block[] = BANDS.flatMap((n, b) => Array.from({ length: n }, (_, i) => block(b, i)));
/** 手工做的几块：粮市、指挥所和兵营、大神祠、水磨坊、牲口市、作坊 */
export const LOT = { market: [0, 8], fort: [0, 7], shrine: [0, 15], hospital: [0, 0], mill: [1, 15], mill2: [1, 8], drill: [1, 12], cattle: [1, 0], forge: [2, 20] } as const;
export type Own = keyof typeof LOT;
export const isLot = (b: number, i: number): boolean => Object.values(LOT).some(q => q[0] === b && q[1] === i);
/** 手工街区只占一块靠里的那段，外头照样是合院 */ export const cut = (q: Block): Block => ({ ...q, r1: q.r0 + (q.b ? 330 : 300) }), rest = (q: Block): Block => ({ ...q, r0: q.r0 + (q.b ? 330 : 300) });
/** 这一侧边界是什么：大路、水渠还是普通的径向街；返回要让出来的宽度 */
export const side = (a: number): number => { const k = round(a / (PI / 4)); return abs(a - k * PI / 4) > 1e-6 ? 4.2 : k % 2 ? CW4 + 9 : MAIN[(k / 2) % 4] + 3.5; };
/** 扇形块的外框，四边各往里收 m */
export function sector(q: Block, m = 0): P[] { const r0 = q.r0 + 8 + m, r1 = q.r1 - 8 - m, n = 6, o: P[] = [], at = (r: number, u: number): P => { const a = q.a0 + (side(q.a0) + m) / r, b = q.a1 - (side(q.a1) + m) / r; return polar(a + (b - a) * u, r); }; for (let k = 0; k <= n; k++) o.push(at(r0, k / n)); for (let k = n; k >= 0; k--) o.push(at(r1, k / n)); return o; }
/** 一块的中心和朝向（−t 朝圆心）、大约的半长半宽 */
export const mid = (q: Block): { c: P; g: number; a: number; b: number } => { const am = (q.a0 + q.a1) / 2, rm = (q.r0 + q.r1) / 2; return { c: polar(am, rm), g: am - PI / 2, a: (q.a1 - q.a0) * q.r0 / 2 - 16, b: (q.r1 - q.r0) / 2 - 12 }; };
/** 一户合院：中心、朝向（−t 是大门）、半宽、半深 */
export interface Yard { x: number; z: number; g: number; w: number; d: number; seed: number; k: 'home' | 'big' | 'store'; }
export interface Lane { p: P[]; hw: number; main?: boolean }
/** 把一块排成合院：一圈圈的巷子，巷子两边各一排，大门朝巷 */
export function yards(q: Block): { yards: Yard[]; lanes: Lane[]; shops: { x: number; z: number; g: number }[] } {
  const out: Yard[] = [], lanes: Lane[] = [], shops: { x: number; z: number; g: number }[] = [], R0 = q.r0 + 8, R1 = q.r1 - 8, n = max(1, round((R1 - R0) / 62)), dr = (R1 - R0) / n, road = (a: number) => { const k = round(a / (PI / 4)); return abs(a - k * PI / 4) < 1e-6 && k % 2 === 0; }, s0 = side(q.a0) + (road(q.a0) ? 16 : 1.5), s1 = side(q.a1) + (road(q.a1) ? 16 : 1.5);
  for (let k = 0; k < n; k++) {
    const r0 = R0 + k * dr, rm = r0 + dr / 2, e0 = q.a0 + s0 / rm, e1 = q.a1 - s1 / rm, arc = (r: number, m = 7): P[] => Array.from({ length: m }, (_, i) => polar(q.a0 + (q.a1 - q.a0) * i / (m - 1), r)); if (k) lanes.push({ p: arc(r0), hw: 2.7 });
    const D = (dr - 6) / 4 - .25; for (const f of [-1, 1]) { const r = rm + f * (D + .2); let a = e0, i = 0; while (true) { const h = hash3(i, k * 2 + (f > 0 ? 1 : 0), q.seed), big = h > .93, w = big ? 17 : 11 + (h * 7 % 1) * 3.4, st = (w * 2 + 1) / r; if (a + st > e1) break; if (hash3(i, k, q.seed + 5) > .025) { const am = a + st / 2, c = polar(am, r); out.push({ x: c[0], z: c[1], g: am - PI / 2 + (f > 0 ? PI : 0), w, d: D, seed: (floor(h * 65535) ^ (i * 77 + k * 1301)) & 65535, k: big ? 'big' : h < .05 ? 'store' : 'home' }); } a += st; i++; if (i % 9 === 0) a += 4.6 / r; } }
  }
  /* 大路两边是铺子，门脸朝大路 */ for (const [a, f] of [[q.a0, 1], [q.a1, -1]] as const) if (road(a)) for (let r = R0 + 6; r < R1 - 6; r += 11.6) { const o = side(a) + 7.4, x = cos(a) * r - sin(a) * o * f, z = sin(a) * r + cos(a) * o * f; if (hash3(round(r), q.i, 77) > .06) shops.push({ x, z, g: a + (f > 0 ? 0 : PI) }); }
  return { yards: out, lanes, shops };
}
