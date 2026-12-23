// 汉江在清泉市北面被城市所在的台地盖住了三十公里：江面只有两百多米高，平原有六百多米。
// 处理成战后抬升的台地堵江（推测）：西端积成堰塞湖，水从地下走，在东端台地脚下的乱石里涌出来。
// 这里只收拾两端：水面尽头加滑坡堆积的起伏，离开水面的干河滩去掉沙子、长回林草。
import type { TerrainPatch } from '../../../contracts/world.ts';
import { clamp, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { regionW } from '../city/terrain.ts';
import { nz } from './links.ts';

const GRAVEL = 8, ROCK = 9;
/** 底图里江心线的 z，从 x = -14000 起每公里一个（由河网数据量出来） */
const Z = [-13150, -13575, -13225, -13225, -13250, -13075, -14100, -15700, -16175, -14550, -14350, -15125, -16425, -17650, -18050, -17525, -16650, -16375, -16950, -17475, -17425, -17725, -18425, -19675, -21500, -20800, -19550, -18725, -18125, -17300, -16000, -14950, -14625, -14925, -15375];
const mid = (x: number) => { const u = clamp((x + 14000) / 1000, 0, Z.length - 1.001), i = Math.floor(u), t = u - i; return Z[i] + (Z[i + 1] - Z[i]) * t; };
/** 江面海拔：两头之间一直线，误差不到一米 */
const level = (x: number) => 211.9 - x * .00049;
export const hanPatch: TerrainPatch = { id: 'land:han', siteKey: 'qingquan:', order: 24, bounds: [-14500, -23000, 20500, -11000], apply(x, z, _c, g: GroundX) {
  const w = regionW(x, z); if (w <= .0002 || w >= .6) return; const wet = g.water > -1e8 && g.water < 260, near = 1 - smooth(520, 1050, Math.abs(z - mid(x))); if (!wet && near <= 0) return;
  const lv = wet ? g.water : level(x), end = smooth(.0002, .006, w) * (1 - smooth(.3, .6, w)), k = end * near;
  // 堆积体：大小三级的土包，水边的变成湾、岬和小岛
  if (k > 0) { const a = nz(x / 420, z / 420, 81), b = nz(x / 130, z / 130, 82), c = nz(x / 38, z / 38, 83); g.h += k * ((a - .5) * 26 + (b - .42) * 13 + (c - .5) * 4 - 1.5); }
  const up = g.h - lv, dry = smooth(.8, 3.5, up) * smooth(0, .004, w);
  if (dry > 0) { g.surfW *= 1 - dry; g.veg = Math.max(g.veg, .92 * dry); const r = nz(x / 57, z / 57, 84) * end; if (r > .62 && up > 1.5) { g.surf = r > .76 ? ROCK : GRAVEL; g.surfW = smooth(.62, .8, r) * .8 * near; g.veg *= .6; } }
  if (wet && up > 9) g.water = -Infinity;
  // 平原脚下还没回到平地、又比江面低的洼地：积水成塘
  if (!wet && up < -.4 && near > .5) g.water = lv;
} };
