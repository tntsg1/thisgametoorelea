// 馒头港的平面：海在东边。岸前一公里都是浅滩，码头是一座一千一百米的长栈桥，桥头平台顺着岸线摆在深水里。
// 局部坐标：s 顺着岸线朝南，t 朝内陆（西），d 是离基线多远。世界坐标 x = −t，z = s。
// 写到的：922 章荒滩上只有一座码头，两台现装的龙门吊、两艘集装箱货船、一堆开着门的集装箱，沙滩拉着隔离线；942–943 章有整齐的独栋小屋、活性水泥路、几家木材厂、库区、码头旁的广场、集中宿舍、新开发区和里面三十亩的安置区；943 章三千移民坐百米客轮到港。
// 推测的：每样东西的位置和尺寸、923 章起边住帐篷边盖房、贮木池、1000 章以后新开发区换成两三层的楼。
import { noise2, smooth } from '../../../../shared/noise.ts';
import { sdPoly, type P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:103.434,-0.566';
/** pier：船到之前码头和龙门吊已经装好等着（922 章的说法），所以提前一章出现 */
export const T = { pier: 921, land: 922, build: 923, town: 942, liner: 943, after: 944, mill: 948, late: 1000 } as const;
export const ALL = Object.values(T) as number[];
export const BOX: [number, number, number, number] = [-1990, -1790, 1790, 1940];
/** 岸线：真实地形里海拔为零的地方 */
const RAW = Array.from({ length: 129 }, (_, i) => { const s = -1600 + i * 25; let a = -700, t = a; while (t < 900 && dem(-t, s) < 0) t += 5; a = t - 5; let b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (dem(-m, s) < 0) a = m; else b = m; } return b; });
const avg = (w: number): number[] => RAW.map((_, i) => { let s = 0, n = 0; for (let k = -w; k <= w; k++) if (RAW[i + k] !== undefined) { s += RAW[i + k]; n++; } return s / n; }), SHORE = avg(2), BASE = avg(13);
const look = (A: number[], s: number): number => { const u = Math.max(0, Math.min(127.999, (s + 1600) / 25)), i = Math.floor(u), k = u - i; return A[i] + (A[i + 1] - A[i]) * k; };
export const shore = (s: number): number => look(SHORE, s);
/** 街道顺着的基线：岸线左右各三百米平均，弯得很缓 */
export const base = (s: number): number => look(BASE, s);
export const at = (s: number, d: number): P => [s, base(s) + d];
/** 离水边 d 米 */ export const by = (s: number, d: number): P => [s, shore(s) + d];
export const ang = (s: number): number => Math.atan2(base(s + 40) - base(s - 40), 80);
export const along = (s0: number, s1: number, d: number, step = 40): P[] => { const n = Math.max(1, Math.round(Math.abs(s1 - s0) / step)); return Array.from({ length: n + 1 }, (_, i) => at(s0 + (s1 - s0) * i / n, d)); };
export const strip = (s0: number, s1: number, d0: number, d1: number): P[] => [...along(s0, s1, d0), ...along(s1, s0, d1)];
/** 局部坐标换成世界坐标 */ export const W = (p: P[]): P[] => p.map(([s, t]) => [-t, s]);

/** 栈桥的位置、长度、桥面高；平台离岸多远（中线）、半宽、两头 */
export const PIER = 200, LEN = 1100, DECK = 3.6, HEAD = { off: 1120, w: 19, n: 190, rail: 16 };
/** 街道：沿岸路离基线九十五米，往里每五十二米一条 */
export const COAST = 95, STEP = 52, ROWS = 11, row = (k: number): number => COAST + k * STEP;
export const CROSS = [-960, -730, -500, -270, -40, 200, 440, 600, 760];
export const YARD = { s0: 18, s1: 424, d0: 108, d1: 252 }, PLAZA = { s0: 136, s1: 264, d0: 266, d1: 340 }, CAMP = { s0: 452, s1: 752, d0: 112, d1: 330 };
export const NEW = { s0: -800, s1: -60, d0: 680, d1: 1010 }, REFUGE = { s0: -330, s1: -130, d0: 684, d1: 786 };
export const MILL = { s0: 792, s1: 1080, d0: 60, d1: 470 }, POND = { s0: 905, s1: 985, d1: 128 };

const LAND: P[] = [[-300, -40], [700, -40], [680, 120], [-280, 120]], EARLY: P[] = [[-520, -40], [1040, -40], [1040, 380], [420, 420], [-500, 420]], TOWN: P[] = [[-990, -40], [1080, -40], [1080, 1000], [-830, 1030], [-990, 700]];
/** 砍掉了多少林子 0–1 */
export function cleared(x: number, z: number, ch: number): number { if (ch < T.land) return 0; const d = -x - base(z), q = ch < T.build ? LAND : ch < T.town ? EARLY : TOWN; return smooth(46, -26, sdPoly(q, z, d) - 34 + 20 * wn(x, z, 44, 21) + 40 * wn(x, z, 210, 22) - (ch < T.town ? 0 : 210) * Math.max(0, wn(x, z, 330, 23) - .1)); }
export const flat = (x: number, z: number): number => { const h = dem(x, z), k = smooth(1.2, 3, h); return h + k * (.18 * noise2(x / 46, z / 46, 71) + .07 * noise2(x / 13, z / 13, 72)); };
/** 平台四周挖深：0–1，外圈三百米过渡 */
export const basin = (x: number, z: number): number => { const o = x + shore(PIER) - HEAD.off, s = z - PIER; return smooth(300, 0, Math.max(0, Math.abs(s) - 230)) * smooth(-130, -45, o) * smooth(420, 120, o); };
/** 贮木池：从海滩切进来的一条方池子，漂着原木 */
export const pond = (x: number, z: number): number => { const d = -x - base(z); return smooth(-4, 3, Math.min(z - POND.s0, POND.s1 - z)) * smooth(3, -4, d - POND.d1) * smooth(-70, -20, -x - shore(z)); };
export const out = (x: number, z: number): number => Math.hypot((x + 100) / 1790, (z - 75) / 1770) + .05 * wn(x, z, 300, 3);
