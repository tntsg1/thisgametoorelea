// 样板区地形：把任何底图改成平原、湖泊、河道和核弹坑，边缘平滑接回周围。Worker 建地块、主线程查高度、区块生成器摆建筑都用这里的 ground()。
import type { Ground, Surf, TerrainPatch } from '../../../contracts/world.ts';
import { mix, noise2, smooth } from '../../shared/noise.ts';
import { Field, Path, bbox, inside, sdPoly } from './poly.ts';
import { AIRPORT, CENTER, CREEK, CREEK_W, LAKE, LAKE_LV, PARK, REGION, REGION_BOUNDS, RIVER, RIVER_HW, SITE, Z, beltAt, sdRing5, farmed, placeAt, treeD, wildness, wn, zoneAt } from './plan.ts';

/** 平原基准海拔。集成方更换底图后如需抬高或降低整片区域，只改这里。 */
export const LEVEL = 0;
const S = { Grass: 1, DryGrass: 2, Forest: 3, Farmland: 4, Dirt: 5, Mud: 6, Sand: 7, Gravel: 8, Rock: 9, Concrete: 13, Rubble: 15 } as Record<string, Surf>;

const [BX0, BZ0, BX1, BZ1] = REGION_BOUNDS;
const region = new Field(BX0, BZ0, BX1, BZ1, 900, (x, z) => sdPoly(REGION, x, z));
/** 0 = 完全用底图，1 = 完全用本文件的地形 */
export const regionW = (x: number, z: number) => { const d = region.at(x, z) + noise2(x / 5200, z / 5200, 3) * 2200; return 1 - smooth(-1500, 8200, d); };
export const cityW = (x: number, z: number) => 1 - smooth(-300, 3800, sdRing5(x, z));

const gauss = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, a: number) => { const u = (x - cx) / rx, v = (z - cz) / rz, c = Math.cos(a), s = Math.sin(a), p = u * c + v * s, q = -u * s + v * c, e = p * p + q * q; return e > 9 ? 0 : Math.exp(-e); };
/** 不含水系和弹坑的平原面 */
export function plain(x: number, z: number): number {
  const c = cityW(x, z), wild = 1 - c;
  let h = LEVEL + 115.4 - 11.5 * smooth(3000, 24000, z) + 9 * smooth(29000, 42000, z) + 20 * smooth(-7000, -26000, z);
  h += noise2(x / 4600, z / 4600, 5) * (1.6 + 3.4 * wild);
  if (wild > .01) {
    h += wild * wild * noise2(x / 1350, z / 1350, 6) * 3.2 * smooth(900, 3500, Math.hypot(x, z)) ;
    h += 24 * gauss(x, z, 10300, -11300, 5200, 1500, .62) + 30 * gauss(x, z, -7600, -17600, 4200, 3200, .4) + 16 * gauss(x, z, 5600, -15600, 1700, 1500, 0); // 公路镇地势较高（208、234），榆木区隆起（153），中洲基地缓坡（199）
    const hill = smooth(-28200, -33500, z) + smooth(21000, 29500, x) * smooth(6000, -4000, z) * .7 + smooth(-19000, -28500, x) * .55; if (hill > 0) h += hill * (46 + 60 * noise2(x / 2100, z / 2100, 7) + 26 * noise2(x / 800, z / 800, 8));
  }
  return h;
}
const creekV: number[] = []; { let v = LEVEL + LAKE_LV - .1; for (const [x, z] of CREEK) { v = Math.min(v - .004, plain(x, z) - 1.5); creekV.push(v); } }
const creek = new Path([CREEK], 80, creekV), river = new Path([RIVER], 420), lakeB = bbox(LAKE);
const riverLv = (x: number) => LEVEL + 96 - x * 5e-5;
export const lakeD = (x: number, z: number) => x < lakeB.x0 - 260 || x > lakeB.x1 + 260 || z < lakeB.z0 - 260 || z > lakeB.z1 + 260 ? 1e4 : sdPoly(LAKE, x, z) + noise2(x / 46, z / 46, 21) * 9;
export const creekD = (x: number, z: number) => { const c = creek.near(x, z); return c ? c.d - CREEK_W(z) : 1e4; };
export const riverD = (x: number, z: number) => { const c = river.near(x, z); return c ? c.d - RIVER_HW(x) : 1e4; };
/** 核弹坑半径随方位变化 */
export const craterR = (a: number) => 1500 + 130 * Math.sin(a * 2 + .7) + 90 * Math.sin(a * 3 + 2.1) + 60 * Math.sin(a * 5 + .4);
/** 常年积水的低洼街区（85）：返回积水程度 */
export const flood = (x: number, z: number) => { const b = beltAt(x, z); return b < 3 || b > 5 ? 0 : smooth(.56, .74, wn(x, z, 1250, 31) + .32 * noise2(x / 330, z / 330, 32) - (placeAt(x, z, 260) ? 1 : 0) - .25 * (1 - smooth(0, 700, Math.min(Math.abs(riverD(x, z)), 5000)))) * cityW(x, z); };

const zones = new Map<number, Z>();
export function zoneCell(x: number, z: number): Z { const i = Math.floor(x / 220), j = Math.floor(z / 220), k = i * 8192 + j; let v = zones.get(k); if (v === undefined) { v = zoneAt((i + .5) * 220, (j + .5) * 220); zones.set(k, v); } return v; }

/** 区域内（regionW = 1）的地面。结果写进 g。 */
export function ground(x: number, z: number, g: Ground): void {
  const base = plain(x, z); let h = base; g.water = -Infinity; g.veg = 0; g.surf = S.Auto; g.surfW = 0;
  const dx = x - CENTER[0], dz = z - CENTER[1], r = Math.hypot(dx, dz);
  if (r < 4200) {
    const R = craterR(Math.atan2(dz, dx)), t = r / R; // 坑底平坦如湖床，坑沿翻起，外圈是半埋在沙里的混凝土堆
    if (t < 1) h = base - 58 * (1 - smooth(.18, 1.02, t)) + 15 * smooth(.72, 1, t); else h += 15 * (1 - smooth(1, 1.34, t));
    h += noise2(x / 210, z / 210, 41) * 5 * smooth(.35, .9, t) * (1 - smooth(1.7, 2.6, t)); const m = Math.max(0, noise2(x / 95, z / 95, 42) + .15) * 15 * smooth(.86, 1.05, t) * (1 - smooth(1.5, 2.3, t)); h += m;
    if (t < 1.04) { g.surf = S.Sand; g.surfW = 1; g.veg = 0; } else { g.surf = S.Rubble; g.surfW = 1; }
  } else {
    const zn = zoneCell(x, z);
    g.veg = .5 + .5 * treeD(x, z); // 野地不指定材质，跟着底图走，边界才不会成块
    if (zn === Z.Field) { if (farmed(x, z)) { g.surf = S.Farmland; g.surfW = 1; g.veg = 0; } else g.veg *= .72; } else if (zn === Z.Wild) { /* 引擎按底图长森林和草地 */ }
    else if (zn === Z.Village) g.veg *= .6;
    else if (zn === Z.Place) { if (inside(PARK, x, z)) g.veg = parkVeg(x, z); else if (inside(AIRPORT, x, z)) { g.surf = S.Grass; g.surfW = .8; g.veg = 0; } else { g.surf = S.Dirt; g.surfW = .7; g.veg = 0; } }
    else { const w = wildness(x, z); if (w > .55) g.veg = 1; else { g.surf = S.Rubble; g.surfW = .85; g.veg = 0; } }
    const f = flood(x, z); if (f > 0) { h -= f * 1.7; if (f > .25) g.water = base - .75; }
  }
  const lk = lakeD(x, z);
  if (lk < 240) { // 南岸和东岸是浅滩（73、110）
    const shelf = z > 300 || x > -700 ? 46 : 24, lv = LEVEL + LAKE_LV; if (lk < 0) { h = lv - Math.min(7.5, .12 + -lk / shelf); g.water = lv; g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else { h = mix(lv + .12 + lk * .012, h, smooth(0, 200, lk)); if (lk < 34) { g.surf = lk < 9 ? S.Mud : S.Grass; g.surfW = 1; g.veg *= smooth(6, 40, lk); } if (lk < 3) g.water = lv; }
  }
  const rv = river.near(x, z); if (rv) { const d = rv.d - RIVER_HW(x), lv = riverLv(x); if (d < 160) { if (d < 0) { h = lv - 1 - Math.min(6, -d / 11); g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else h = mix(lv - .8, h, smooth(-2, 46, d)); if (d < 14) g.water = lv; if (d > 0 && d < 46) { g.surf = S.Grass; g.surfW = 1; } } }
  const cr = creek.near(x, z); if (cr) { const w = CREEK_W(z), d = cr.d - w + noise2(x / 21, z / 21, 23) * 1.8; if (d < 30) { if (d < 0) { h = cr.v - Math.min(1.1, .1 - d * .16); g.surf = S.Gravel; g.surfW = 1; g.veg = 0; } else h = Math.min(h, mix(cr.v - .02, h, smooth(-.5, 14, d))); if (d < 3) g.water = cr.v; } }
  g.h = h;
}
/** 公园里的树：前哨基地和周围的砍伐区空出来（242：砍掉三分之一以上） */
function parkVeg(x: number, z: number) { const d = Math.hypot(x + 5, z + 15); return smooth(85, 210, d) * (Math.abs(x) < 26 && z > 60 ? .1 : 1); }

const tmp: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 区块生成器用：区域内的地面海拔，与 world.groundAt 相同 */
export function groundY(x: number, z: number): number { ground(x, z, tmp); return tmp.h; }
export function groundInfo(x: number, z: number): Ground { const g: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }; ground(x, z, g); return g; }

export const PIT = { x: -380, z: 18060 };
export const patches: TerrainPatch[] = [
  { id: 'scenes:region', siteKey: SITE, bounds: REGION_BOUNDS, order: 0, apply(x, z, _ch, g) {
    const w = regionW(x, z); if (w <= 0) return; ground(x, z, tmp); if (w >= 1) { Object.assign(g, tmp); return; }
    const water = g.water; g.h = mix(g.h, tmp.h, w); g.water = tmp.water > -1e8 && w > .15 ? mix(g.h - .5, tmp.water, smooth(.15, 1, w)) : water; g.veg = mix(g.veg, tmp.veg, w); if (w > .45) { g.surf = tmp.surf; g.surfW = tmp.surfW * smooth(.45, 1, w); }
  } },
  // 母巢的“井”：第 635 章孢子从这里喷出；第 639 章大嘴缩回地下，留下深坑
  { id: 'scenes:pit', siteKey: SITE, bounds: [PIT.x - 160, PIT.z - 160, PIT.x + 160, PIT.z + 160], order: 30, changesAt: [639], apply(x, z, ch, g) {
    const d = Math.hypot(x - PIT.x, z - PIT.z) + noise2(x / 14, z / 14, 44) * 5, R = ch >= 639 ? 44 : 13, D = ch >= 639 ? 170 : 46; if (d < R * 2.4) { g.h += R * .1 * smooth(R * 2.4, R, d) - D * (1 - smooth(R * .55, R, d)); g.surf = d < R ? S.Rock : S.Sand; g.surfW = 1; g.veg = 0; }
  } },
];

