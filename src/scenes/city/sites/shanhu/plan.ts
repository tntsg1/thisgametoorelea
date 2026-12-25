// 珊瑚城（723、778）的平面：穹顶、管道、停泊站、潜艇工厂的位置和大小，海床的起伏，哪一座在哪一章有电。只有数据和算式，地图场地、场景模块和图鉴剖面（src/vaults/hy/shanhu*）都从这里取，三边才是同一座城。
// 写到的：建在海床上，水深两三百米（688）；一团团灯泡一样的透明穹顶包着金属结构，管道像蛛网，从正中最大的那座往四周伸（723）；中央穹顶是广场，立着四面荧光屏（723）；潜艇停泊站（688），潜艇工厂和反应堆制造厂（722）；
//   三万人（668），穹顶的数量和大小按住得下这么多人来定，一间模块住三个人多一点；666 章断电断氧，764 章重启两成，778 章五成，907 章全亮；778 章起有科考团的研究站；旁边是珊瑚群和海藻林（778）。
// 推测：每一座穹顶的位置、大小、用途，管道的粗细，停泊站和工厂的尺寸，哪一座先来电。
import { mix, noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

export const SITE = 'shanhu:shanhu';
/** 666 断电；723 荧火在城外；742 开始修；764 两成；778 五成、研究站；907 全亮 */ export const T = { off: 666, siege: 723, fix: 742, fifth: 764, half: 778, full: 907 } as const;
export const ALL = [T.off, T.siege, T.fix, T.fifth, T.half, T.full];
/** 城这一片的海床，海拔 */ export const DEEP = -285;
/** 每座穹顶的灯色：海水青、暖黄、碧绿、草绿、橙、蓝、紫、玫红。亮起来整片海床五颜六色（778） */
export const HUES: [number, number, number][] = [[.42, .92, 1], [1, .74, .42], [.3, 1, .74], [.62, 1, .42], [1, .5, .24], [.36, .6, 1], [.7, .5, 1], [1, .42, .7]];
export type Kind = 'core' | 'home' | 'farm' | 'lab' | 'pile' | 'power' | 'care' | 'market' | 'school';
export interface Dome { id: string; name: string; x: number; z: number; /** 玻璃球的半径 */ R: number; kind: Kind; /** 停电以后哪一章来电 */ on: number; /** 从哪一章起才有 */ from?: number; /** 666 章后玻璃破了、进了水，哪一章修好 */ hole?: number; /** 光的颜色，见 HUES */ hue: number; seed: number }
const D = (id: string, name: string, x: number, z: number, R: number, kind: Kind, on: number, hue: number, o: Partial<Dome> = {}): Dome => ({ id, name, x, z, R, kind, on, hue, seed: Math.abs(Math.round(x * 7 + z * 13 + R)) % 997, ...o });
/** 研究所、西一居住、中央、养殖四座和停泊站排成一线，是城里的主街；图鉴的剖面正好沿这条线（z = 0）切开 */
export const DOMES: Dome[] = [
  D('core', '中央穹顶', 0, 0, 140, 'core', T.fifth, 0), D('home1', '西一居住穹顶', -276, 0, 84, 'home', T.fifth, 1), D('lab', '生物研究所', -444, 0, 48, 'lab', T.half, 2), D('farm1', '养殖穹顶', 254, 0, 72, 'farm', T.fifth, 3),
  D('pile', '反应堆制造厂', -300, -286, 70, 'pile', T.fifth, 4), D('power', '制氧站', 0, -246, 58, 'power', T.fix, 5), D('n1', '北一居住穹顶', 33, -396, 50, 'home', T.fifth, 1), D('n2', '北二居住穹顶', -103, -491, 58, 'home', T.half, 6),
  D('n3', '北小学', 165, -466, 42, 'school', T.half, 3), D('n4', '北三居住穹顶', -254, -466, 48, 'home', T.half, 0), D('n5', '观测站', -25, -631, 32, 'lab', T.full, 2, { hole: 800 }), D('n6', '工厂宿舍', 299, -466, 50, 'home', T.half, 1),
  D('n7', '钢构车间', 460, -474, 38, 'pile', T.half, 4), D('n8', '北农场', -391, -432, 42, 'farm', T.half, 3), D('w1', '西二居住穹顶', -561, 85, 58, 'home', T.half, 0), D('w2', '西农场', -552, -137, 44, 'farm', T.half, 3),
  D('w3', '西三居住穹顶', -681, 184, 46, 'home', T.half, 6), D('w4', '气象和水文站', -706, 8, 28, 'lab', T.full, 2, { hole: 900 }), D('sw1', '医院', -179, 232, 68, 'care', T.fifth, 5), D('sw2', '市场', -343, 179, 54, 'market', T.fifth, 7),
  D('sw3', '西南居住穹顶', -304, 357, 64, 'home', T.half, 1), D('sw4', '西南农场', -466, 315, 44, 'farm', T.half, 3), D('sw5', '边角居住穹顶', -449, 472, 38, 'home', T.half, 6, { hole: 860 }), D('s1', '中学', 22, 254, 58, 'school', T.fifth, 0),
  D('s2', '南一居住穹顶', -81, 410, 54, 'home', T.half, 1), D('s3', '南市场', 89, 407, 44, 'market', T.fifth, 7), D('s4', '南二居住穹顶', 11, 555, 58, 'home', T.half, 6), D('s5', '南农场', -106, 661, 34, 'farm', T.half, 3),
  D('e1', '东一居住穹顶', 212, 198, 66, 'home', T.fifth, 0), D('e2', '海员俱乐部', 374, 195, 50, 'market', T.fifth, 7), D('e3', '东二居住穹顶', 335, 332, 60, 'home', T.fifth, 1), D('e4', '东农场', 491, 299, 42, 'farm', T.half, 3),
  D('e5', '东三居住穹顶', 479, 458, 50, 'home', T.half, 6), D('e6', '城防站', 616, 395, 30, 'power', T.half, 5), D('nw1', '西北一居住穹顶', -550, -410, 82, 'home', T.full, 0), D('nw2', '西北二居住穹顶', -735, -542, 66, 'home', T.full, 7),
  D('nw3', '西北农场', -686, -313, 48, 'farm', T.full, 3), D('nw4', '西北三居住穹顶', -899, -464, 56, 'home', T.full, 5, { hole: 880 }), D('nw5', '西北小学', -870, -290, 42, 'school', T.full, 2), D('ne1', '东北一居住穹顶', 542, -638, 76, 'home', T.full, 5),
  D('ne2', '东北二居住穹顶', 735, -580, 60, 'home', T.full, 1), D('ne3', '东北农场', 677, -764, 46, 'farm', T.full, 3), D('ne4', '造船工宿舍', 406, -774, 54, 'home', T.full, 4), D('n9', '北四居住穹顶', 38, -832, 74, 'home', T.full, 7),
  D('n10', '北五居住穹顶', -116, -919, 56, 'home', T.full, 0), D('n11', '北二农场', 185, -871, 44, 'farm', T.full, 3), D('n12', '北六居住穹顶', 58, -1006, 46, 'home', T.full, 6), D('w5', '西四居住穹顶', -929, 58, 78, 'home', T.full, 1),
  D('w6', '西五居住穹顶', -1054, 193, 56, 'home', T.full, 2), D('w7', '西制氧站', -1045, -58, 40, 'power', T.full, 5), D('w8', '西六居住穹顶', -1199, 87, 52, 'home', T.full, 7), D('sw6', '西南二居住穹顶', -619, 503, 82, 'home', T.full, 2),
  D('sw7', '西南三居住穹顶', -774, 387, 62, 'home', T.full, 0), D('sw8', '西南二农场', -764, 619, 46, 'farm', T.full, 3), D('sw9', '西南诊所', -542, 696, 48, 'care', T.full, 5), D('so1', '南三居住穹顶', -39, 832, 80, 'home', T.full, 1),
  D('so2', '南四居住穹顶', 135, 929, 60, 'home', T.full, 5), D('so3', '南二农场', -193, 899, 44, 'farm', T.full, 3), D('so4', '南五居住穹顶', 39, 1054, 50, 'home', T.full, 7, { hole: 870 }), D('se1', '东南一居住穹顶', 623, 548, 84, 'home', T.half, 7),
  D('se2', '东南二居住穹顶', 803, 629, 64, 'home', T.full, 0), D('se3', '东小学', 754, 416, 44, 'school', T.full, 3), D('se4', '东南三居住穹顶', 958, 542, 58, 'home', T.full, 1), D('se5', '东南农场', 870, 774, 48, 'farm', T.full, 3),
  D('se6', '东南市场', 677, 754, 50, 'market', T.full, 4), D('se7', '东南四居住穹顶', 1103, 658, 46, 'home', T.full, 6, { hole: 890 }),
];
export const dome = (id: string): Dome => DOMES.find(d => d.id === id)!;
/** 地板离海床多高：底下是泵、压舱水和管廊 */ export const FLOOR = (R: number): number => R > 100 ? 14 : R >= 70 ? 12 : R >= 32 ? 9.5 : 7;
/** 停泊站：长轴沿 x，闸门在东头 */ export const DOCK = { x: 462, z: 0, a: 105, r: 27, /** 坞底离海床 */ y: 1.2 } as const;
/** 潜艇工厂：半圆筒厂房，长轴沿 x */ export const YARD = { x: 470, z: -330, a: 120, r: 38, y: 1.2 } as const;
/** 管道：[从, 到, 粗细]。粗的走车，细的只走人。dock、yard 是停泊站和工厂 */
export const LINKS: [string, string, number][] = [
  ['core', 'home1', 3.6], ['home1', 'lab', 3.6], ['core', 'farm1', 3.6], ['farm1', 'dock', 3.6], ['core', 'power', 3.6], ['power', 'pile', 3.6], ['power', 'yard', 3.6], ['core', 'sw1', 3.6], ['core', 's1', 3.6], ['core', 'e1', 3.6],
  ['e2', 'e3', 2.5], ['n9', 'n11', 2.5], ['e5', 'se1', 2.5], ['n8', 'nw1', 2.5], ['nw1', 'nw3', 2.5], ['lab', 'w1', 2.5], ['e6', 'se1', 2.5], ['n3', 'n6', 2.5], ['so1', 'so3', 2.5], ['sw1', 'sw3', 2.5],
  ['power', 'n1', 2.5], ['e1', 'e2', 2.5], ['w5', 'w7', 2.5], ['n9', 'n10', 2.5], ['n2', 'n4', 2.5], ['so2', 'so4', 2.5], ['se2', 'se5', 2.5], ['se1', 'se2', 2.5], ['sw6', 'sw7', 2.5], ['w5', 'w6', 2.5],
  ['sw1', 'sw2', 2.5], ['n4', 'n8', 2.5], ['w1', 'w3', 2.5], ['sw5', 'sw6', 2.5], ['home1', 'sw2', 2.5], ['n9', 'n12', 2.5], ['se2', 'se4', 2.5], ['e1', 'e3', 2.5], ['n1', 'n3', 2.5], ['e3', 'e4', 2.5],
  ['sw6', 'sw8', 2.5], ['n1', 'n2', 2.5], ['se1', 'se3', 2.5], ['so1', 'so2', 2.5], ['sw3', 'sw4', 2.5], ['nw2', 'nw4', 2.5], ['s2', 's4', 2.5], ['pile', 'n8', 2.5], ['ne1', 'ne4', 2.5], ['ne1', 'ne3', 2.5],
  ['se2', 'se6', 2.5], ['sw2', 'sw3', 2.5], ['farm1', 'e1', 2.5], ['e2', 'e4', 2.5], ['s1', 's3', 2.5], ['s3', 's4', 2.5], ['ne1', 'ne2', 2.5], ['e6', 'se3', 2.5], ['s4', 's5', 2.5], ['e4', 'e5', 2.5],
  ['pile', 'n4', 2.5], ['n7', 'ne1', 2.5], ['s5', 'so1', 2.5], ['n2', 'n5', 2.5], ['e5', 'e6', 2.5], ['w6', 'w8', 2.5], ['s2', 's3', 2.5], ['n6', 'n7', 2.5], ['s1', 'e1', 2.5], ['s1', 's2', 2.5],
  ['sw4', 'sw5', 2.5], ['sw1', 's1', 2.5], ['sw6', 'sw9', 2.5], ['w1', 'w4', 2.5], ['nw4', 'nw5', 2.5], ['se1', 'se6', 2.5], ['nw1', 'nw2', 2.5], ['sw1', 's2', 2.5], ['e3', 'e5', 2.5], ['se4', 'se7', 2.5],
  ['lab', 'w2', 2.5], ['sw3', 'sw5', 2.5], ['sw2', 'sw4', 2.5], ['e4', 'e6', 2.5], ['ne2', 'ne3', 2.5], ['n10', 'n12', 2.5], ['n11', 'n12', 2.5], ['nw3', 'nw5', 2.5], ['se5', 'se6', 2.5], ['home1', 'sw1', 2.5],
  ['lab', 'sw2', 2.5], ['w3', 'w4', 2.5], ['n5', 'n9', 2.5], ['so1', 'so4', 2.5], ['farm1', 'e2', 2.5], ['se2', 'se3', 2.5], ['sw3', 's2', 2.5], ['w3', 'sw7', 2.5], ['sw4', 'sw6', 2.5], ['w7', 'w8', 2.5],
  ['w1', 'w2', 2.5], ['nw2', 'nw3', 2.5], ['w4', 'w5', 2.5], ['sw7', 'sw8', 2.5], ['w1', 'sw2', 2.5], ['w2', 'nw3', 2.5], ['s3', 'e1', 2.5], ['home1', 'pile', 2.5], ['se3', 'se4', 2.5], ['w2', 'w4', 2.5],
  ['sw8', 'sw9', 2.5], ['se4', 'se5', 2.5], ['ne4', 'n11', 2.5], ['w1', 'sw4', 2.5], ['w2', 'nw1', 2.5], ['s3', 'e3', 2.5], ['w3', 'w5', 2.5], ['w6', 'w7', 2.5], ['sw5', 'sw9', 2.5], ['nw3', 'nw4', 2.5],
  ['n1', 'n5', 2.5], ['w3', 'sw4', 2.5], ['se5', 'se7', 2.5], ['ne3', 'ne4', 2.5], ['s5', 'so3', 2.5], ['n3', 'n5', 2.5], ['pile', 'w2', 2.5], ['so3', 'so4', 2.5], ['lab', 'pile', 2.5], ['nw5', 'w7', 2.5],
  ['sw4', 'sw7', 2.5], ['n6', 'ne4', 2.5], ['w6', 'sw7', 2.5], ['farm1', 'power', 2.5], ['w5', 'sw7', 2.5], ['home1', 'power', 2.5], ['yard', 'n7', 2.5],
];
/** 这一座在这一章亮不亮 */ export const lit = (d: Dome, ch: number): boolean => ch < T.off || ch >= d.on;
/** 这一座在这一章是不是破着的 */ export const broken = (d: Dome, ch: number): boolean => !!d.hole && ch >= T.off && ch < d.hole;
/** 停泊站、工厂来电的章号 */ export const DOCK_ON = T.fix, YARD_ON = T.half;
export const litId = (id: string, ch: number): boolean => ch < T.off || ch >= (id === 'dock' ? DOCK_ON : id === 'yard' ? YARD_ON : dome(id).on);

// ───────── 海床 ─────────
/** 离城里最近的一座建筑的外墙多远（米），里面是负数 */
export const near = (x: number, z: number): number => { let d = 1e9; for (const q of DOMES) d = Math.min(d, Math.hypot(x - q.x, z - q.z) - q.R); for (const h of [DOCK, YARD]) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - h.x) - h.a), Math.max(0, Math.abs(z - h.z) - h.r))); return d; };
const rx = (x: number, z: number, s: number, k: number) => noise2((x * .82 + z * .57) / s + .4 * noise2(z / s, x / s, k + 7), (z * .82 - x * .57) / s, k);
/** 航道的中线：出了闸门先直着走，过了城边慢慢往南拐 */ export const fair = (x: number): number => 90 * smooth(1300, 2300, x) * Math.sin((x - 1300) / 520);
/** 停泊站东头的航道：潜艇进出的一道浅槽，底是平的 */ export const lane = (x: number, z: number): number => { if (x < DOCK.x + DOCK.a - 10) return 0; return smooth(74, 30, Math.abs(z - fair(x))); };
/** 城外的海床：北面和西面是礁脊，往东南慢慢低下去 */
const wild = (x: number, z: number): number => { const ridge = Math.max(0, rx(x, z, 520, 311) + .12) ** 1.4 * 74 * smooth(900, 1900, Math.hypot(x, z * 1.1)), s = -(x * .011 + z * .014); return DEEP + s + 13 * rx(x, z, 260, 312) + 5 * rx(x, z, 74, 313) + 1.6 * rx(x, z, 23, 314) + ridge; };
/** 海床的海拔。城底下整平过，留一点起伏 */
export function bed(x: number, z: number): number { const d = near(x, z), k = smooth(26, 170, d), q = lane(x, z), a = DEEP + .5 * rx(x, z, 38, 315) * smooth(4, 40, d); const h = mix(a, wild(x, z), k); return q > 0 ? mix(h, Math.min(h, DEEP - 2.5), q) : h; }
/** 场地的范围和这里归不归自己管 */ export const BOX = [-3400, -3100, 3500, 3200] as const;
export const reach = (x: number, z: number): number => { const n = noise2(x / 700, z / 700, 317) * .16 + noise2(x / 210, z / 210, 318) * .05; return 1 - smooth(.55, .86, Math.hypot(x / 3350, z / 3050) + n * .6); };
/** 把一条折线按 step 米切成点 */ export const along = (p: P[], step: number): [number, number, number][] => { const o: [number, number, number][] = []; let c = 0; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az); while (c < L) { o.push([ax + (bx - ax) * c / L, az + (bz - az) * c / L, Math.atan2(bz - az, bx - ax)]); c += step; } c -= L; } return o; };
