// 凯旋城（422–1063）：威兰特行省的首府，执政官和元帅都在这里。坐标系 kaixuan:，米，x 向东、z 向南。
// 写到的（括号里是章号）：占地上百平方公里，人口以百万计（925）；地面全是大理石的古典房子（935）；全城最高的是光荣院，一座削平的大理石山，一千多级台阶托着十几米高的拱门（925、926）；
// 有城墙，从光荣院坐车二十多分钟看得见（935）；靠城墙的军营一片混凝土房子，最里面的圆房子底下是 3 号避难所（935）；到处立着英雄和禁卫军的雕像（939）；港口以散货为主，仓库和码头之间用传送带（904）；
// 近海防卫舰队有驱逐舰（936）；停钢铁飞艇的空港（515）；从东边来的铁路（937、939）；军事学院（498）、法院（846）、陆军装备研究所（426）、装备制造局（878）；郊区住着普通市民（498、859）。
// 推测的：石山和台阶朝哪边、街怎么走、每个机构的具体位置、城墙的走线和高度、海峡怎么拐进来、楼有几层。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Field, Path, area2, areaOf, bbox, centroid, curve, distLine, inside, rayTo, sdPoly, type P, type Poly } from '../../poly.ts';
import { RoadCls, Z, cutBy, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export { clamp, mix, noise2, rng, smooth, wn, sdPoly, distLine, inside, areaOf, bbox, centroid };
export const { PI, cos, sin, hypot, abs, max, min, round, floor, atan2, ceil, sqrt } = Math, TAU = PI * 2;
export const SITE = 'kaixuan:', BOX: [number, number, number, number] = [-16500, -9500, 8500, 17000];
/** 会变样的章号：全城举火把上街（924–927 夜里）、葬礼的筹备（929–936）、台阶上宣战（964）、冬夜举火（1060）、婚礼（1063） */
export const T = { torch: 924, quiet: 928, mourn: 929, calm: 937, war: 964, peace: 966, winter: 1060, wedding: 1063 } as const;
/** 这一章夜里街上是不是举着火把 */ export const torches = (ch: number): boolean => ch >= T.torch && ch < T.quiet || ch >= T.winter && ch < T.wedding;

// ───────── 光荣院所在的石山，也是全城街网的中心 ─────────
/** 山的中心和朝向：主台阶朝南偏东十一度，对着港口 */
export const H: P = [-2200, 2600], A = -.2; const CA = cos(A), SA = sin(A);
/** 山的局部坐标（s 往东，t 往南，台阶在 +t 一侧）和世界坐标互换 */
export const U = (s: number, t: number): P => [H[0] + CA * s - SA * t, H[1] + SA * s + CA * t], L = (x: number, z: number): P => [CA * (x - H[0]) + SA * (z - H[1]), -SA * (x - H[0]) + CA * (z - H[1])];
export const us = (p: P[]): P[] => p.map(q => U(q[0], q[1])), rect = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]], lot = (s0: number, t0: number, s1: number, t1: number): P[] => us(rect(s0, t0, s1, t1));
/** 山顶平台：比山脚的广场高一百六十五米。台阶一千零五十六级，分十二段 */
export const FOOT = 27, FLIGHTS = 12, STEP = { n: 88, rise: .1563, run: .32, land: 9.4 } as const, TOP = FOOT + FLIGHTS * STEP.n * STEP.rise;
/** 平台下面一圈石砌的高台，多高 */ export const WALLH = 25;
/** 台阶从 t0 到 t1，半宽 w */ export const STAIR = { t0: 168, t1: 168 + FLIGHTS * (STEP.n * STEP.run + STEP.land), w: 31 } as const;
/** 平台的轮廓（局部坐标），切掉四角 */
export const MESA: P[] = [[-236, -190], [-190, -236], [190, -236], [236, -190], [236, 104], [196, 146], [74, 146], [74, 168], [-74, 168], [-74, 146], [-196, 146], [-236, 104]];
/** 山脚到哪里为止 */ export const HILL: P[] = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, k = 1 + .05 * noise2(cos(a) * 2, sin(a) * 2, 5); return [cos(a) * 560 * k, 10 + sin(a) * (sin(a) > 0 ? 590 : 540) * k] as P; });
/** 山脚的检阅广场 */ export const PLAZA = { s: 260, t0: 640, t1: 850, y: FOOT } as const;

// ───────── 岸线：城南的海峡是场地自己挖通的，接到西边的外海 ─────────
/** 北岸的岸壁：先是商港，过了城墙是军港。都是直的 */
export const PORT = { a: [-60, 8715] as P, b: [-3800, 10095] as P, y: 3.6 }, NAVY = { a: [-3800, 10095] as P, b: [-8230, 11075] as P, y: 3.6 };
export interface Front { x: number; z: number; a: number; len: number }
/** 岸壁的局部坐标：s 沿岸壁从西往东，+t 是水，−t 是陆地 */
const front = (a: P, b: P): Front => ({ x: b[0], z: b[1], a: atan2(a[1] - b[1], a[0] - b[0]), len: hypot(a[0] - b[0], a[1] - b[1]) });
export const portF = front(PORT.a, PORT.b), navyF = front(NAVY.a, NAVY.b);
export const inF = (f: Front, x: number, z: number): P => { const c = cos(f.a), d = sin(f.a), u = x - f.x, v = z - f.z; return [c * u + d * v, -d * u + c * v]; }, outF = (f: Front, s: number, t: number): P => { const c = cos(f.a), d = sin(f.a); return [f.x + c * s - d * t, f.z + d * s + c * t]; };
/** 码头后面的场地有多深 */ export const BACK = { port: 470, navy: 430 } as const;
const slab = (f: Front, back: number, x: number, z: number): number => { const [s, t] = inF(f, x, z); return max(-s, s - f.len, t, -t - back); };
export const portD = (x: number, z: number): number => slab(portF, BACK.port, x, z), navyD = (x: number, z: number): number => slab(navyF, BACK.navy, x, z);
/** 海峡的水面 */
const EAST: P[] = curve([[4650, -9900], [4560, -7000], [4480, -5000], [4700, -3500], [4860, -2300], [4680, -1000], [4330, 100], [3730, 1200], [3450, 1950], [2500, 2960], [1760, 3740], [1160, 4540], [830, 5300], [560, 6300], [340, 7300], [150, 8150], [-20, 8620]], 160), WEST: P[] = curve([NAVY.b, [-9400, 11250], [-10900, 11680], [-12600, 11830], [-15000, 11720], [-18600, 11600]], 160).slice(1);
const SOUTH: P[] = curve([[-10200, 18600], [-10100, 16100], [-9850, 14950], [-9200, 14020], [-7600, 13350], [-5200, 12900], [-3000, 12350], [-900, 11550], [900, 10700], [2400, 9500], [3500, 8050], [4900, 6950], [6150, 5700], [6500, 4400], [8300, 3000], [9900, 2600]], 160);
export const CHANNEL: P[] = [...EAST, PORT.a, PORT.b, ...[NAVY.b], ...WEST, [-18600, 18600], ...SOUTH, [9900, -9900]];
/** 离岸多远，水里是负数。两处码头是直的，城前是石砌的堤岸，其余的岸线有进退 */
const chanF = new Field(-17800, -9700, 8800, 18200, 40, (x, z) => { const d = sdPoly(CHANNEL, x, z), hard = smooth(40, 420, min(portD(x, z), navyD(x, z))) * smooth(120, 900, sdPoly(CITY, x, z)); return d > 1500 || d < -1500 ? d : d + (46 * wn(x, z, 620, 11) + 20 * wn(x, z, 170, 12)) * hard; });
export const chanD = (x: number, z: number): number => chanF.at(x, z), shoreD = chanD;

// ───────── 地面 ─────────
const near0 = (d: number, u: number, v: number): number => 1 - smooth(u, v, d);
export { near0 };
/** 空港：城北一块高地压平 */
export const AIR = { x: -1700, z: -6500, a: .06, w: 1050, d: 520, y: 45 } as const; export const inA = (x: number, z: number): P => { const c = cos(AIR.a), d = sin(AIR.a), u = x - AIR.x, v = z - AIR.z; return [c * u + d * v, -d * u + c * v]; }, outA = (s: number, t: number): P => { const c = cos(AIR.a), d = sin(AIR.a); return [AIR.x + c * s - d * t, AIR.z + d * s + c * t]; };
export const airD = (x: number, z: number): number => { const [s, t] = inA(x, z); return max(abs(s) - AIR.w, abs(t) - AIR.d); };
/** 禁卫府：靠着西墙。局部坐标 s 往东、t 往南 */
export const GUARD = { x: -7198, z: 4791, a: -.2, w: 470, d: 380, y: 50 } as const; export const inG = (x: number, z: number): P => { const c = cos(GUARD.a), d = sin(GUARD.a), u = x - GUARD.x, v = z - GUARD.z; return [c * u + d * v, -d * u + c * v]; }, outG = (s: number, t: number): P => { const c = cos(GUARD.a), d = sin(GUARD.a); return [GUARD.x + c * s - d * t, GUARD.z + d * s + c * t]; };
export const guardD = (x: number, z: number): number => { const [s, t] = inG(x, z); return max(abs(s) - GUARD.w, abs(t) - GUARD.d); };
/** 军事学院：西北的高坡上 */
export const SCHOOL = { x: -6600, z: 700, a: .22, w: 420, d: 300, y: 80 } as const; export const inS = (x: number, z: number): P => { const c = cos(SCHOOL.a), d = sin(SCHOOL.a), u = x - SCHOOL.x, v = z - SCHOOL.z; return [c * u + d * v, -d * u + c * v]; }, outS = (s: number, t: number): P => { const c = cos(SCHOOL.a), d = sin(SCHOOL.a); return [SCHOOL.x + c * s - d * t, SCHOOL.z + d * s + c * t]; };
export const schoolD = (x: number, z: number): number => { const [s, t] = inS(x, z); return max(abs(s) - SCHOOL.w, abs(t) - SCHOOL.d); };
/** 火车站：尽头式，站房朝西南，股道往东北出城 */
export const STATION = { x: 1080, z: 420, a: -1.2, w: 105, len: 620, y: 14 } as const; export const inT = (x: number, z: number): P => { const c = cos(STATION.a), d = sin(STATION.a), u = x - STATION.x, v = z - STATION.z; return [c * u + d * v, -d * u + c * v]; }, outT = (s: number, t: number): P => { const c = cos(STATION.a), d = sin(STATION.a); return [STATION.x + c * s - d * t, STATION.z + d * s + c * t]; };
export const stationD = (x: number, z: number): number => { const [s, t] = inT(x, z); return max(-s - 90, s - STATION.len, abs(t) - STATION.w); };

/** 石山的高度：平台、修成几层台地的崖壁、碎石坡。返回比四周高多少（0–1） */
const mesaF = new Field(-3300, 1500, -1100, 3800, 6, (x, z) => { const [s, t] = L(x, z); return sdPoly(MESA, s, t); });
export const mesaD = (x: number, z: number): number => mesaF.at(x, z);
export const hillAt = (x: number, z: number, y0: number): number => {
  const d = mesaD(x, z); if (d <= 0) return TOP; const [s, t] = L(x, z); if (d > 520) return y0; const a = atan2(t, s), w = 330 + 46 * noise2(cos(a) * 2.1, sin(a) * 2.1, 5) + 26 * noise2(cos(a) * 6, sin(a) * 6, 6), u = d / w; if (u >= 1) return y0;
  /* 三道崖，崖脚各有一条绕山的台地；石头是一块块采下来的，边上留着直棱 */ const q = u + .035 * wn(x, z, 46, 7) + .015 * wn(x, z, 14, 8), f = q < .2 ? 1 - .36 * smooth(0, .17, q) : q < .46 ? .64 - .03 * smooth(.2, .27, q) - .27 * smooth(.27, .43, q) : q < .72 ? .34 - .03 * smooth(.46, .52, q) - .18 * smooth(.52, .69, q) : .13 * (1 - smooth(.72, 1, q));
  let h = mix(y0, TOP - WALLH + 1, clamp(f)); /* 高台里面：边上几米往下收，外面贴着石墙的脚 */ if (d < 0) h = mix(TOP, h, smooth(-5, -.5, d)); /* 台阶两边修成斜面 */ const e = abs(s) - STAIR.w - 7; if (t > STAIR.t0 - 30 && e < 60) { const r = stairY(t); h = mix(r - 3.2, h, smooth(-2, 60, e)); } return h;
};
/** 主台阶某处的高度：一段台阶、一段平台交替 */
export const stairY = (t: number): number => { const run = STEP.n * STEP.run, one = run + STEP.land, u = (STAIR.t1 - t) / one; if (u <= 0) return FOOT; if (u >= FLIGHTS) return TOP; const k = floor(u), f = (u - k) * one; return FOOT + (k + clamp(f / run)) * STEP.n * STEP.rise; };

/** 没有码头坑、没有石山的地面 */
export function base(x: number, z: number): number {
  let h = dem(x, z); const c = chanD(x, z);
  if (c < 1100) { /* 海峡两岸：水里十来米深，岸上先是一条缓坡，再接到原来的高地 */ const port = min(portD(x, z), navyD(x, z)), bank = c < 0 ? -11.5 * smooth(0, -260, c) - 1.4 * smooth(0, -14, c) : 2.2 + 26 * smooth(0, 560, c) + 26 * smooth(420, 1100, c); h = c < 0 ? min(h, bank) : min(h, mix(bank, h, smooth(300, 1100, c))); if (c > 0 && port > 0) h = max(h, min(2.4, 1.2 + c * .02)); }
  const p = L(x, z), q = hypot(p[0], p[1] - 200); if (q < 1500) h = mix(h, FOOT - .006 * max(0, p[1] - 850), near0(min(hypot(p[0], p[1]) - 640, max(abs(p[0]) - 575, p[1] - 872, 560 - p[1])) /* 山脚一圈，加上广场和两边的机关 */, 0, 520));
  if (x > 1100 && x < 2800 && z > -5100 && z < -3500) h = mix(h, 16.4, near0(max(abs(x - 1950) - 335, abs(z + 4290) - 305), 0, 300)); /* 装备制造局的厂区：长厂房要落在平地上 */
  const a = airD(x, z); if (a < 420) h = mix(h, AIR.y, near0(a, 0, 400)); const g = guardD(x, z); if (g < 220) h = mix(h, GUARD.y, near0(g, 0, 210)); const s = schoolD(x, z); if (s < 260) h = mix(h, SCHOOL.y, near0(s, 0, 250)); const t = stationD(x, z); if (t < 200) h = mix(h, STATION.y, near0(t, 0, 190));
  const n = min(portD(x, z), navyD(x, z)); if (n < 330 && c > 0) h = mix(h, PORT.y, near0(n, 0, 320)); return h;
}
// ───────── 城墙 ─────────
/** 从东边海湾的岸上起，往北、往西、往南绕，到两个港之间的岸壁为止 */
export const WALL: P[] = [[4800, -2420], [3350, -3080], [1250, -3560], [-1300, -3700], [-3900, -3330], [-6150, -2130], [-7650, -250], [-8280, 2200], [-8240, 4900], [-7520, 7000], [-6150, 8650], [-4650, 9420], [-3893, 9842]];
/** 城里的范围：墙和岸线围起来 */
export const CITY: P[] = [...WALL, PORT.b, PORT.a, [150, 8150], [340, 7300], [560, 6300], [830, 5300], [1160, 4540], [1760, 3740], [2500, 2960], [3450, 1950], [3730, 1200], [4330, 100], [4680, -1000], [4860, -2300]];
const wallP = new Path([WALL], 900); export const wallD = (x: number, z: number): number => wallP.near(x, z)?.d ?? 1e4;
const cityF = new Field(BOX[0], BOX[1], 5200, 11000, 50, (x, z) => sdPoly(CITY, x, z)); export const cityD = (x: number, z: number): number => x > 5100 || z > 10900 ? 1e4 : cityF.at(x, z);

// ───────── 路：老城是方格，外面是放射大道和环路 ─────────
/** 街网的中心：山脚广场的正中 */ export const MID = { t: 745 } as const, HUB: P = U(0, MID.t); const RAD = PI / 180;
const ray = (a: number, r: number): P => U(cos(a) * r, MID.t + sin(a) * r);
/** 城区的里边：贴着城墙、岸壁、海湾岸边的一圈路 */
const INNER: P[] = WALL.slice(1, 12).map(([x, z]) => { const d = hypot(x - H[0], z - H[1] - 400), k = 1 - 78 / d; return [H[0] + (x - H[0]) * k, H[1] + 400 + (z - H[1] - 400) * k] as P; });
const QUAYR: P[] = [outF(portF, 90, -BACK.port - 26), outF(portF, 2000, -BACK.port - 26), outF(portF, portF.len - 330, -BACK.port - 26)], BUND: P[] = [[-190, 8000], [140, 7230], [350, 6250], [610, 5230], [950, 4430], [1580, 3590], [2330, 2800], [3230, 1850], [3520, 1080], [4110, 10], [4450, -1060], [4560, -2080]];
export const RIM: P[] = [...INNER, ...QUAYR, ...BUND];
/** 环路离中心多远。a 是局部坐标里的角度，0 朝东，90 度朝南 */
const R1 = (a: number): number => { const c = cos(a), d = sin(a), A0 = (c / 1220) ** 2 + (d / 1530) ** 2, B0 = 2 * d * 105 / 1530 ** 2, C0 = (105 / 1530) ** 2 - 1; return (-B0 + sqrt(B0 * B0 - 4 * A0 * C0)) / 2 / A0; };
const R2 = (a: number): number => 2820 + 120 * sin(2 * a + 1), R3 = (a: number): number => 4480 + 160 * sin(2 * a + .4), world = (a: number): P => [cos(a + A), sin(a + A)];
const RR = (a: number): number => { const [x, z] = world(a); return rayTo(RIM, HUB[0], HUB[1], x, z); }, RW = (a: number): number => { const [x, z] = world(a); let r = rayTo(CITY, HUB[0], HUB[1], x, z); if (a * 1 < -1e9) r = 0; return r + 44; };
/** 八条通到城墙的大道，两边一共宽一百米，站得下百万人（925 章的呼喊；条数和宽度是推测） */ export const GRAND_HW = 50;
/** 放射大道：角度（度）、弯多少、出不出城门 */
export const SPOKES: { id: string; a: number; k: number; gate?: boolean; hw: number }[] = [
  { id: 'axisE', a: 0, k: 0, hw: GRAND_HW }, { id: 'ene', a: -25, k: .03, hw: 11 }, { id: 'nne', a: -47, k: -.025, gate: true, hw: GRAND_HW }, { id: 'n', a: -74, k: .03, gate: true, hw: 15 }, { id: 'nnw', a: -95, k: -.03, hw: GRAND_HW }, { id: 'nw', a: -116, k: .035, gate: true, hw: 13 }, { id: 'wnw', a: -148, k: -.03, hw: GRAND_HW }, { id: 'axisW', a: -180, k: 0, gate: true, hw: GRAND_HW },
  { id: 'sw', a: -205, k: .03, gate: true, hw: 13 }, { id: 'ssw', a: -231, k: -.03, hw: GRAND_HW }, { id: 'sws', a: -251, k: .02, hw: 11 }, { id: 'axisS', a: -270, k: 0, hw: GRAND_HW }, { id: 'sse', a: -298, k: .03, hw: 12 }, { id: 'se', a: -329, k: -.02, hw: GRAND_HW }, { id: 'axisE', a: -360, k: 0, hw: GRAND_HW }];
const bend = (i: number, r: number): number => SPOKES[i].a * RAD + SPOKES[i].k * sin((r - 1400) / 1300);
/** 一条大道和一条环路的交点 */
const cross = (i: number, R: (a: number) => number): number => { let r = R(SPOKES[i].a * RAD); for (let k = 0; k < 6; k++) r = R(bend(i, r)); return r; };
const alongS = (i: number, r0: number, r1: number): P[] => { const n = max(1, round((r1 - r0) / 320)); return Array.from({ length: n + 1 }, (_, k) => { const r = mix(r0, r1, k / n); return ray(bend(i, r), r); }); };
const alongR = (i: number, R: (a: number) => number): P[] => { const r0 = cross(i, R), r1 = cross(i + 1, R), a0 = bend(i, r0), a1 = bend(i + 1, r1), n = max(2, round(abs(a1 - a0) * r0 / 260)); return Array.from({ length: n + 1 }, (_, k) => { const a = mix(a0, a1, k / n); return ray(a, k === 0 ? r0 : k === n ? r1 : R(a)); }); };
/** 城外的几道：外环路、田的边上、场地的边上 */
const far = (d: number) => (a: number): number => RW(a) + d, EDGE = (a: number): number => { const [x, z] = world(a); return rayTo([[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUB[0], HUB[1], x, z); };
const rings: { R: (a: number) => number; hw: number }[] = [{ R: R1, hw: 14 }, { R: R2, hw: 14 }, { R: R3, hw: 13 }, { R: RR, hw: 8 }], outer: { R: (a: number) => number; hw: number }[] = [{ R: RW, hw: 5 }, { R: far(1300), hw: 7 }, { R: far(3300), hw: 4 }, { R: EDGE, hw: 0 }];
/** 第 i 个扇区里有没有第三环：海湾一侧离水太近，没有 */
const has3 = (i: number): boolean => min(cross(i, RR) - cross(i, R3), cross(i + 1, RR) - cross(i + 1, R3)) > 420;
const cell = (i: number, a: { R: (a: number) => number; hw: number }, b: { R: (a: number) => number; hw: number }): Poly => {
  const lo = alongR(i, a.R), hi = alongR(i, b.R).reverse(), s1 = alongS(i + 1, cross(i + 1, a.R), cross(i + 1, b.R)).slice(1, -1), s0 = alongS(i, cross(i, a.R), cross(i, b.R)).reverse().slice(1, -1), p = [...lo, ...s1, ...hi, ...s0], e = [...lo.slice(1).map(() => a.hw), ...Array(s1.length + 1).fill(SPOKES[i + 1].hw), ...hi.slice(1).map(() => b.hw), ...Array(s0.length + 1).fill(SPOKES[i].hw)]; return { p, e };
};
const ok = { ruin: 0, through: true } as const;
/** 老城的方格街（局部坐标）：前面四条横街，后面六条直街 */
const GT = [868, 1240, 1610, 2010], GS = [-880, -580, -285, 285, 580, 880], inR1 = (p: P[], id: string, hw: number): Line => ({ id, pts: us(p), hw, cls: hw > 9 ? RoadCls.Art : RoadCls.St, ...ok }), chord = (t: number): number => 1220 * sqrt(max(0, 1 - ((t - 640) / 1530) ** 2)) - 12, drop = (s: number): number => 640 + 1530 * sqrt(max(0, 1 - (s / 1220) ** 2)) - 12;
const HILLRD: P[] = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return U(cos(a) * 655, 10 + sin(a) * 640); });
/** 大道在老城里的一段：从第一环一直接到山脚的环路或广场边上。比外面窄一点（八十米）；东西两条在广场两侧的机关楼之间再收到四十四米，楼一栋不拆（走向是推测） */
export const IN_HW = 40, GATE_HW = 22;
const atHill = (i: number): number => { let r = cross(i, R1); for (; r > 0; r -= 4) { const [s, t] = L(...ray(bend(i, r), r)); if ((s / 655) ** 2 + ((t - 10) / 640) ** 2 < 1 || abs(s) < 262 && t > 618 && t < 868) break; } return r; };
export const INNER_AVE: Line[] = SPOKES.slice(0, -1).flatMap((s, i): Line[] => { if (s.hw !== GRAND_HW) return []; const r0 = atHill(i), r1 = cross(i, R1), seg = (id: string, a: number, b: number, hw: number): Line => ({ id, pts: alongS(i, a, b), hw, cls: RoadCls.Art, ...ok });
  return s.id === 'axisE' || s.id === 'axisW' ? [seg(s.id + 'Gap', r0, 600, GATE_HW), seg(s.id + 'In', 600, r1, IN_HW)] : [seg(s.id + 'In', r0, r1, IN_HW)]; });
const oldLines: Line[] = [...INNER_AVE, ...GT.map((t, i) => inR1([[-chord(t), t], [chord(t), t]], 'gt' + i, 7)), ...GS.map((s, i) => inR1([[s, 868], [s, drop(s)]], 'gs' + i, 6)),
  inR1([[0, -632], [0, -880]], 'axisNi', 13), inR1([[-657, 60], [-chord(60), 60]], 'hw', 8), inR1([[657, 60], [chord(60), 60]], 'he', 8)];
export const LINES: Line[] = [
  ...SPOKES.slice(0, -1).flatMap((s, i): Line[] => { const r0 = cross(i, R1), r1 = s.gate ? cross(i, EDGE) - 300 : cross(i, RR), seg = (id: string, u: number, v: number, hw: number): Line => ({ id, pts: alongS(i, u, v), hw, cls: RoadCls.Art, ...ok }); if (!s.gate || s.hw !== GRAND_HW) return [seg(s.id, r0, r1, s.hw)]; /* 百米大道出了城门就是普通公路 */ const g = cross(i, far(90)); return [seg(s.id, r0, g, s.hw), seg(s.id + '_out', g, r1, 15)]; }),
  { id: 'cir1', pts: SPOKES.slice(0, -1).flatMap((_, i) => alongR(i, R1).slice(0, -1)), hw: 14, cls: RoadCls.Art, closed: true, ruin: 0 }, { id: 'cir2', pts: SPOKES.slice(0, -1).flatMap((_, i) => alongR(i, R2).slice(0, -1)), hw: 14, cls: RoadCls.Art, closed: true, ruin: 0 },
  { id: 'cir3', pts: SPOKES.slice(0, -1).flatMap((_, i) => has3(i) ? alongR(i, R3).slice(has3(i - 1 < 0 ? 0 : i - 1) && i ? 1 : 0) : []), hw: 13, cls: RoadCls.Art, ...ok }, { id: 'rim', pts: curve(RIM, 200, true), hw: 8, cls: RoadCls.St, closed: true, ruin: 0 },
  { id: 'hillrd', pts: HILLRD, hw: 7, cls: RoadCls.St, closed: true, ruin: 0 }, ...oldLines,
  { id: 'outring', pts: [2, 3, 4, 5, 6, 7, 8].flatMap(i => alongR(i, outer[1].R).slice(i > 2 ? 1 : 0)), hw: 7, cls: RoadCls.St, ...ok },
  road('navalrd', [outF(navyF, navyF.len - 40, -BACK.navy - 26), outF(navyF, 2300, -BACK.navy - 26), outF(navyF, 80, -BACK.navy - 26), [-9300, 10300]], 6, RoadCls.St, ok), road('southrd', [[7600, 9000], [4700, 10300], [1900, 12200], [-1400, 13500], [-5200, 14500], [-8600, 15100], [-11200, 15800]], 3.2, RoadCls.New, ok),
];
/** 第一级大街区：城里按环路和大道拼，老城按方格切，城外照大道往外延，南岸自成一片 */
export function cells(): Poly[] {
  const o: Poly[] = []; for (let i = 0; i < SPOKES.length - 1; i++) { o.push(cell(i, rings[0], rings[1])); if (has3(i)) o.push(cell(i, rings[1], rings[2]), cell(i, rings[2], rings[3])); else o.push(cell(i, rings[1], rings[3])); if (i >= 2 && i <= 8) { o.push(cell(i, rings[3], outer[0])); /* 城墙脚下的窄带 */ for (let k = 0; k < 3; k++) o.push(cell(i, outer[k], outer[k + 1])); } }
  { /* 东北角：城墙、大道和海湾之间的厂区 */ const g = alongS(2, cross(2, RW), cross(2, far(3300))), q: P[] = [...g, [4330, g[g.length - 1][1] - 200], [4330, -5000], [4540, -3600], [4640, -2560], [3380, -3140]]; o.push({ p: q, e: q.map((_, i) => i < g.length - 1 ? 13 : 0) }); }
  const r1 = SPOKES.slice(0, -1).flatMap((_, i) => alongR(i, R1).slice(0, -1)); let c: Poly[] = [{ p: r1, e: r1.map(() => 14) }]; const cut = (id: string, p: P[], hw: number): void => { c = cutBy(c, { id, pts: us(p), hw, cls: RoadCls.Art, raw: true }); };
  cut('ew', [[-1500, 745], [1500, 745]], 17); c = c.flatMap(q => centroid(q.p)[1] < HUB[1] ? cutBy(cutBy([q], { id: 'n', pts: us([[0, -1100], [0, 760]]), hw: 13, cls: RoadCls.Art, raw: true }), { id: 'h', pts: us([[-1500, 60], [1500, 60]]), hw: 8, cls: RoadCls.St, raw: true }).flatMap(w => { const [u, v] = L(...centroid(w.p)); return cutBy([w], u < 0 && v > 60 ? /* 西南这一格用整圈去切切不开：环线的起点正好落在格子边上 */ { id: 'loop', pts: Array.from({ length: 16 }, (_, i) => { const k = (86 + i * 7) / 180 * Math.PI; return U(cos(k) * 655, 10 + sin(k) * 640); }), hw: 7, cls: RoadCls.St, raw: true } : { id: 'loop', pts: HILLRD, hw: 7, cls: RoadCls.St, closed: true }); }) : (() => { let w = [q]; for (const t of GT) w = cutBy(w, { id: 'g', pts: us([[-1400, t], [1400, t]]), hw: 7, cls: RoadCls.St, raw: true }); w = cutBy(w, { id: 'm', pts: us([[0, 700], [0, 2400]]), hw: 21, cls: RoadCls.Art, raw: true }); for (const s of GS) w = cutBy(w, { id: 'g', pts: us([[s, 700], [s, 2400]]), hw: 6, cls: RoadCls.St, raw: true }); return w; })());
  /* 老城的街坊给大道让开。两头各多切一截，才能把边上的街坊切透 */ for (const l of INNER_AVE) { const a = l.pts[0], b = l.pts[1], y = l.pts[l.pts.length - 1], x = l.pts[l.pts.length - 2], u = hypot(a[0] - b[0], a[1] - b[1]) || 1, v = hypot(y[0] - x[0], y[1] - x[1]) || 1, m = l.id.endsWith('Gap') ? 0 : 70;
    c = cutBy(c, { ...l, pts: [[a[0] + (a[0] - b[0]) / u * m, a[1] + (a[1] - b[1]) / u * m], ...l.pts, [y[0] + (y[0] - x[0]) / v * m, y[1] + (y[1] - x[1]) / v * m]], raw: true }); }
  o.push(...c); const sw = alongS(9, cross(9, RW), cross(9, EDGE)), s: P[] = [[-6862, 13206], ...SOUTH.filter(p => p[0] > -6840 && p[0] < 8500), [8500, 17000], ...sw.filter(p => p[1] > 13250).reverse()]; o.push({ p: s, e: s.map(() => 0) });
  /* 海峡、内湾和东岸：没有街，只让地面和水面有街区管 */ { const ne = alongS(2, cross(2, far(3300)), cross(2, EDGE)), so = SOUTH.filter(p => p[1] < 17000 && p[0] < 8500), sp = sw.filter(p => p[1] < 13150), rim = (i: number): P[] => alongR(i, RR).slice(0, -1), e0 = alongR(0, RR)[0], mid = so[so.length - 1];
    const a: P[] = [...rim(9), ...rim(10), ...rim(11), ...rim(12), ...rim(13), e0, ...[...so].reverse().filter(p => p[0] > -6840), [-6862, 13206], ...[...sp].reverse()], b: P[] = [...rim(0), ...alongR(1, RR).filter(p => p[1] > -2150 && p[0] > 3000), [4644, -2560], [4544, -3600], [4334, -5000], [4334, ne[0][1] - 200], ...ne, [8500, -9500], [8500, mid[1]], mid]; const g0 = alongS(2, cross(2, RW), cross(2, far(1300)))[0], w: P[] = [...alongR(1, RR).filter(p => p[1] < -2000 && p[0] > 2000), g0, [3380, -3140], [4640, -2560]]; for (const p of [a, b, w]) o.push({ p, e: p.map(() => 0) }); }
  return o.filter(q => areaOf(q.p) > 400).map(q => area2(q.p) < 0 ? q : q);
}
/** 铁路：客运从火车站往东北出城，沿内湾西岸去东边；货运线从城外岔出来，沿岸边去商港 */
export const RAILS: Line[] = [
  road('rail', [outT(560, 0), outT(760, 0), [1690, -1250], [2150, -2300], [2560, -3300], [3000, -4700], [3080, -6500], [3150, -9300]], 5.2, RoadCls.Rail, { ruin: 0 }),
  road('railport', [[2800, -4100], [3420, -3400], [4180, -2900], [4660, -2400], [4720, -1900], [4570, -1010], [4220, 60], [3625, 1130], [3340, 1910], [2420, 2880], [1670, 3670], [1050, 4490], [715, 5265], [450, 6280], [240, 7260], [40, 7960], [-330, 8330], outF(portF, 2900, -BACK.port + 34), outF(portF, 2000, -BACK.port + 30), outF(portF, 600, -BACK.port + 30)], 3.4, RoadCls.Rail, { ruin: 0 }),
];
const railP = new Path(RAILS.map(l => l.pts), 300), mainP = new Path(LINES.map(l => l.closed ? [...l.pts, l.pts[0]] : l.pts), 500);
const grandP = new Path(LINES.filter(l => l.hw === GRAND_HW || INNER_AVE.includes(l)).map(l => l.pts), 500); export const grandD = (x: number, z: number): number => grandP.near(x, z)?.d ?? 1e4;
export const railD = (x: number, z: number): number => railP.near(x, z)?.d ?? 1e4, mainD = (x: number, z: number): number => mainP.near(x, z)?.d ?? 1e4;
/** 城门：大道和铁路穿过城墙的地方。a 是墙的方向 */
export interface Gate { id: string; x: number; z: number; a: number; /** 路的方向，朝城外 */ out: number; w: number; rail?: boolean }
export const GATES: Gate[] = (() => {
  const o: Gate[] = [], X = (a: P, b: P, c: P, d: P): number | undefined => { const r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (abs(r) < 1e-6) return; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : undefined; };
  for (const l of [...LINES.filter(q => SPOKES.some(k => k.gate && k.id === q.id)), ...RAILS]) for (let i = 1; i < WALL.length; i++) for (let j = 1; j < l.pts.length; j++) { const h = X(WALL[i - 1], WALL[i], l.pts[j - 1], l.pts[j]); if (h === undefined) continue; const a = WALL[i - 1], b = WALL[i], p = l.pts[j - 1], q = l.pts[j]; o.push({ id: l.id, x: mix(a[0], b[0], h), z: mix(a[1], b[1], h), a: atan2(b[1] - a[1], b[0] - a[0]), out: atan2(q[1] - p[1], q[0] - p[0]), w: min(l.hw, 30) /* 百米大道到城门口收窄一些 */, rail: l.cls === RoadCls.Rail }); } return o;
})();

// ───────── 分区 ─────────
/** 工业区：城墙外东北，挨着铁路和内湾 */ export const WORKS: P[] = [[1420, -3960], [3300, -3480], [4420, -3060], [4330, -4300], [4230, -6300], [2700, -6450], [1500, -6000], [1180, -5000]];
export const worksD = (x: number, z: number): number => x < 200 || x > 5300 || z > -1800 || z < -9000 ? 1e4 : sdPoly(WORKS, x, z);
/** 城外的郊区铺多远：沿着出城的大道先长出去，边上参差 */
export const suburb = (x: number, z: number): number => { const d = cityD(x, z); return d - 1050 - 520 * wn(x, z, 1900, 31) - 170 * wn(x, z, 520, 32) - 700 * near0(mainD(x, z), 60, 420); };
/** 富人住的坡：石山西北，第二、三环之间 */ export const estate = (x: number, z: number): boolean => { const [s, t] = L(x, z), r = hypot(s, t - 640); return s < -900 && t < 480 && r > 1500 && r < 3500; };
/** 田：城外郊区再往外 */ export const fieldD = (x: number, z: number): number => cityD(x, z) - 3400 - 900 * wn(x, z, 2600, 34);
export function zone(x: number, z: number): Z {
  const sh = shoreD(x, z); if (sh < 14) return Z.Wild; const c = cityD(x, z), [s, t] = L(x, z);
  if (portD(x, z) < 0 || navyD(x, z) < 0) return Z.Wild; if (airD(x, z) < 60) return Z.Wild; if (worksD(x, z) < 0) return Z.Industry;
  if (c < -20) { if (hypot(s, t) < 610 && t < 640) return Z.Wild; if (t > 745 && hypot(s / 1206, (t - 640) / 1516) < 1) return Z.Core; if (estate(x, z)) return Z.Estate; return Z.Urban; }
  if (sh < 200 || c < 44 /* 城墙脚下不盖房 */) return Z.Wild; if (z > 10400 && x > -11000 || x > 2400 && z > 5000) return sh < 2500 + 1100 * wn(x, z, 2300, 34) && wn(x, z, 1500, 36) > -.2 ? Z.Field : Z.Wild; if (suburb(x, z) < 0) return Z.OldRes; return fieldD(x, z) < 0 && wn(x, z, 1300, 35) > -.62 ? Z.Field : Z.Wild;
}
