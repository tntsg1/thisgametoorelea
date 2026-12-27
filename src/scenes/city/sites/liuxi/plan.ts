// 柳溪镇的规划数据。坐标 ll:118.918,24.546，米，x 向东、z 向南，海在东边。只放数据和几何，不画东西。
// 写到的（918–919）：跃马行省有个柳溪镇，也在海边；镇上的渔民出海打鱼，打来的鱼要先分给镇长家，自己卖不了几个钱，孩子没有书念；一个老渔夫在船上用收音机听见广播，出去看了一趟，回来就带着全家搬走了；后来这一带的人整个聚居地整个聚居地地往外搬。
// 推测的：镇子多大、溪怎么流、街怎么走、镇长家和鱼棚在哪儿、旧公路、哪一章开始有人搬、哪一章搬空。房子照这片海岸真实的老渔镇来：条石墙、红瓦、平石屋顶，瓦上压石头防台风；墙里嵌蚵壳的是更老的房子。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Path, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { plots, type Plot } from '../jcvillage/settle.ts';
import { dem } from './dem.ts';

export const SITE = 'll:118.918,24.546', BOX: [number, number, number, number] = [-1090, -1090, 1090, 1090];
/** go 老渔夫一家搬走；thin 走了一半；empty 搬空；old 空了一两年，瓦掉了、路长草 */
export const T = { go: 880, thin: 905, empty: 918, old: 1000 } as const;
export const ALL = Object.values(T) as number[];
const hyp = Math.hypot;

// ───────── 海岸 ─────────
const RAW = Array.from({ length: 111 }, (_, i) => { const z = -1100 + i * 20; let a = -200; while (a < 900 && dem(a, z) >= 0) a += 5; return a; });
const SM = RAW.map((_, i) => { let s = 0, n = 0; for (let k = -4; k <= 4; k++) if (RAW[i + k] !== undefined) { s += RAW[i + k]; n++; } return s / n; });
/** 水边在哪个 x */ export const shoreX = (z: number): number => { const u = clamp((z + 1100) / 20, 0, 109.999), i = Math.floor(u); return mix(SM[i], SM[i + 1], u - i) + 7 * wn(z, 40, 120, 881) + 2.4 * wn(z, 90, 31, 882); };
/** 离水边多远，陆地上是正数。岸线是斜的，按坡度折一下 */ export const inland = (x: number, z: number): number => (shoreX(z) - x) * .93;

// ───────── 柳溪 ─────────
/** x、z、水位、半宽。上游是老水塘，下游是一个进潮水的小湾，渔船在里面躲风 */
export const BROOK: [number, number, number, number][] = [[-850, -386, 3.7, 2.6], [-760, -338, 3.3, 2.8], [-660, -352, 2.8, 3], [-570, -396, 2.4, 3.2], [-480, -372, 2, 3.4], [-400, -286, 1.7, 3.6], [-310, -228, 1.35, 3.8], [-215, -256, 1, 4.2], [-120, -290, .7, 4.6], [-40, -250, .4, 5], [28, -178, .15, 6.2], [104, -142, 0, 9], [176, -156, 0, 19], [238, -176, 0, 27], [298, -168, 0, 25], [348, -150, 0, 14], [400, -138, 0, 15], [470, -128, 0, 26]];
/** 把折线磨圆 */
export function curve(p: number[][], n = 6): number[][] { const o: number[][] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } } o.push([...p[p.length - 1]]); return o; }
export const STREAM = curve(BROOK), POND = { x: -905, z: -404, r: 54, lv: 3.72 } as const;
const line = STREAM.map(q => [q[0], q[1]] as P), lvP = new Path([line], 260, STREAM.map(q => q[2])), hwP = new Path([line], 260, STREAM.map(q => q[3]));
export interface Bank { d: number; lv: number; hw: number }
export function brookAt(x: number, z: number): Bank | undefined { const a = lvP.near(x, z), p = hyp(x - POND.x, (z - POND.z) * 1.3) - POND.r - 11 * wn(x, z, 46, 884); const c = a ? { d: a.d - hwP.near(x, z)!.v - (a.d < 60 ? .9 * wn(x, z, 19, 883) : 0), lv: a.v, hw: hwP.near(x, z)!.v } : undefined; if (p < 60 && (!c || p < c.d)) return { d: p, lv: POND.lv, hw: POND.r }; return c; }
export const brookD = (x: number, z: number): number => brookAt(x, z)?.d ?? 1e4;
/** 溪上第 u 段（可以是小数）的点和下游方向 */
export function along(u: number): { x: number; z: number; g: number; hw: number; lv: number } { const v = clamp(u * 6, 0, STREAM.length - 1.001), i = Math.floor(v), k = v - i, a = STREAM[i], b = STREAM[i + 1]; return { x: mix(a[0], b[0], k), z: mix(a[1], b[1], k), g: Math.atan2(b[1] - a[1], b[0] - a[0]), hw: mix(a[3], b[3], k), lv: mix(a[2], b[2], k) }; }
/** 顺着溪走的线：e −1 是北岸，1 是南岸，离水边 gap 米 */
export const bank = (e: number, u0: number, u1: number, gap: number, step = .5): P[] => { const n = Math.max(1, Math.round((u1 - u0) / step)); return Array.from({ length: n + 1 }, (_, i) => { const q = along(u0 + (u1 - u0) * i / n), d = q.hw + gap; return [q.x - Math.sin(q.g) * e * d, q.z + Math.cos(q.g) * e * d] as P; }); };

// ───────── 街 ─────────
/** 离水边 d 米、顺着海岸走的线 */ const coast = (z0: number, z1: number, d: number, step = 40): P[] => { const n = Math.max(1, Math.round(Math.abs(z1 - z0) / step)); return Array.from({ length: n + 1 }, (_, i) => { const z = z0 + (z1 - z0) * i / n; return [shoreX(z) - d, z] as P; }); };
/** 石板桥、上游的木板桥、旧公路过溪的涵洞，写的是溪上的第几段 */ export const BRIDGE = 9.55, PLANK = 6.2, CULVERT = 4.62;
const br = along(BRIDGE), pk = along(PLANK), cv = along(CULVERT), off = (q: { x: number; z: number; g: number; hw: number }, e: number, d: number): P => [q.x - Math.sin(q.g) * e * (q.hw + d), q.z + Math.cos(q.g) * e * (q.hw + d)];
/** 集市的空地 */ export const SQUARE = { x: 58, z: -246, r: 25 } as const;
export interface Way { id: string; p: P[]; hw: number; stone?: boolean }
export const STREETS: Way[] = [
  { id: 'north', p: [...bank(-1, 4.9, 9.2, 11), [SQUARE.x - 20, SQUARE.z + 4], [SQUARE.x + 22, SQUARE.z + 6], [118, -214], [182, -224], [240, -238]], hw: 2.5, stone: true },
  { id: 'south', p: [...bank(1, 5.6, 11.1, 10), [168, -92], [226, -100], [290, -98]], hw: 2.4, stone: true },
  { id: 'seaN', p: coast(-655, -262, 92), hw: 2.5, stone: true }, { id: 'seaS', p: [[290, -98], ...coast(-60, 330, 94)], hw: 2.5, stone: true },
  { id: 'backN', p: [[SQUARE.x + 4, SQUARE.z - 22], ...coast(-330, -610, 168)], hw: 2 }, { id: 'backS', p: [[118, -74], ...coast(-10, 262, 176)], hw: 2 },
  { id: 'n1', p: [[shoreX(-356) - 92, -356], [shoreX(-356) - 168, -350], [-20, -372], [-88, -392]], hw: 1.8 }, { id: 'n2', p: [[shoreX(-474) - 92, -474], [shoreX(-470) - 168, -466], [4, -470]], hw: 1.7 }, { id: 'n3', p: [[shoreX(-590) - 92, -590], [shoreX(-590) - 168, -594]], hw: 1.6 },
  { id: 's1', p: [[shoreX(30) - 94, 30], [shoreX(30) - 176, 24], [142, 12], [72, -14]], hw: 1.8 }, { id: 's2', p: [[shoreX(142) - 94, 142], [shoreX(142) - 176, 148], [214, 156]], hw: 1.7 }, { id: 's3', p: [[shoreX(244) - 94, 244], [shoreX(244) - 176, 250]], hw: 1.6 },
  { id: 'gate', p: [[-92, -312], [-96, -346]], hw: 2.4, stone: true }, { id: 'w1', p: [bank(-1, 6.2, 6.3, 11)[0], [-218, -330], [-232, -398]], hw: 1.7 }, { id: 'w2', p: [bank(1, 7.3, 7.4, 10)[0], [-168, -206], [-150, -132], [-96, -92]], hw: 1.7 },
];
/** 出镇的土路：往西接内地 */ export const OUT: P[] = curve([bank(-1, 4.9, 5, 11)[0], [-476, -424], [-560, -446], [-660, -448], [-800, -486], [-940, -512], [-1090, -520]], 5).map(q => [q[0], q[1]] as P);
/** 战前的海滨公路：柏油碎了，还能走 */ export const OLD: P[] = [[-560, -1090], [-534, -820], [-506, -600], [cv.x - 26, cv.z - 100], [cv.x - 10, cv.z - 34], [cv.x + 10, cv.z + 34], [cv.x + 36, cv.z + 110], [-340, -60], [-290, 160], [-220, 410], [-136, 690], [-50, 1090]];
const sp = new Path(STREETS.map(s => s.p), 120), oldP = new Path([OLD], 200), outP = new Path([OUT], 200);
export const streetD = (x: number, z: number): number => sp.near(x, z)?.d ?? 1e4, oldD = (x: number, z: number): number => oldP.near(x, z)?.d ?? 1e4, outD = (x: number, z: number): number => outP.near(x, z)?.d ?? 1e4;
export const LINES: Line[] = [road('old', OLD, 3.4, RoadCls.St, { from: 1, ruin: .75, lamps: false, through: true }), road('out', OUT, 2.4, RoadCls.Dirt, { from: 1, ruin: .1, lamps: false, through: true })];
export const bridgeEnds: P[] = [off(br, -1, 9), off(br, 1, 8)], plankEnds: P[] = [off(pk, -1, 7), off(pk, 1, 7)], STONEBR = br, PLANKBR = pk, CULV = cv;

// ───────── 专门的场地 ─────────
/** 镇长家：红砖大厝，坐北朝南 */ export const MAYOR = { x: -98, z: -384, a: 25, b: 34 } as const;
/** 鱼棚：船靠岸先在这里过秤，镇长家的人拿走一份 */ export const SHED = { x: 214, z: -222, g: .18, a: 11, b: 5.2 } as const;
/** 老渔夫家：溪口北边沙嘴上 */ export const OLDMAN = { x: 282, z: -222, g: -.2 } as const;
/** 木栈桥：从南边沙滩伸进海里 */ export const PIER = { x: shoreX(-28) - 12, z: -28, g: -.06, L: 74 } as const;
/** 大榕树和井 */ export const TREE = { x: SQUARE.x - 6, z: SQUARE.z - 16 } as const, WELL: P[] = [[SQUARE.x + 14, SQUARE.z - 6], [-262, -346], [198, 22]];
/** 学堂：战前留下的小学，教室塌了一半，没有先生 */ export const SCHOOL = { x: -300, z: -90, g: .2, a: 21, b: 5.6 } as const;
/** 归规划管的地 */
export const HOLD: P[] = [[-1000, -470], [-900, -540], [-640, -560], [-420, -600], [-250, -560], [-120, -640], [40, -760], [230, -770], [330, -600], [400, -420], [470, -250], [520, -60], [600, 140], [680, 330], [620, 470], [380, 480], [170, 380], [20, 300], [-160, 200], [-380, 130], [-560, -40], [-720, -200], [-880, -290], [-1000, -350]];
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return (1 - smooth(-20, 90, sdPoly(HOLD, x, z) + 26 * wn(x, z, 130, 885))) * smooth(2, 60, e); };

// ───────── 房子 ─────────
export type Kind = 'gable' | 'flat' | 'oyster' | 'brick' | 'patch';
export interface House { x: number; z: number; g: number; a: number; b: number; fl: number; kind: Kind; seed: number; k: number; row: number; out: number }
const LOTS: [number, number, number][] = [[MAYOR.x, MAYOR.z, 46], [SHED.x, SHED.z, 17], [OLDMAN.x, OLDMAN.z, 13], [SQUARE.x, SQUARE.z - 2, 28], [SCHOOL.x, SCHOOL.z, 30], [SCHOOL.x - 6, SCHOOL.z + 24, 22]];
/** 沿街两边盖，前面一排紧挨着街，后面一排错开。走的时间按离海的远近和运气排 */
export const HOUSES: House[] = (() => {
  const o: House[] = [], r = rng(919), hit = (x: number, z: number, R: number): boolean => o.some(q => hyp(q.x - x, q.z - z) < (q.a + q.b) * .5 + R + 1.1) || LOTS.some(q => hyp(q[0] - x, q[1] - z) < q[2] + R * .7) || oldD(x, z) < 6 + R || outD(x, z) < 4 + R || brookD(x, z) < 6 + R || inland(x, z) < 58 + R || sdPoly(HOLD, x, z) > -34;
  for (const s of STREETS) { if (s.id === 'gate') continue; const main = s.id === 'north' || s.id === 'south' || s.id.startsWith('sea'); for (let i = 0; i + 1 < s.p.length; i++) { const [a, b] = [s.p[i], s.p[i + 1]], L = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; if (L < 9) continue; for (const e of [-1, 1]) for (const row of [0, 1]) { let v = 2 + r() * 3; while (v < L - 2) {
    const two = r() < (row ? .16 : .34), A = 3.9 + r() * 2.1, B = 3 + r() * .9, d = s.hw + 1.3 + B + row * (12.5 + r() * 3) + (row ? 0 : r() * 1.1), x = a[0] + ux * (v + A) - uz * e * d, z = a[1] + uz * (v + A) + ux * e * d, R = (A + B) * .5; v += A * 2 + (main && !row ? .9 + r() * 2.4 : 2.6 + r() * 7);
    if (r() < (row ? .42 : main ? .06 : .2) || streetD(x, z) < 1.7 + B || hit(x, z, R)) continue; const k = r(), kind: Kind = k < .36 ? 'gable' : k < .62 ? 'flat' : k < .75 ? 'oyster' : k < .88 ? 'brick' : 'patch';
    o.push({ x, z, g: Math.atan2(uz, ux) + (e > 0 ? 0 : Math.PI) + (r() - .5) * .1, a: A, b: B, fl: kind === 'patch' ? 1 : two || kind === 'flat' && r() < .5 ? 2 : 1, kind, seed: 919 + o.length * 7, k: r(), row, out: r() < .42 ? T.thin : T.empty });
  } } } } return o;
})();

// ───────── 田 ─────────
/** 溪两边的菜地、番薯地和香蕉园 */
export const FIELDS: Plot[] = plots({ box: { x0: -900, z0: -580, x1: 170, z1: 330 }, seed: 925, ang: .28, row: 1.3, b: [6, 11], a: [10, 24], bend: 34, path: 3, ok: (x, z) => sdPoly(HOLD, x, z) < -46 && brookD(x, z) > 9 && brookD(x, z) < 150 + 70 * wn(x, z, 240, 926) && streetD(x, z) > 9 && oldD(x, z) > 9 && outD(x, z) > 7 && inland(x, z) > 190 && LOTS.every(q => hyp(q[0] - x, q[1] - z) > q[2] + 4) && HOUSES.every(h => hyp(h.x - x, h.z - z) > h.a + 5) });

// ───────── 地面 ─────────
/** 沙滩、沙丘、丘后的平地。真实地形是二十米一格的缓坡，这里只补上海边该有的一道沙丘 */
export function shape(x: number, z: number): number {
  const real = dem(x, z), d = inland(x, z), n = noise2(x / 34, z / 34, 886), m = noise2(x / 11, z / 11, 887); if (d < -4) return Math.min(real, -.25 + d * .02);
  const beach = d < 0 ? d * .06 : 1.5 * smooth(0, 34, d) ** .9 + .5 * smooth(30, 44, d), dune = 1.05 * Math.exp(-(((d - 56) / 13) ** 2)) * (.62 + .5 * n), flat = Math.max(real, 2.05) + .1 * n; return mix(beach + dune, flat + dune, smooth(40, 78, d)) + (d > 6 ? .05 * m : 0);
}
export type { Plot };
export { clamp, dem, hyp, mix, noise2, rng, sdPoly, smooth, wn };
