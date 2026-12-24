// 一号定居点的地面：黑沙滩、后面的平地、码头填出来的地，和随章节还原回去的样子。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { BOX, CITY, FILL, ROWS, QUAY, SITE, SPACE, STA, T, WALL, bay, beach, bed, cleared, dem, ordAt, sdPoly, edge, fillD, railD, spaced, weightAt } from './plan.ts';

/** 滩后的平地：近海五六米，往北慢慢高起来，到边上就是真实地形 */
const inland = (x: number, z: number, d: number): number => { const own = 5 + 4.2 * smooth(300, 2600, d) + 1.7 * wn(x, z, 1100, 21) * smooth(200, 900, d) + .5 * wn(x, z, 260, 22), real = Math.max(1.6, dem(x, z)) + .5 * wn(x, z, 260, 22), k = smooth(80, 1300, edge(x, z)) * (1 - .8 * smooth(1700, 3000, d)); return mix(real, own, k); };
/** 没填海以前的地面 */
export function natural(x: number, z: number): number {
  const d = beach(x, z); if (d <= 0) return bed(-d) - .25 * wn(x, z, 90, 23) * smooth(0, 60, -d); const b = 2.5 * smooth(0, 70, d) + 2 * smooth(55, 150, d), flat = inland(x, z, d);
  return mix(b + .3 * wn(x, z, 38, 24) * smooth(20, 90, d), flat, smooth(110, 330, d));
}
/** 车站和货场的平整 */
const graded = (x: number, z: number, h: number): number => { const a = Math.max(STA.x0 - 30 - x, x - STA.x1 - 10, STA.z0 - 12 - z, z + 1135); if (a < 60) h = mix(STA.y, h, smooth(0, 60, a)); return h; };
/** 一点的地面。stage 见 fillD */
export function shape(x: number, z: number, stage: number): number {
  let h = natural(x, z); if (stage > 1) h = graded(x, z, h); if (stage < 1 || x < WALL.x0 - 60 || x > FILL.x1 + 160 || z < FILL.z0 - 160 || z > FILL.z1 + 260) return h; const d = fillD(x, z, stage);
  if (d < 4) return h > QUAY ? mix(QUAY, h, smooth(-60, 0, d)) : mix(QUAY, h, smooth(-9, -1, d)); /* 岸壁前沿九米以内由码头面盖住，地形从那里往下掉 */
  /* 码头前面挖深，停得下大船 */ if (h < 0 && x > FILL.x0 - 60 && z > FILL.zs - 40) h = Math.min(h, mix(-13.5, h, smooth(60, 230, d))); if (h > QUAY && z < FILL.z0 + 10) h = mix(QUAY, h, smooth(0, 90, d)); return h;
}
function paint(x: number, z: number, stage: number, g: Ground, h: number): void {
  const d = beach(x, z); g.water = -Infinity; g.h = h; if (h < -.6) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } if (stage && fillD(x, z, stage) < -2) { g.veg = 0; g.surf = Surf.Concrete; g.surfW = .9; return; }
  if (d > 60 && sdPoly(CITY, x, z) < 0 && ordAt(x, z) < 1600) { g.veg = .08; g.surf = Surf.Dirt; g.surfW = .7 + .2 * wn(x, z, 60, 29); return; }
  const n = wn(x, z, 120, 25), sand = 1 - smooth(120, 260, d + 50 * n), scrub = smooth(170, 520, d + 90 * n); g.veg = .42 * scrub * (.55 + .6 * smooth(-.1, .5, wn(x, z, 420, 26))) * smooth(9, 40, railD(x, z));
  if (sand > .5) { g.surf = Surf.Sand; g.surfW = .95; } else if (n + .4 * wn(x, z, 46, 27) > .22) { g.surf = Surf.Dirt; g.surfW = .5; } else { g.surf = Surf.DryGrass; g.surfW = clamp(.75 - .35 * smooth(600, 2400, d)); }
  const c = cleared(x, z); if (c < 1) { g.veg = mix(1, g.veg, c); g.surfW *= c; if (c < .02) g.surf = Surf.Auto; }
}
const at = (x: number, z: number, stage: number, g: Ground): void => { paint(x, z, stage, g, shape(x, z, stage)); };
/** 规划以填好的样子（899）为准，楼脚都按它算；以前的章由 patch 改回去 */
export const ground = (x: number, z: number, g: Ground): void => at(x, z, 2, g);
export const plain = (x: number, z: number): number => Math.max(1.2, shape(x, z, 2));
const o: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
export const patches: TerrainPatch[] = [
  /* 底图上湾口被低地堵着，挖开。只往下挖，精细地形推上来以后再算一遍也不会变 */
  { id: 'scenes:haiya1-bay', siteKey: SITE, bounds: [-4300, 3900, 11200, 16300], order: 2, apply(x, z, _ch, g) { const d = bay(x, z); if (d > 220) return; const k = smooth(0, 260, z - 3900) * smooth(0, d < 0 && g.h < 0 ? 2600 : 260, Math.min(x + 4300, 11200 - x, 16300 - z)); const h = d < 0 ? bed(-d) : .5 + d * .045; if (h < g.h) { g.h = mix(g.h, h, k); if (d < 0 && k > .5) { g.water = -Infinity; g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; } else if (d < 90 && k > .5) { g.veg *= .2; g.surf = Surf.Sand; g.surfW = .8; } } } },
  /* 变种人守着的时候，战壕两边的林子砍光踩烂了，好开枪；离岸多远见 plan.ts 的 ROWS */
  { id: 'scenes:haiya1-war', siteKey: SITE, bounds: [-2200, BOX[1] + 300, 3000, 1500], order: 1, changesAt: [T.war, T.box], apply(x, z, ch, g) { if (ch < T.war || ch >= T.box || g.h < 1) return; const d = beach(x, z), n = 30 * wn(x, z, 140, 28); let k = 0; for (const [q, x0, x1] of ROWS) if (Math.abs(d - q) < 140) k = Math.max(k, (1 - smooth(45, 105, Math.abs(d - q + 20) + n)) * smooth(0, 90, Math.min(x - x0 + 60, x1 + 60 - x))); if (!k) return; g.veg *= 1 - .92 * k; if (k > .4) { g.surf = Surf.Dirt; g.surfW = Math.max(g.surfW, .75 * k); } } },
  { id: 'scenes:haiya1-space', siteKey: SITE, bounds: [SPACE.x0 - 260, SPACE.z0 - 260, SPACE.x1 + 260, SPACE.z1 + 260], order: 1, changesAt: [T.space], apply(x, z, ch, g) { if (ch < T.space) return; const k = spaced(x, z); if (!k) return; g.veg *= 1 - .8 * k; if (k > .5) { g.surf = wn(x, z, 120, 79) > .1 ? Surf.Dirt : Surf.DryGrass; g.surfW = .6; } } },
  /* 899 章以前码头还没填完 */
  { id: 'scenes:haiya1-fill', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.box, T.city], apply(x, z, ch, g) { if (ch >= T.city || weightAt(x, z) < 1) return; const near = x > WALL.x0 - 70 && x < FILL.x1 + 170 && z > FILL.z0 - 170 && z < FILL.z1 + 270 || x > STA.x0 - 100 && x < STA.x1 + 80 && z > STA.z0 - 80 && z < -1070; if (!near) return; at(x, z, ch >= T.box ? 1 : 0, o); Object.assign(g, o); } },
];
