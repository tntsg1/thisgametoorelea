// 样板区地形：把任何底图改成平原、湖泊、河道和核弹坑，边缘平滑接回周围。Worker 建地块、主线程查高度、区块生成器摆建筑都用这里的 ground()。
import { garageAt, garageCut } from './home/cut_g.ts';
import { NMETRO, PODAO, cutDepth, rampCut } from './home/cut_n.ts';
import type { Ground, Surf, TerrainPatch } from '../../../contracts/world.ts';
import { mix, noise2, smooth } from '../../shared/noise.ts';
import { DROP, WELL, WRECK, drop, heap } from '../../shared/maw.ts';
import { Path, bbox, distLine, inside, sdPoly } from './poly.ts';
import { O as CORE, depth as cored } from './sites/qingquan/core/form.ts';
import { KILN_ROAD, northAt, northIn } from './north/polys.ts';
import { dockCut } from './sites/qingquan/east/plan.ts';
import { BROOK_END, stnCut } from './sites/qingquan/old/plan.ts';
import { AIRPORT, BROWN, CENTER, CREEK, CREEK_W, LAKE, LAKE_LV, NORTH_FIELD, PARK, REGION_BOUNDS, RIVER, RIVER_V, SITE, Z, beltAt, sdRing5, dense, farmed, flatD, placeAt, rimD, treeD, wildness, wn, zoneAt } from './plan.ts';

/** 平原基准海拔，城区约 LEVEL + 105 = 330 米。和 world/corridor.ts 的平原面一致：南部平原带从西端约 520 米缓缓降到东端约 150 米 */
export const LEVEL = 225;
const S = { Auto: 0, Grass: 1, DryGrass: 2, Forest: 3, Farmland: 4, Dirt: 5, Mud: 6, Sand: 7, Gravel: 8, Rock: 9, Concrete: 13, Rubble: 15 } as Record<string, Surf>;

/** 0 = 完全用底图，1 = 完全用本文件的地形 */
export const regionW = (x: number, z: number) => { const d = flatD(x, z); if (d < -900) return 1; if (d > 9500) return 0; return 1 - smooth(1500, 4600 + 1900 * wn(x, z, 6400, 9), rimD(x, z)); }; // 过渡带宽窄不一，边界随噪声进退，看不出平台边
export const cityW = (x: number, z: number) => 1 - smooth(-300, 3800, sdRing5(x, z));

const gauss = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, a: number) => { const u = (x - cx) / rx, v = (z - cz) / rz, c = Math.cos(a), s = Math.sin(a), p = u * c + v * s, q = -u * s + v * c, e = p * p + q * q; return e > 9 ? 0 : Math.exp(-e); };
/** 不含水系和弹坑的平原面 */
export function plain(x: number, z: number): number {
  const c = cityW(x, z), wild = 1 - c;
  let h = LEVEL + 115.4 - 11.5 * smooth(3000, 24000, z) + 9 * smooth(29000, 42000, z) + 20 * smooth(-7000, -26000, z);
  h += noise2(x / 4600, z / 4600, 5) * (1.6 + 7 * wild);
  if (wild > .01) {
    h += wild * wild * noise2(x / 1350, z / 1350, 6) * 5 * smooth(900, 3500, Math.hypot(x, z)) ;
    h += 24 * gauss(x, z, 10300, -11300, 5200, 1500, .62) + 30 * gauss(x, z, -7600, -17600, 4200, 3200, .4) + 16 * gauss(x, z, 5600, -15600, 1700, 1500, 0); // 公路镇地势较高（208、234），榆木区隆起（153），中洲基地缓坡（199）
  }
  return h;
}
const creekV: number[] = []; { let v = LEVEL + LAKE_LV - .1; for (const [x, z] of CREEK) { v = Math.min(v - .004, plain(x, z) - 1.5); creekV.push(v); } }
const creek = new Path([CREEK], 80, creekV), river = new Path([RIVER], 900, RIVER_V.lv), riverH = new Path([RIVER], 900, RIVER_V.hw), lakeB = bbox(LAKE);
const RHW = (x: number, z: number) => riverH.near(x, z)?.v ?? 120;
/** 湖岸：几层噪声叠成湾、岬和碎岸；东南角靠避难所一侧收小，免得淹到据点 */
const shore = (x: number, z: number) => { const k = .35 + .65 * smooth(500, 1300, Math.hypot(x + 100, z)); return (wn(x, z, 620, 21) * 150 + wn(x, z, 210, 22) * 62 + noise2(x / 74, z / 74, 24) * 20 + noise2(x / 23, z / 23, 25) * 6) * k; };
export const lakeD = (x: number, z: number) => x < lakeB.x0 - 260 || x > lakeB.x1 + 260 || z < lakeB.z0 - 260 || z > lakeB.z1 + 260 ? 1e4 : sdPoly(LAKE, x, z) + shore(x, z);
export const creekD = (x: number, z: number) => { const c = creek.near(x, z); return c ? c.d - CREEK_W(z) : 1e4; };
export const riverD = (x: number, z: number) => { const c = river.near(x, z); return c ? c.d - RHW(x, z) + wn(x, z, 340, 26) * 22 : 1e4; };
/** 核弹坑半径随方位变化 */
export const craterR = (a: number) => 1500 + 130 * Math.sin(a * 2 + .7) + 90 * Math.sin(a * 3 + 2.1) + 60 * Math.sin(a * 5 + .4);
/** 常年积水的低洼街区（85）：返回积水程度 */
export const flood = (x: number, z: number) => { const b = beltAt(x, z); return b < 3 || b > 5 ? 0 : smooth(.56, .74, wn(x, z, 1250, 31) + .32 * noise2(x / 330, z / 330, 32) - (placeAt(x, z, 260) ? 1 : 0) - .25 * (1 - smooth(0, 700, Math.min(Math.abs(riverD(x, z)), 5000)))) * cityW(x, z); };

const ZG = 220, ZX = Math.floor(REGION_BOUNDS[0] / ZG) - 2, ZZ = Math.floor(REGION_BOUNDS[1] / ZG) - 2, ZW = Math.ceil(REGION_BOUNDS[2] / ZG) + 2 - ZX, ZH = Math.ceil(REGION_BOUNDS[3] / ZG) + 2 - ZZ, zones = new Uint8Array(ZW * ZH);
/** 220 米一格的分区，懒填；0 表示还没算 */
export function zoneCell(x: number, z: number): Z { const i = Math.floor(x / ZG), j = Math.floor(z / ZG), a = i - ZX, b = j - ZZ, k = a >= 0 && b >= 0 && a < ZW && b < ZH ? b * ZW + a : -1; if (k >= 0 && zones[k]) return zones[k] - 1; const v = zoneAt((i + .5) * ZG, (j + .5) * ZG); if (k >= 0) zones[k] = v + 1; return v; }

/** 菱湖岸边湿地有多宽：有的地方田一直种到水边，有的地方泥滩和苇荡伸出去一百多米 */
export const marsh = (x: number, z: number) => 9 + 125 * smooth(-.1, .62, noise2(x / 230, z / 230, 61) + .5 * noise2(x / 71, z / 71, 62));
/** 区域内（regionW = 1）的地面。结果写进 g。 */
let OLD = false;
/** 繁荣纪元的地面：没有弹坑、积水和两百年间冲出来的小河，也没有后来挖的坑 */
export function groundOld(x: number, z: number, g: Ground): void { OLD = true; try { ground(x, z, g); } finally { OLD = false; } if (g.surf === S.Rubble) g.surfW = 0; g.veg *= .55; }
export function ground(x: number, z: number, g: Ground): void {
  const base = plain(x, z); let h = base; g.water = -Infinity; g.veg = 0; g.surf = S.Auto; g.surfW = 0;
  const dx = x - CENTER[0], dz = z - CENTER[1], r = Math.hypot(dx, dz);
  if (r < 4200 && !OLD) {
    const R = craterR(Math.atan2(dz, dx)), t = r / R; // 坑底平坦如湖床，坑沿翻起，外圈是半埋在沙里的混凝土堆
    if (t < 1) h = base - 58 * (1 - smooth(.18, 1.02, t)) + 15 * smooth(.72, 1, t); else h += 15 * (1 - smooth(1, 1.34, t));
    h += noise2(x / 210, z / 210, 41) * 5 * smooth(.35, .9, t) * (1 - smooth(1.7, 2.6, t)); const m = Math.max(0, noise2(x / 95, z / 95, 42) + .15) * 15 * smooth(.86, 1.05, t) * (1 - smooth(1.5, 2.3, t)); h += m;
    if (t < 1.04) { g.surf = S.Sand; g.surfW = 1; g.veg = 0; } else { g.surf = S.Rubble; g.surfW = 1; }
  } else {
    // 查分区时把坐标扰动一下，分区边界就不是 220 米的方块。城区不指定材质：街道和地块由图层来画，漏出来的缝跟着底图走
    const zn = zoneCell(x + wn(x, z, 300, 45) * 170, z + wn(x, z, 300, 46) * 170); g.veg = .5 + .5 * treeD(x, z);
    const ns = OLD ? undefined : northAt(x, z); if (ns) { g.veg = Math.max(0, ns.veg(x, z)); if (ns.dig) h += ns.dig(x, z) * smooth(0, 24, northIn(ns, x, z)); }
    else if (farmed(x, z)) { g.surf = S.Farmland; g.surfW = smooth(-6, 60, -sdPoly(NORTH_FIELD, x, z) + 34 * noise2(x / 58, z / 58, 47) + 10 * noise2(x / 17, z / 17, 48)); g.veg = 0; } // 田的外沿慢慢退成荒地，不是一条直边
    else if (zn === Z.Place && inside(BROWN, x, z)) { g.surf = S.Farmland; g.surfW = 1; g.veg = 0; } else if (zn === Z.Field) g.veg *= .72; else if (zn === Z.Wild) { /* 引擎按底图长森林和草地 */ } else if (zn === Z.Village) g.veg *= .6;
    else if (inside(PARK, x, z)) g.veg = parkVeg(x, z); else if (inside(AIRPORT, x, z)) { const k = smooth(0, 150, -sdPoly(AIRPORT, x, z) + 70 * noise2(x / 90, z / 90, 49) + 22 * noise2(x / 24, z / 24, 50)); g.surf = S.Grass; g.surfW = Math.min(1, k * 1.6); g.veg = .75 * (1 - k); } else if (zn === Z.Place) g.veg = .12;
    else g.veg = Math.min(1, .1 + Math.max(0, wildness(x, z) - .3) * 1.3 + .8 * (1 - dense(x, z)));
    if (!ns && Math.abs(x - 9480) < 500 && Math.abs(z + 10940) < 200) g.veg = mix(g.veg, .92 * smooth(38, 74, distLine(HIGHWAY, x, z) + 9 * noise2(x / 31, z / 31, 63)), smooth(0, 60, Math.min(500 - Math.abs(x - 9480), 200 - Math.abs(z + 10940)))); // 公路镇：路和房子占着的一条没有树，坡上是松柏林（208）
    const f = OLD ? 0 : flood(x, z); if (f > 0) { h -= f * 1.7; if (f > .25) g.water = base - .75; }
  }
  const lk = lakeD(x, z);
  if (lk < 240) { // 南岸和东岸是浅滩（73、110）
    const shelf = mix(24, 46, Math.max(smooth(60, 620, z), smooth(-1050, -380, x))) /* 南岸和东岸的坡缓一倍，过渡段拉长，免得湖底起一道台阶、水面看出一条直边 */, lv = LEVEL + LAKE_LV; if (lk < 0) { h = lv - Math.min(7.5, .12 + -lk / shelf); g.water = lv; g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else { h = mix(lv + .12 + lk * .012, h, smooth(0, 200, lk)); const w = marsh(x, z), far = lk + 9 * noise2(x / 19, z / 19, 28) + 5 * noise2(x / 7, z / 7, 28), k = noise2(x / 41, z / 41, 65) + .5 * noise2(x / 13, z / 13, 66);
      if (far < w) { g.surf = far < 3 + w * .5 * smooth(-.2, .45, noise2(x / 57, z / 57, 64)) || k < -.45 ? S.Mud : k < -.12 ? S.Dirt : S.DryGrass; g.surfW = (g.surf === S.DryGrass ? .8 : .95) * (1 - smooth(w * .6, w, far)); } g.veg *= smooth(4, 14 + w * .4, lk); if (lk < 3) g.water = lv; }
  }
  if (x > -470 && x < 30 && z > -740 && z < -210) g.veg *= smooth(13, 30, distLine(KILN_ROAD, x, z) + 5 * noise2(x / 17, z / 17, 92)); // 砖厂到北门的路和两边的铺面
  if (x > -2560 && x < -780 && z > -2000 && z < -1040) g.veg *= mix(.08, 1, smooth(-20, 50, sdPoly(SHORE_N, x, z) + 24 * noise2(x / 40, z / 40, 29))); // 菱湖北岸的村子、承包田、养殖塘：树由场地自己种
  const rv = river.near(x, z); if (rv && rv.d < 420) { const d = rv.d - RHW(x, z) + wn(x, z, 340, 26) * 22, lv = LEVEL + rv.v; if (d < 200) { if (d < 0) { h = lv - .8 - Math.min(6, -d / 11); g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else h = mix(lv - .7, h, smooth(-2, 60, d)); if (d < 14) g.water = lv; if (d > 0 && d < 46) { g.surf = S.Grass; g.surfW = .8; } } }
  const cr = OLD && z > BROOK_END ? undefined : creek.near(x, z); if (cr) { const w = CREEK_W(z), d = cr.d - w + noise2(x / 21, z / 21, 23) * 1.8; if (d < 30) { if (d < 0) { h = cr.v - Math.min(1.1, .1 - d * .16); g.surf = S.Gravel; g.surfW = 1; g.veg = 0; } else h = Math.min(h, mix(cr.v - .02, h, smooth(-.5, 14, d))); if (d < 3) g.water = cr.v; } }
  const cq = cored(x, z); if (cq > -90) { const k = smooth(-90, -12, cq); h = mix(h, CORE_Y, k); if (g.water > -1e8 && k > .1) g.water = -Infinity; if (cq > 0) { g.veg = 0; g.surf = S.Auto; g.surfW = 0; } }
  if (OLD) { const d = stnCut(x, z) + dockCut(x, z); if (d > 0) { h -= d; g.veg = 0; } }
  g.h = h;
}
/** 市中心样板的地面是平的：一层层街和车道要对得上 */
const CORE_Y = plain(CORE[0], CORE[1]);
const SHORE_N: [number, number][] = [[-900, -1060], [-840, -1690], [-1290, -1930], [-1560, -1960], [-2480, -1930], [-2460, -1480], [-2100, -1500], [-1500, -1580], [-1150, -1300]];
const HIGHWAY: [number, number][] = [[9940, -10999], [9000, -10888]];
/** 公园里的树：前哨基地和周围的砍伐区空出来（242：砍掉三分之一以上）。南门外的街、西门外的田、东门外两座村子、北门集市都没有树；树的疏密不随章节变，早期也是空地 */
const CLEAR = [[-100, 56, 100, 252], [-222, -116, -64, 104], [90, -92, 176, 0], [94, 22, 180, 110], [-36, -236, 36, -56]], THIN = [[60, -305, 605, -80], [80, 56, 566, 335], [-196, 256, -20, 625]];
const away = (q: number[], x: number, z: number) => Math.hypot(Math.max(q[0] - x, 0, x - q[2]), Math.max(q[1] - z, 0, z - q[3]));
function parkVeg(x: number, z: number) { const n = 7 * noise2(x / 23, z / 23, 61); let v = smooth(85, 210, Math.hypot(x + 5, z + 15)) * (Math.abs(x) < 26 && z > 60 ? .1 : 1); for (const q of CLEAR) v *= smooth(4, 26, away(q, x, z) + n); for (const q of THIN) v *= .42 + .58 * smooth(0, 30, away(q, x, z) + n); return v; }

const tmp: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 区块生成器用：区域内的地面海拔，与 world.groundAt 相同 */
export function groundY(x: number, z: number): number { ground(x, z, tmp); return tmp.h; }
export function groundInfo(x: number, z: number): Ground { const g: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }; ground(x, z, g); return g; }

export const PIT = WELL;
/** 平原和城区以外的地形改动；城区本身由 town.ts 按 regionW、ground 接进底图 */
export const extra: TerrainPatch[] = [
  // 场地边缘的河：两边的地形按 regionW 过渡，河道在这里接顺。再往外是引擎的河网，走向相同（world/corridor.ts）
  { id: 'scenes:river', siteKey: SITE, bounds: [-37000, 14000, 37000, 40000], order: 5, apply(x, z, _ch, g) {
    const w = regionW(x, z); if (w >= 1 || w <= 0) return; const c = river.near(x, z); if (!c) return; const hw = RHW(x, z), d = c.d - hw + wn(x, z, 340, 26) * Math.min(22, hw * .3), lv = LEVEL + c.v; if (d > 700) return;
    if (d < 0) { g.h = lv - .5 - Math.min(5, -d / 9); g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else { const top = lv + .4 + d * (.3 + .22 * wn(x, z, 900, 27)) + d * d * .0006; if (g.h > top) g.h = mix(top, g.h, smooth(260, 700, d)); else if (d < 40) g.h = Math.max(g.h, lv + .3); if (d < 7) { g.surf = S.Gravel; g.surfW = .6; g.veg *= .3; } }
    g.water = d < 6 ? lv : g.water;
  } },
  // 巨石城外地铁站的明挖口
  { id: 'scenes:nmetro', siteKey: SITE, bounds: [NMETRO[0] - 52, NMETRO[1] - 52, NMETRO[0] + 52, NMETRO[1] + 52], order: 31, changesAt: [547, 1010], apply(x, z, ch, g) { const d = ch >= 547 && ch < 1010 ? cutDepth(x, z) : 0; if (d > 0) { g.h -= d; g.veg = 0; } } },
  // 曙光城南的隧道坡道
  { id: 'scenes:podao', siteKey: SITE, bounds: [PODAO[0] - 10, PODAO[1] - 106, PODAO[0] + 10, PODAO[1] + 118], order: 31, changesAt: [550], apply(x, z, ch, g) { const d = ch >= 550 ? rampCut(x, z) : 0; if (d > 0) { g.h -= d; g.veg = 0; } } },
  // 百货大楼下地库的坡道
  { id: 'scenes:garage', siteKey: SITE, bounds: [garageAt()[0] - 26, garageAt()[1] - 26, garageAt()[0] + 26, garageAt()[1] + 26], order: 31, changesAt: [], apply(x, z, _ch, g) { const d = garageCut(x, z); if (d > 0) { g.h -= d; g.veg = 0; } } },
  // 母巢的井口（外形见 shared/maw.ts）：第 635 章以前是一口井；636–638 章巨口顶出来，四周堆着吐出来的土方，还有战斗机翻滚犁出的沟；639 章起巨口缩回，留下深坑
  { id: 'scenes:pit', siteKey: SITE, bounds: [PIT.x - 160, PIT.z - 160, PIT.x + 160, PIT.z + 160], order: 30, changesAt: [636, 639], apply(x, z, ch, g) {
    const u = x - PIT.x, v = z - PIT.z, r = Math.hypot(u, v), o = ch >= 639 ? DROP.pit : DROP.well, d = ch >= 639 ? r + noise2(x / 14, z / 14, 44) * 2.5 : r + noise2(x / 5, z / 5, 44) * .8;
    if (ch >= 636) { const n = noise2(x / 7, z / 7, 46), t = distLine(WRECK.trail, u, v) + 1.4 * n + .5 * noise2(x / 1.9, z / 1.9, 46), k = smooth(124, 70, r) * (.72 + .5 * noise2(x / 13, z / 13, 49)); /* 机身是一路弹跳着过来的：沟时深时浅，越远越浅 */ if (t < 5) { g.h += k * (.3 * smooth(5, 2.6, t) - 1.1 * smooth(2.8, .6, t)); g.veg = 0; } }
    if (ch >= 636 && ch < 639) { if (r < 66) { const h = heap(u, v), k = Math.max(smooth(66, 48, r), smooth(0, .8, h)); g.h += h - 14 * smooth(15.5, 9.5, r); g.surf = noise2(x / 9, z / 9, 45) > .12 ? S.Gravel : S.Dirt; g.surfW = k; g.veg = 0; } return; }
    if (d < o.R * 2.4) { g.h += drop(d, o); g.surf = d < o.R ? S.Rock : S.Sand; g.surfW = 1; g.veg = 0; }
  } },
];

