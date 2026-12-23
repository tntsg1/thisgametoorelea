// 鹿头山（255–280、343）：红河镇北边隔着汉江的一片山。红河方和蛇氏族在这里挖壕沟僵持了将近一百章，以鹿头山为界反复争几个山头，纵深十来公里（265、277）。
// 地形就是真实高程，圈外完全是底图；只有五处归规划管：主峰和前沿、炮位、江边的后方营地、对面的山头、对面的后方。哪座山头归谁、壕沟走向是推测：红河方在南，三道壕沟贴着主峰北坡，防炮洞在南坡（343）。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, type P } from '../../poly.ts';
import { HILL } from './lutoudem.ts';
import { SITE, T } from './plan.ts';

export interface Spot { id: string; name: string; x: number; z: number; /** 完全归规划管的半长、半宽；放大 k 倍的地方完全回到底图 */ a: number; b: number; k: number }
export const SPOTS: Spot[] = [
  { id: 'front', name: '鹿头山', x: 3300, z: -16900, a: 1900, b: 1650, k: 1.18 },
  { id: 'guns', name: '炮位', x: 4480, z: -14950, a: 185, b: 185, k: 1.8 },
  { id: 'depot', name: '后方营地', x: 4150, z: -12900, a: 230, b: 230, k: 1.75 },
  { id: 'foe', name: '对面的山头', x: 4950, z: -19150, a: 185, b: 185, k: 1.8 },
  { id: 'rear', name: '对面的后方', x: 3700, z: -21110, a: 175, b: 175, k: 1.8 },
];
export const spotOf = (id: string) => SPOTS.find(s => s.id === id)!;
/** 这条线以北归本文件管，以南是红河镇的平地 */
export const NORTH = -9000, TOP = -21500;
const at = (x: number, z: number): { s: Spot; d: number } | undefined => { for (const s of SPOTS) { const d = Math.hypot((x - s.x) / s.a, (z - s.z) / s.b); if (d < s.k) return { s, d }; } return; };
export const hillWeight = (x: number, z: number): number => { const q = at(x, z); if (!q || q.d <= 1) return q ? 1 : 0; const u = (q.d - 1) / (q.s.k - 1); return 1 - smooth(0, 1, clamp(u + .3 * noise2(x / 90, z / 90, 121) * Math.min(1, u * 5) * Math.min(1, (1 - u) * 5))); };
export const hillAt = (x: number, z: number): number => { const q = at(x, z); return q ? HILL[q.s.id](x, z) + noise2(x / 74, z / 74, 122) * 1.6 + noise2(x / 21, z / 21, 123) * .35 : 0; };

// ───────── 壕沟 ─────────
/** 红河方：第一、二、三道；交通壕 */
export const RED: P[][] = [
  [[1880, -16470], [2110, -16610], [2330, -16660], [2560, -16520], [2790, -16430], [3040, -16500], [3270, -16690], [3480, -16860], [3680, -17000], [3880, -17010], [4060, -16870], [4240, -16640], [4430, -16440], [4680, -16230]],
  [[2020, -16110], [2260, -16190], [2520, -16150], [2780, -16100], [3020, -16190], [3290, -16330], [3540, -16460], [3790, -16500], [4010, -16400], [4230, -16240], [4430, -16010]],
  [[2560, -15830], [2830, -15790], [3090, -15840], [3370, -15910], [3640, -15950], [3900, -15900], [4140, -15800]],
];
export const RED_LINK: P[][] = [[[2560, -15830], [2500, -15980], [2520, -16150], [2470, -16330], [2560, -16520]], [[3090, -15840], [3140, -16010], [3020, -16190], [3080, -16350], [3040, -16500]], [[3640, -15950], [3590, -16180], [3680, -16330], [3540, -16460], [3620, -16700], [3680, -17000]], [[4140, -15800], [4190, -15990], [4230, -16240], [4180, -16430], [4240, -16640]]];
/** 对面：两道，和南边那道之间隔着三四百米到七八百米 */
export const FOE: P[][] = [
  [[1930, -17370], [2160, -17300], [2390, -17340], [2600, -17290], [2830, -17380], [3050, -17520], [3300, -17700], [3560, -17830], [3790, -17800]],
  [[2140, -17760], [2390, -17820], [2650, -17800], [2910, -17910], [3180, -18060], [3450, -18160]],
];
export const FOE_LINK: P[][] = [[[2390, -17340], [2330, -17560], [2390, -17820]], [[3050, -17520], [2960, -17700], [2910, -17910]], [[3560, -17830], [3440, -17980], [3450, -18160]]];
/** 上山的土路：江边营地方向上来，过炮位，到南坡 */
export const TRACKS: P[][] = [[[4330, -15310], [4200, -15440], [3960, -15500], [3700, -15560], [3420, -15590], [3130, -15560], [2880, -15600], [2640, -15660]], [[3700, -15560], [3780, -15700], [3900, -15900]], [[2640, -18480], [2720, -18260], [2780, -18080], [2650, -17800]]];
const LINES2 = [...RED, ...RED_LINK, ...FOE, ...FOE_LINK], seg = (l: P[], x: number, z: number) => { let d = 1e9; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], u = l[i + 1][0] - a[0], v = l[i + 1][1] - a[1], k = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a[0] - u * k, z - a[1] - v * k)); } return d; };
const F = spotOf('front'), BOX: [number, number, number, number] = [F.x - F.a * 1.2, F.z - F.b * 1.2, F.x + F.a * 1.2, F.z + F.b * 1.2];
/** 到最近一道壕沟的距离；两边第一道壕沟之间的无人地带（0–1）。第一次用到才算 */
let near: Field | undefined, none: Field | undefined;
export const ditchAt = (x: number, z: number) => (near ??= new Field(...BOX, 24, (a, b) => Math.min(400, ...LINES2.map(l => seg(l, a, b))))).at(x, z);
const NOMAN = (a: number, b: number) => { const p = seg(RED[0], a, b), q = seg(FOE[0], a, b), gap = p + q, u = p / gap; return (1 - smooth(520, 900, gap)) * smooth(.02, .2, u) * (1 - smooth(.8, .98, u)); };
export const nomanAt = (x: number, z: number) => (none ??= new Field(...BOX, 40, NOMAN)).at(x, z);

export function hillGround(x: number, z: number, g: Ground): void { g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; g.veg = 1; g.h = hillAt(x, z); }
/** 打仗把山头打秃：壕沟两边清了射界，无人地带的林子炸光；343 章以后慢慢长回草，520 章以后长回小树 */
export const hillPatch: TerrainPatch = { id: 'scenes:honghe-lutou', siteKey: SITE, bounds: [BOX[0], BOX[1], BOX[2], BOX[3]], order: 30, changesAt: [T.trench, T.peace, T.slump], apply(x, z, ch, g) {
  if (ch < T.trench) return; const n = noise2(x / 46, z / 46, 124), n2 = noise2(x / 13, z / 13, 125), a = 1 - smooth(26, 92, ditchAt(x, z) + 34 * n + 10 * n2), b = nomanAt(x, z) * smooth(-.55, -.05, n + .4 * n2 + .1), k = Math.max(a, b * .97); if (k <= .02) return;
  const old = ch >= T.slump ? .72 : ch >= T.peace ? .3 : 0; g.veg *= 1 - k * (.98 - old); const w = k * mix(.9, .28, old); if (w > .05) { g.surf = n2 + .5 * n > .22 ? Surf.Mud : n2 < -.32 ? Surf.Gravel : Surf.Dirt; g.surfW = Math.max(g.surfW, w); }
} };
const ring = (s: Spot, id: string, R: number, ch: [number, number], bare: number): TerrainPatch => ({ id: 'scenes:honghe-' + id, siteKey: SITE, bounds: [s.x - R * 1.4, s.z - R * 1.4, s.x + R * 1.4, s.z + R * 1.4], order: 30, changesAt: ch, apply(x, z, c, g) { if (c < ch[0]) return; const d = Math.hypot(x - s.x, z - s.z) + 26 * noise2(x / 41, z / 41, 126) + 8 * noise2(x / 12, z / 12, 127), k = 1 - smooth(R * .62, R, d), old = c >= ch[1]; if (k <= 0) return; g.veg *= 1 - k * (old ? .55 : .96); g.surf = noise2(x / 17, z / 17, 128) > .3 ? Surf.Gravel : Surf.Dirt; g.surfW = Math.max(g.surfW, k * bare * (old ? .35 : 1)); } });
export const hillPatches: TerrainPatch[] = [hillPatch, ring(spotOf('guns'), 'guns', 150, [T.trench, T.peace], .8), ring(spotOf('depot'), 'depot', 200, [T.war, T.peace], .75), ring(spotOf('foe'), 'foe', 150, [T.trench, T.peace], .8), ring(spotOf('rear'), 'rear', 140, [T.war, T.peace], .7)];
