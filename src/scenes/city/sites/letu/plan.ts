// 13 号避难所的地面：旧太空电梯基座围墙外西北约五公里，一片被沙子埋了半截的废城。坐标 ll:25.14718,0.64443，原点是下井的电梯，米，x 向东、z 向南。
// 写到的：越野车绕过几处电梯碎片，停在一栋废弃的大楼门口，二十多个穿外骨骼的士兵从废墟阴影里出来，然后带人走向避难所入口（986）；上面有特别审讯室，里面摆着手术台、记忆提取器和控制面板（987）；
//   年底起一直往这里搬家当，门外聚着大批人和设备，尤其是垃圾分拣流水线和回收再利用设施；一万一千名陆战队员、近千台人形装甲、自动炮台、无人机蜂房；掩体下面通地堡，指挥室要穿过暗道，柴油机供电（1046）；
//   三道防线，第三道就在避难所门口；第一、二道之间是钢筋混凝土的残骸，有战前的房屋，也有空间站的碎块，藏着蜂房和防空火力点；坦克停在高坡上开炮（1047）；战后设哨卡，拾荒者找来，卡车往拉文卡开；居民走出来，打算在这里建新聚居地（1048）；1050 撤走居民，关上大门。
// 推测：大楼的样子，三道防线离门多远。原文说阵地有上百公里长，这里压缩在三公里之内，只为了看得清。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { distLine, type P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:25.14718,0.64443', E = 3820;
/** 三年战争、搬家、挖防线、大军就位、决战、打扫战场、关门、人走光 */
export const T = { war: -1, move: 983, dig: 1036, up: 1045, fight: 1047, after: 1048, shut: 1050, calm: 1052 } as const;
export { clamp, dem, mix, smooth, wn, type P };
const { hypot, abs, cos, sin, max, min } = Math;

/** 废城的街道：竖的 x = GX + 409.6 n，横的 z = GZ − 370.8 n（往东略偏南） */ export const GX = -309.2, GZ = 94.9, DX = 409.58, DZ = 370.79;
/** 门口占的九个街区 */ export const PLOT = { x0: GX - DX, x1: GX + DX * 2, z0: GZ - DZ * 2, z1: GZ + DZ } as const;
/** 百米宽的战前公路，中线 */ export const WAY = GZ + DZ;
/** 第三道防线：绕着门口一圈 */ export const L3: P[] = [[-690, -596], [-640, -622], [452, -616], [486, -580], [484, 268], [440, 300], [64, 304], [-64, 304], [-640, 296], [-692, 250]];
/** 第二道：沿着街道围成一个方圈 */ const q0 = GX - DX * 3, q1 = GX + DX * 4, r0 = GZ - DZ * 4, r1 = GZ + DZ * 3; export const L2: P[] = [[q0, r0], [q1, r0 + 8], [q1, r1 + 8], [q0, r1]];
/** 第一道：荒漠里的一圈 */ export const R1 = 2520; export const ring1 = (a: number): P => { const r = R1 + 90 * sin(a * 3 + 1) + 46 * sin(a * 7 + 2); return [-40 + cos(a) * r, -30 + sin(a) * r]; };
/** 离第一道多远，圈外是正的 */ export const off1 = (x: number, z: number): number => { const a = Math.atan2(z + 30, x + 40), p = ring1(a); return hypot(x + 40, z + 30) - hypot(p[0] + 40, p[1] + 30); };
/** 进出的路：从公路往北到大楼门口；公路两头出阵地 */ export const DRIVE: P[] = [[8, WAY], [4, 330], [-3, 180], [0, 62]];
/** 决战时的两个突破口：北边和南边（弧度） */ export const GAP: readonly [number, number][] = [[-Math.PI / 2 + .09, .075], [Math.PI / 2 + .13, .085]];
export const inPlot = (x: number, z: number, m = 0): boolean => x > PLOT.x0 - m && x < PLOT.x1 + m && z > PLOT.z0 - m && z < PLOT.z1 + m;

// ───────── 地面 ─────────
let mean: number | undefined;
/** 门口那一片的平均高度 */ const flat = (): number => { if (mean === undefined) { let s = 0, n = 0; for (let x = -260; x <= 260; x += 40) for (let z = -220; z <= 200; z += 40) { s += dem(x, z); n++; } mean = s / n; } return mean; };
export const LV = (): number => flat();
/** 门口整平大半；各个场院只压掉一半起伏，路顺着沙丘走 */
export function plain(x: number, z: number): number {
  const h = dem(x, z) + .28 * wn(x, z, 58, 41) + .1 * wn(x, z, 19, 42), d = max(max(PLOT.x0 - x, x - PLOT.x1), max(PLOT.z0 - z, z - 330)), c = hypot(x, z * 1.1); let v = mix(h, mix(h, flat(), .62), smooth(150, -40, d)); v = mix(v, flat(), smooth(190, 96, c)); return v;
}
/** 炮弹坑和核爆以后的弹坑，只在突破口附近 */
export const scars: readonly [number, number, number][] = GAP.flatMap(([a], g) => Array.from({ length: 26 }, (_, i): [number, number, number] => { const u = Math.sin(i * 12.9 + g * 7.1) * 43758.5, w = Math.sin(i * 78.2 + g * 3.3) * 12543.1, k = u - Math.floor(u), j = w - Math.floor(w), r = 640 + 2150 * k, s = a + (j - .5) * (.16 + .1 * k); return [cos(s) * r - 40, sin(s) * r - 30, 6 + 17 * ((k * 7.3 + j * 3.1) % 1) ** 2]; }));
export const pits = (x: number, z: number): number => { let h = 0; for (const [a, b, R] of scars) { const dx = x - a, dz = z - b; if (abs(dx) > R * 1.8 || abs(dz) > R * 1.8) continue; const d = hypot(dx, dz) / R; if (d < 1.7) h += d < 1 ? -R * .32 * (1 - d * d) + R * .07 * d : R * .07 * (1.7 - d) / .7; } return h; };
/** 踩硬的地方：0–1 */
export function trod(x: number, z: number, ch: number): number {
  if (ch < T.move) return 0; let k = smooth(9, 3, distLine(DRIVE, x, z) - 8); if (inPlot(x, z) && z < 330) k = max(k, .5 * smooth(-.1, .5, wn(x, z, 120, 43) + .5 * wn(x, z, 31, 44)) + .5 * smooth(230, 120, hypot(x, z)));
  if (ch >= T.dig) { const o = abs(off1(x, z)); k = max(k, .8 * smooth(26, 8, o)); if (abs(x) < 1700 && abs(z) < 1500) k = max(k, .7 * smooth(16, 6, distLine([...L2, L2[0]], x, z))); } return clamp(k * (ch >= T.calm ? .5 : 1));
}
export const hypotD = (x: number, z: number): number => hypot(x, z);
