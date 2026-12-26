// 号角堡：军团在 2 号绿洲最大的基地（495–501）。坐标 ll:90.79,40.69，米，x 向东、z 向南，原点是正中的中央地堡，和地下剖面 haojiaobao 同一个原点。
// 写到的：占地几平方公里；15.7 公里坑道把混凝土掩体和战壕连成一片；半球形的旋转装甲炮塔、高射炮、反坦克炮、重机枪阵地；四面各有一条六车道公路，从附近的河堤引来一条水渠（496）；495 章起被围、断水；中央地堡在正中，正门朝南，499 章守军撤走（499）。
// 推测：防线的平面（顺着地势的多边形）、反坦克壕和三角桩、四个角上各放什么、水渠从西北来、在哪里被炸断、撤走以后慢慢被沙埋。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { distLine, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

const { abs, floor, hypot, max, min } = Math;
export const SITE = 'll:90.79,40.69', E = 5200;
/** 建起来（跟猎鹰王国结盟以后，推测）、被围断水、守军撤走、沙子埋上来（推测） */ export const T = { open: 423, siege: 495, left: 499, sand: 560 } as const;

// ───────── 平面 ─────────
/** 主防线：不规则的十二边形，折角顶在外面 */
export const BASE: P[] = [[-1340, -700], [-640, -1180], [380, -1090], [1080, -1310], [1530, -560], [1400, 430], [1130, 1090], [260, 1230], [-540, 1110], [-1130, 1390], [-1590, 560], [-1450, -110]];
/** 离主防线多远：里头是负的 */ export const baseD = (x: number, z: number): number => sdPoly(BASE, x, z);
/** 四条六车道公路，都通到中央的环路 */ export const LOOP = { a: 250, b: 215, c: 70 } as const;
const H = RoadCls.Hwy, o = { ruin: .1, through: true, lamps: false, raw: true, from: T.open };
export const HWY: Record<'n' | 's' | 'e' | 'w', P[]> = {
  n: [[0, -215], [0, -700], [-10, -1200], [-60, -2000], [-170, -3000], [-210, -5200]], s: [[0, 215], [0, 700], [10, 1300], [90, 2100], [150, 3100], [120, 5200]],
  e: [[250, 0], [800, 0], [1500, -10], [2300, -80], [3300, -110], [5200, 40]], w: [[-250, 0], [-800, 0], [-1550, 10], [-2400, 110], [-3300, 170], [-5200, 90]],
};
const loop = (a: number, b: number, c: number): P[] => [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]];
/** 基地里的环路：主防线往里退二百七十米 */ export const BELT: P[] = BASE.map(([x, z]) => { const l = hypot(x, z), k = (l - 330) / l; return [x * k, z * k]; });
export const LINES: Line[] = [
  ...(['n', 's', 'e', 'w'] as const).map(k => road('hj-' + k, HWY[k], 13.5, H, o)),
  { id: 'hj-loop', pts: [...loop(LOOP.a, LOOP.b, LOOP.c), loop(LOOP.a, LOOP.b, LOOP.c)[0]], hw: 7, cls: H, ...o }, { id: 'hj-belt', pts: [...BELT, BELT[0]], hw: 4.6, cls: RoadCls.St, ...o },
];
/** 离公路边多远 */
export const hwyD = (x: number, z: number): number => { let d = 1e9; for (const q of [HWY.n, HWY.s, HWY.e, HWY.w]) d = min(d, distLine(q, x, z)); return d - 13.5; };
export const beltD = (x: number, z: number): number => distLine(BELT, x, z, true) - 4.6;

// ───────── 水渠 ─────────
/** 从西北边的河堤引来，进基地以后流进沉淀池（496） */ export const CANAL: P[] = [[-5200, -3420], [-4300, -2860], [-3300, -2300], [-2400, -1660], [-1700, -1090], [-1250, -760], [-880, -560], [-790, -500]];
/** 渠口半宽、渠底半宽、深 */ export const CW = 7, CF = 2.6, CD = 3;
/** 沉淀池：中心、半长、半宽 */ export const POND = { x: -720, z: -455, a: 74, b: 48 } as const;
/** 渠被炸断的地方（495） */ export const CUT: P = [-2400, -1660];
export const canalD = (x: number, z: number): number => x > -700 || z > -380 ? 1e9 : distLine(CANAL, x, z);
export const pondD = (x: number, z: number): number => max(abs(x - POND.x) - POND.a, abs(z - POND.z) - POND.b);

// ───────── 高低 ─────────
/** 反坦克壕：主防线外一百六十米，离公路近的地方断开 */ export const DITCH = { d: 160, w: 6.5, deep: 3.4 } as const;
/** 台阶沟：正门在南面，和剖面里一样长（z 18–29.6） */ export const STAIR = { x: 3, z0: 17.4, z1: 29.8, deep: 8 } as const;
/** 推平以后的地面：天然地形最贴的一个斜面，几乎是平的 */ export const level = (x: number, z: number): number => 803.1 + .0005 * x + .0004 * z;
/** 天然的地面只留一点起伏；沙丘在外头 */
export function plain(x: number, z: number): number { const r = hypot(x, z), k = smooth(1500, 3600, r), h = mix(level(x, z), dem(x, z), .12 + .88 * k); return h + (.35 + 1.5 * smooth(1500, 2600, r)) * wn(x, z, 330, 41) + .16 * wn(x, z, 60, 42) + 3.4 * smooth(1800, 3000, r) * max(0, 1 - abs(wn(x, z, 520, 43)) * 2.6) * (.5 + .5 * wn(x, z, 1300, 44)); }
export function height(x: number, z: number, ch: number): number {
  let h = plain(x, z); const r = hypot(x, z); if (ch < T.open) return h;
  if (r < 420) h = mix(level(x, z), h, smooth(300, 420, r));
  if (r > 300 && r < 3400) { const road = hwyD(x, z), d = baseD(x, z);
    if (abs(d - DITCH.d) < 40 && road > 14) { const u = abs(d - DITCH.d - 5 * wn(x, z, 90, 45)), k = smooth(14, 26, road) * smooth(10, 22, canalD(x, z)), full = ch >= T.sand ? .55 : 1; h += k * (-DITCH.deep * full * smooth(DITCH.w, DITCH.w * .45, u) + 1.3 * full * smooth(10, 0, abs(d - DITCH.d + 13))); }
    if (road < 40) h = mix(plain(x, z) * .2 + (level(x, z) + (h - level(x, z)) * .6) * .8, h, smooth(4, 40, road)); }
  const c = canalD(x, z); if (c < 30) { const y = plain(x, z), bank = 1.1 * smooth(22, 9, c); h = y + bank - (CD + bank) * smooth(CW, CF, c); if (ch >= T.siege) { const e = hypot(x - CUT[0], z - CUT[1]); if (e < 60) h = mix(y - 4.6 * smooth(26, 6, e + 5 * wn(x, z, 14, 46)) + 1.2 * smooth(10, 0, abs(e - 30)), h, smooth(24, 44, e)); } if (ch >= T.sand) h += 1.5 * smooth(CW, CF, c) * (.6 + .5 * wn(x, z, 70, 47)); }
  const p = pondD(x, z); if (p < 20) h = min(h, level(x, z) + 1 * smooth(18, 6, p) - 4.4 * smooth(0, -9, p));
  if (abs(x) < STAIR.x + .9 && z > STAIR.z0 - 1 && z < STAIR.z1 + .4) h = level(x, z) - STAIR.deep * clamp((STAIR.z1 - z) / (STAIR.z1 - 18), 0, 1) - .3;
  return h;
}
export const weight = (x: number, z: number): number => { const r = hypot(x, z); return r < 2950 ? 1 : 1 - smooth(3000, 4900, r + 300 * wn(x, z, 1100, 61) * smooth(2950, 3400, r)); };

// ───────── 着色 ─────────
export function ground(x: number, z: number, g: Ground, ch: number): void {
  const r = hypot(x, z), n = wn(x, z, 210, 62), n2 = wn(x, z, 55, 63), fine = wn(x, z, 17, 64), h = g.h = height(x, z, ch), d = baseD(x, z), c = canalD(x, z), old = ch >= T.sand; g.water = -Infinity; g.veg = 0; g.surf = Surf.Sand; g.surfW = 1;
  /* 基地外头：沙只堆在迎风的西北面，越靠近防线踩得越秃；别的地方露出戈壁本来的样子 */ const far = min(d, hwyD(x, z) + 380) + 130 * wn(x, z, 620, 80); if (far > 420) { const up = smooth(0, .9, (-x - z) / (r * 1.414 + 1)), k = max(1.15 * up * smooth(4600, 2300, r) - .6, -.55) + .62 * wn(x, z, 1700, 81) + .46 * wn(x, z, 560, 82) + .3 * n + .16 * n2 + .08 * fine; g.surfW = mix(1, smooth(-.05, .18, k), smooth(420, 900, far)); }
  const v = n + .5 * n2 + .3 * fine; if (v > .16) g.surf = Surf.Gravel; if (ch < T.open) return;
  /* 防线里外踩硬、轧烂的土，越靠近防线越秃 */ if (ch >= T.open && d < 330) { const k = smooth(330, 60, d) * (old ? .5 : 1) + .45 * v; if (k > .42) g.surf = v > .34 ? Surf.Gravel : Surf.Dirt; }
  if (c < 24 || pondD(x, z) < 16) { g.surfW = 1; const w = ch < T.siege, y = plain(x, z), p = pondD(x, z) < 16; g.surf = c < CW + 1 || p && pondD(x, z) < 1 ? (w ? Surf.Concrete : Surf.Mud) : Surf.Dirt; if (w) g.water = (p ? level(x, z) : y) - .85; else if (old) g.surf = Surf.Sand; }
  if (abs(d - DITCH.d) < 24 && hwyD(x, z) > 16 && c > 20) g.surf = Surf.Dirt;
}
/** 没建起来以前是一片平沙地；495 章渠断了；以后沙子埋上来。平时按有人守着、水还通着算 */
export const eras: TerrainPatch = { id: 'scenes:haojiao-eras', siteKey: SITE, bounds: [-5000, -4900, 5000, 5000], order: 1, changesAt: [T.open, T.siege, T.sand], apply(x, z, ch, g) {
  if (ch >= T.open && ch < T.siege) return; const c = canalD(x, z), wet = c < 62 || pondD(x, z) < 24, d = wet ? 0 : baseD(x, z); if (ch >= T.siege && ch < T.sand && !wet || d > 330 && (ch >= T.sand || hwyD(x, z) > 40)) return;
  const k = weight(x, z); if (k >= 1) ground(x, z, g, ch); else if (k > 0) { const h0 = g.h; ground(x, z, g, ch); g.h = mix(h0, g.h, k); }
} };
export { clamp, mix, noise2, smooth, wn, floor };
