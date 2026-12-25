// 府山基地的总体布局（731–）。坐标 ll:107.9995,23.9785，米，x 向东、z 向南；原点在府山东北脚的谷地边上。
// 写到的：府山是十峰山最北的一座，联盟一天拿下，旗插上最高峰（729）；设府山军事基地（731）；南方建设兵团在山里凿洞，修混凝土公路和穿山铁路（740）；离卫府军事基地十多里山路（738）；后来十峰山上架起滚筒状的风车给卫府城供电（910）。
// 布置都是推测：谷底垫平成一条长场坪，西边山壁上开四个洞，东边是铁路，往南几百米进隧道；公路从北口进、南口出。
import { mix, smooth } from '../../../../shared/noise.ts';
import { curve, distLine, type P } from '../../poly.ts';
import { RoadCls, road, type Line } from '../../site.ts';

export const SITE = 'll:107.9995,23.9785', BOX: [number, number, number, number] = [-330, -640, 760, 1040];
export const T = { taken: 731, dig: 740, done: 757, rail: 814, late: 860, wind: 910 } as const;
/** 场坪的边 */ export const PAD: P[] = [[128, -44], [206, -72], [276, -62], [330, -10], [336, 180], [330, 430], [306, 520], [262, 584], [168, 606], [112, 572], [84, 496], [84, 184], [108, 80]];
/** 场坪的海拔：顺着铁路往南慢慢抬高 */ export const padY = (z: number) => 211 + Math.max(-60, Math.min(600, z)) * .0155;
/** 四个洞，都朝东开：[洞门 x, z] */ export const ADITS: P[] = [[80, 214], [80, 292], [80, 370], [80, 448]];
/** 西北山梁上的风车（910） */ export const MILLS: P[] = [[-34, -330], [-62, -414], [-78, -500], [-150, -372], [-168, -468]]; export const millAt = (x: number, z: number) => { let d = 1e9; for (const [a, b] of MILLS) d = Math.min(d, Math.hypot(x - a, z - b)); return d; };
export const BORE = { w: 3.9, hi: 6.6, W: 7.6, deep: 7.5 } as const;

/** 铁路贴着场坪东边走的一段，选线时照着它走 */ export const RAIL: P[] = curve([[290, -440], [299, -370], [305, -290], [308, -190], [309, -60], [310, 120], [313, 300], [323, 430], [343, 560], [368, 680], [394, 780], [408, 840]], 36);
// 进出基地的混凝土公路。每个点带路面海拔：从河边平地爬上场坪，过一次道口；南头再过一次道口，沿东边山沟往上走
const WAY: [number, number, number][] = [[404, -600, 173], [398, -500, 177.5], [390, -400, 184.5], [380, -310, 191.5], [364, -230, 198.5], [338, -166, 205.6], [308, -138, 210.2], [250, -112, 209.4], [226, -50, 209.8], [221, 40, 211.1], [224, 180, 213.1], [228, 310, 214.9], [238, 372, 215.8], [262, 412, 216.4], [324, 438, 218.1], [354, 456, 218.3], [394, 490, 219.6], [430, 506, 222], [474, 499, 225]];
export const LINES: Line[] = [road('gonglu', WAY.map(q => [q[0], q[1]] as P), 4.8, RoadCls.New, { from: T.dig })];
/** 路的中线，每点带海拔 */ const DENSE = (() => { const p = LINES[0].pts, L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const at = WAY.map(q => { let b = 1e9, k = 0; p.forEach((e, i) => { const d = Math.hypot(e[0] - q[0], e[1] - q[1]); if (d < b) { b = d; k = i; } }); return L[k]; }); return p.map((e, i) => { let k = 0; while (k + 2 < at.length && at[k + 1] < L[i]) k++; const u = Math.max(0, Math.min(1, (L[i] - at[k]) / (at[k + 1] - at[k] || 1))); return [e[0], e[1], mix(WAY[k][2], WAY[k + 1][2], u)] as const; }); })();
export const way = (x: number, z: number): [number, number] => { let d = 1e9, y = 0; for (let i = 0; i + 1 < DENSE.length; i++) { const a = DENSE[i], b = DENSE[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))), q = Math.hypot(x - a[0] - ex * u, z - a[1] - ez * u); if (q < d) { d = q; y = mix(a[2], b[2], u); } } return [d, y]; };
const inside = (x: number, z: number) => { let c = false; for (let i = 0, j = PAD.length - 1; i < PAD.length; j = i++) { const a = PAD[i], b = PAD[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** 离场坪边多远，里面是负数 */ export const padAt = (x: number, z: number) => { if (x < -60 || x > 520 || z < -240 || z > 780) return 1e3; const d = distLine(PAD, x, z, true); if (inside(x, z)) return -d; let o = d; /* 洞门前面挖进山坡的几米 */ if (x < 100) for (const [a, b] of ADITS) o = Math.min(o, Math.max(0, Math.hypot(Math.max(0, a - x), Math.max(0, Math.abs(z - b) - 11)))); return o; };

/** 山壁削多宽才接回原来的山坡：两洞之间是陡壁；洞门后面按山势放缓，让山坡正好接在洞顶上 */ const FALL = [19, 10, 27, 20], near = (z: number) => { let f = 10; ADITS.forEach((q, i) => { f = Math.max(f, mix(FALL[i], 10, smooth(11, 27, Math.abs(z - q[1])))); }); return f; };
/** 修过的地面：h 是原来的地面。选铁路和公路的脚本（world/routes.ts）也按它量，铁路才会贴着场坪走；dy 是选线时场坪压低多少，抵掉路基自己的高度 */
export function graded(x: number, z: number, h: number, dy = 0): number {
  if (x < BOX[0] || x > BOX[2] || z < BOX[1] || z > BOX[3]) return h;
  const d = padAt(x, z); if (d < 60) { const y = padY(z) + dy, cut = smooth(150, 200, z) * (1 - smooth(478, 540, z)) * (1 - smooth(84, 120, x)) /* 开洞的那面山壁削得陡 */, f = h > y ? mix(mix(26, 44, smooth(60, 240, x)), near(z), cut) : 34, e = Math.max(0, d); h = mix(y, h, h > y ? smooth(0, f, e) ** .82 : smooth(0, f, e)); }
  if (x > 160 && d > -4) { const [w, y] = way(x, z), f = 7 + Math.min(26, Math.abs(h - y) * 1.5); if (w < f + 8) h = mix(y, h, smooth(7.5, f + 8, w)); }
  return h;
}

/** 洞口往山里挖进去的一截地面和场坪一样高，顶上由洞门的顶板盖着 */
export const boreAt = (x: number, z: number): number | undefined => { for (const [a, b] of ADITS) if (x > a - BORE.deep - .4 && x < a + .5 && Math.abs(z - b) < BORE.W - .25) return padY(b); return undefined; };
