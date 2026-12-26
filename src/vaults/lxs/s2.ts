// 失落谷正中央的大坑：漏斗坡、盘旋土路、竖井和井壁上的洞；446 章核爆以后换成爆坑。几何：坑口在 p1.ts，竖井和洞在 p2.ts，坑底在 p3.ts，爆坑在 p4.ts。
// 写到的：正中央一个数百米宽、看不见底的坑，像采石场（446）；竖井约一百来米深，近乎垂直，疑似轨道武器打出来的（445）；军团沿漏斗形的坡面挖出能并行两辆车的环形土路（446）；山里有洞穴，像早年教徒修的神殿，也可能是盗洞（449）；446 章在坑里引爆百万吨级三相弹，附近的山塌了一半（449），留着辐射（450）。
// 推测的：漏斗的宽和深、路绕几圈、井架和架梯、神殿洞和盗洞的样子、坑底的坑道；爆坑的大小照美国 1962 年“轿车”试验（十万四千吨，埋深一百九十四米，坑宽三百九十米、深近一百米）按当量的 0.3 次方放大。
// 原点是坑的正中，y = 0 是坑口的地面。镜头从南边看，剖切面是 z = 0。地面以后由别的对话做：坑口半径 RIM，爆坑半径 CRATER。
import { noise2, smooth } from '../../shared/noise.ts';
import { deep } from '../hy/deep.ts';
import type { Era } from './kit.ts';
const { PI, hypot, sin, cos, min, max, atan2, abs } = Math, TAU = PI * 2;
/** 荒着的两百年；军团在挖；核爆以后 */ export const WILD: Era = [-1e9, 431], ARMY: Era = [432, 446], AFTER: Era = [447, 1e9], BEFORE: Era = [-1e9, 446];
/** 坑口半径、漏斗底的平台外沿、井口半径；漏斗深、井底标高；爆坑半径和深 */
export const RIM = 180, TOE = 59, MOUTH = 42, DROP = 78, BASE = 188, CRATER = 310, PITCH = 150, HALF = 205, WIDE = 350;
/** 单看坑底时的层高，也就是竖井那一层从多高开始 */ export const LOWH = 7;
/** 路：从北边下去，顺时针绕，一共转多少，路宽一半 */ export const TURN = TAU * 2.15, A0 = -PI / 2, ROAD = 4.7;
/** 漏斗坡面的深度（没有路的时候） */
export const funnel = (r: number): number => r >= RIM ? 0 : r <= TOE ? DROP : DROP * ((RIM - r) / (RIM - TOE)) ** 1.12;
const inverse = (d: number): number => RIM - (RIM - TOE) * (max(0, d) / DROP) ** (1 / 1.12);
/** 路在转过 t 弧度时的半径和深度 */
export const way = (t: number): { a: number; r: number; d: number } => { const d = DROP * min(1, max(0, t / TURN)); return { a: A0 + t, r: inverse(d) + (t < 0 ? 0 : 1.5) * smooth(0, .3, t), d }; };
/** 坑口一带的地面高度；road 为真时带着挖出来的路。返回 [高度, 离路中线多远] */
export function slope(x: number, z: number, road: boolean): [number, number] {
  const r = hypot(x, z), base = funnel(r), rough = smooth(TOE - 1, TOE + 9, r) * smooth(RIM + 30, RIM - 6, r); let y = -base - rough * (1.6 * noise2(x / 17, z / 17, 41) + .7 * noise2(x / 5.5, z / 5.5, 42)), near = 99;
  if (road && r > TOE - 6 && r < RIM + 14) { let t = (atan2(z, x) - A0) % TAU; if (t < 0) t += TAU; for (; t <= TURN + .01; t += TAU) { const w = way(t), u = r - w.r, e = abs(u); if (e < near) near = e; if (e < ROAD) y = -w.d; else if (u > 0 && u < 26) y = min(y, -w.d + (u - ROAD) * 1.35); else if (u < 0 && u > -20) y = max(y, -w.d - (e - ROAD) * 1.05); } }
  return [y, near];
}
/** 井壁的半径：a 是方位角，y 是世界高度。竖向的熔流纹 */
export const bore = (a: number, y: number): number => MOUTH - 1 + 1.3 * noise2(cos(a) * 5.2, sin(a) * 5.2 + y / 60, 51) + .8 * noise2(cos(a) * 17, sin(a) * 17 + y / 34, 52) + .5 * noise2(a * 11, y / 5, 53) + 2.2 * smooth(-DROP - 9, -DROP, y) - 1.4 * smooth(-BASE + 14, -BASE, y);
/** 爆坑的坑沿半径随方位变 */ export const lip = (a: number): number => CRATER * (1 + .055 * noise2(cos(a) * 1.7, sin(a) * 1.7, 61) + .03 * noise2(cos(a) * 5, sin(a) * 5, 62));
/** 爆坑的地面高度 */
export function crater(x: number, z: number): number {
  const r = hypot(x, z), a = atan2(z, x), R = lip(a), q = r / R; if (q >= 1) return 15 * q ** -3.2 * (1 + .4 * noise2(x / 24, z / 24, 63)) + .8 * noise2(x / 7, z / 7, 64);
  const s = max(0, (q - .15) / .85), y = -PITCH + (PITCH + 15) * s ** 1.16, ter = 5 * smooth(.45, .75, q) * smooth(1, .9, q) * noise2(a * 6 + q * 5, q * 9, 65), rough = smooth(.1, .25, q);
  return y + ter + rough * (3.4 * noise2(x / 21, z / 21, 66) + 1.3 * noise2(x / 6, z / 6, 67)) + .5 * noise2(x / 9, z / 9, 68);
}
/** 神殿洞：在井的东壁；洞内范围 [x0, z0, x1, z1]、地面、净高 */ export const SHRINE = { x0: 52, z0: -15, x1: 88, z1: 7, y: -132, h: 9.5, mw: 5.2, mh: 5.6 };
/** 盗洞：在井的西壁，从井壁往里钻 */ export const CRAWL: [number, number, number][] = [[-38, -106, -.6], [-46, -106.4, -.4], [-53, -108.4, -.9], [-60, -110.6, -.3], [-67, -110.2, -.7], [-74, -113, -.4], [-82, -114.6, -.9], [-90, -114, -.5]];
/** 坑底往西的中央坑道和装弹室，往东的盲巷：中线的 z、净宽、净高 */ export const HEAD = { z: -2.4, w: 5.2, h: 4.4, x1: -112, x0: 84 }, CHAMBER: [number, number, number, number] = [-130, -10, -112, 4];
const LIT: [number, number][] = [[-1e9, 400], [432, 440]];
export const S2 = deep({
  id: 'shiluo', anchor: 'shiluo', title: '失落谷大坑', sub: '7 号绿洲遗址正中央 · 漏斗坡、竖井和井壁上的洞', big: 3.4, entry: [0, 0], front: true,
  floors: [
    { tag: '坑口', name: '漏斗坡和盘旋土路', y: -DROP, h: DROP + 20, A: HALF, B: HALF, step: 0, n: 128, era: BEFORE, lit: LIT, amb: .02, say: '第 446 章以前', look: { x: 0, y: -46, z: 10, d: 420, tilt: 44 }, pit: [-HALF, -HALF, HALF, HALF], zones: [{ x0: -HALF, z0: -HALF, w: HALF * 2, d: HALF * 2, h: DROP + 16, cv: 9 }],
      about: '正中央一个数百米宽的坑，往下看不见底，像废弃的采石场（第 446 章）。军团占着的时候，沿漏斗形的坡面挖出一圈圈能并行两辆车的土路，从北边坑沿一直盘到井口。漏斗的宽和深、路绕两圈多、井口的井架是推测。',
      rooms: [['坑沿营地', 0, -192, ...ARMY], ['土路起点', 14, -176, ...ARMY], ['井架和绞车', 0, -50, ...ARMY], ['井口平台', 40, -32], ['出渣皮带', -46, -70, ...ARMY]] },
    { tag: '竖井', name: '中央竖井', y: -BASE + LOWH, h: BASE - DROP - LOWH, A: 100, B: 46, step: 0, n: 200, era: BEFORE, lit: LIT, amb: .024, say: '约一百来米深（第 445 章）', look: { x: 0, y: -132, z: 0, d: 178, tilt: 76 }, pit: [-108, -52, 108, 24], zones: [{ x0: -46, z0: -46, w: 92, d: 92, h: BASE - DROP - LOWH, cv: 5 }, { x0: 40, z0: -18, w: 52, d: 28, y: BASE - LOWH + SHRINE.y - 1, h: SHRINE.h + 2, cv: 1.6 }, { x0: -96, z0: -9, w: 56, d: 14, y: BASE - LOWH - 116, h: 13, cv: 1.6 }],
      about: '竖井约一百来米深，四壁近乎垂直，有人猜是轨道武器从天上打穿的（第 445 章），所以井壁画成熔过又凝住的样子。传说山里的洞是早年教徒修的神殿，也有人说是盗洞（第 449 章）：东壁画了一处凿出来的神殿，西壁画了一条盗洞。两处的位置和样子、架梯和罐笼是推测。',
      rooms: [['神殿洞', 70, -4], ['盗洞', -66, -3], ['架梯', -8, -36, ...ARMY], ['罐笼井架', 9, -36, ...ARMY]] },
    { tag: '坑底', name: '坑底和中央坑道', y: -BASE, h: LOWH, A: 134, B: 44, step: 0, n: 700, era: BEFORE, lit: LIT, amb: .05, say: '第 446 章在这里引爆', look: { x: -22, y: -186, z: -2, d: 176, tilt: 48 }, pit: [-140, -50, 92, 52], zones: [{ x0: -46, z0: -46, w: 92, d: 92, h: LOWH, cv: 3 }, { x0: -134, z0: -13, w: 92, d: 20, h: LOWH, cv: 1.6 }, { x0: 40, z0: -8, w: 48, d: 12, h: LOWH, cv: 1.6 }],
      about: '井底堆着从上面落下来的碎石。军团从这里往西掘了一条中央坑道，尽头的硐室里放着百万吨级的三相弹；第 446 章在这里引爆。往东还有一条没掘完的盲巷。坑道的长短、走向和硐室是推测；军团到底在挖什么，资料里没有。',
      rooms: [['井底', 0, 14], ['罐笼', 9, -34, ...ARMY], ['集水坑', 24, 8], ['中央坑道', -76, HEAD.z, ...ARMY], ['装弹室', -121, -3, ...ARMY], ['盲巷', 64, HEAD.z, ...ARMY]] },
    { tag: '爆坑', name: '核爆以后的坑', y: -PITCH - 4, h: PITCH + 34, A: WIDE, B: WIDE, step: 0, n: 128, era: AFTER, amb: .02, say: '第 446 章核爆以后', look: { x: 0, y: -70, z: 30, d: 660, tilt: 46 }, pit: [-WIDE, -WIDE, WIDE, WIDE], zones: [{ x0: -WIDE, z0: -WIDE, w: WIDE * 2, d: WIDE * 2, h: PITCH + 30, cv: 16 }],
      about: '第 446 章，百万吨级三相弹在坑里引爆，附近的山塌了一半（第 449 章），留着辐射（第 450 章）。原来的漏斗、土路和竖井都没有了，剩下一个宽六百多米、深一百五十米的碗：坑沿的岩层被掀得翻过来，坡上全是崩落的巨石，坑底是一层熔过的黑玻璃。大小按公开的地下核试验推算，样子是推测。',
      rooms: [['熔岩玻璃', 0, 0], ['翻过来的岩层', -304, -40], ['崩落的巨石', 150, -150], ['碎岩层', 0, -90]] },
  ],
  look: { x: 0, y: -80, z: 0, d: 540, tilt: 52, heading: 0 }, pit: [-WIDE, -WIDE, WIDE, 24], reach: 240, over: 60, auto: [90, 200], hidden: [], dig: { du: 4.5, s: 7, h: WIDE + 4, south: WIDE + 14 }, label: { 坑口: [-120, -20], 竖井: [-52, -4], 坑底: [-100, 0], 爆坑: [-200, -20] }, under: { 竖井: ['坑底'], 坑口: ['竖井', '坑底'] }, see: { 坑口: ['竖井', '坑底'], 竖井: ['坑口', '坑底'], 坑底: ['竖井', '坑口'] },
  within: (t, x, y, z) => { const r = hypot(x, z); return t === '坑口' ? r < RIM - 14 && y - DROP > slope(x, z, false)[0] + 1 && y < DROP - 14 : t === '竖井' ? r < MOUTH - 4 || x > MOUTH - 6 && x < SHRINE.x1 && abs(z + 4) < 11 && abs(y - (BASE - LOWH + SHRINE.y) - 4) < 6 || x < -36 && x > -92 && abs(z + 3) < 4 && abs(y - (BASE - LOWH - 110)) < 7 : t === '坑底' ? r < MOUTH - 3 || x > CHAMBER[0] && x < HEAD.x0 && abs(z - HEAD.z) < (x < CHAMBER[2] ? 7 : 2.7) : r < 260 && y > crater(x, z) + PITCH + 5 && y < PITCH - 24; },
  solids: [{ lv: 1, y0: -DROP, y1: -1, c: [0, 0, 120] }, { lv: 2, y0: -BASE + LOWH, y1: -DROP, c: [0, 0, MOUTH] }, { lv: 3, y0: -BASE, y1: -BASE + LOWH, b: [-130, -10, 84, 6] }, { lv: 4, y0: -PITCH, y1: -4, c: [0, 0, 220] }],
  note: '大坑、竖井和环形土路按第 445、446 章，洞穴按第 449 章，核爆和残留辐射按第 446、449、450 章。漏斗和路的尺寸、洞的位置和样子、坑底的坑道是推测；爆坑的大小按公开的地下核试验推算。',
});
S2.levels.forEach((l, i) => { l.sky = i === 1 ? { y: -DROP, r: MOUTH + 4, ri: 1e4 } : i === 2 ? { y: -DROP, r: MOUTH + 12, ri: MOUTH - 1 } : i ? { y: 20, r: 560, ri: 1e4 } : { y: 4, r: 520, ri: 1e4 }; if (i === 1) l.side = true; });
const hole = S2.hole; /* 单看坑口和竖井时要能一直看到井底，挖开的底放到井底以下 */ S2.hole = k => { const h = hole.call(S2, k); return k === 1 || k === 2 ? [h[0], h[1], h[2], h[3], -BASE - 2.1] : h; };
