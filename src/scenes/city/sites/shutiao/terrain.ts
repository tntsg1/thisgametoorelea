// 薯条港的地面：沙滩、海边的草地、城区、田、工业区和基地的平整，以及随章节往回退成没人的沙滩和雨林。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { BOX, CITY, FARM, FARM2, IND, SITE, STAGES, T, VILLA, aveD, baseD, beach, beiD, abuD, capeD, clamp, grown, haiD, junD, mix, ordAt, sdPoly, shape, smooth, stripD, wayD, weightAt, wn, yanD } from './plan.ts';

/** 早期营地占的地（666–753），中心在老码头后面 */
export const CAMP = { x: -120, z: -70, a: 118, b: 92 } as const;
const near0 = (d: number, u: number, v: number) => 1 - smooth(u, v, d);
/** 工业区真正用到的地：码头往里五百米、东西一千三百米，边上的林子不动 */
const yard = (x: number, z: number): number => { const c = Math.cos(-.353), d = Math.sin(-.353), u = x + 5105, v = z - 2436, s = c * u + d * v, t = -d * u + c * v; return Math.max(Math.abs(s + 130) - 610, -t - 500); };
/** 被人清出来的程度：0 是林子，1 是天天有人走的地。森林长得快，只有围起来、常有人的地方是干净的 */
export function cleared(x: number, z: number, ch: number): number {
  if (ch < T.camp) return 0; const n = 26 * wn(x, z, 150, 74) + 11 * wn(x, z, 50, 75); let k = 0; /* 大片的先算，已经清干净了就不往下算：地面每个采样点都要走一遍 */
  const up = (v: number): boolean => { if (v > k) k = v; return k > .999; };
  if (ch >= T.town) { const o = ordAt(x, z), R = grown(ch), c = near0(o - R + n * 2, 50, 150); if (c > 0 && up(c * near0(sdPoly(CITY, x, z) + n, 20, 90)) || x < -4300 && up(near0(Math.max(sdPoly(IND.p as [number, number][], x, z), yard(x, z)) + n, 14, 80)) || o < R + 160 && haiD(x, z) < 40) return 1; if (x < -1600 && up(near0(sdPoly(FARM, x, z) + n, -6, 40)) || up(near0(Math.min(yanD(x, z), beiD(x, z)) + n * .3, 13, 40)) || x < -1700 && up(near0(capeD(x, z) + n * .2, 8, 22)) || ch >= 972 && x < -5700 && up(near0(abuD(x, z) + n * .4, 4, 34))) return 1; if (ch >= T.city && z < -1700 && up(near0(sdPoly(FARM2, x, z) + n, -6, 40))) return 1; if (ch >= T.villa && x < -2400 && up(near0(sdPoly(VILLA, x, z) + n, -10, 40) * .46)) return 1; if (ch >= T.strip && z < -1500 && up(Math.max(near0(stripD(x, z) + n, 14, 80), near0(wayD(x, z) + n * .3, 10, 30)))) return 1; }
  if (ch >= T.base && x < 300 && up(Math.max(near0(baseD(x, z) + n, 40, 100), near0(junD(x, z) + n * .3, 12, 34)))) return 1; if (x < -700 || x > 1000 || z < -600 || z > 400) return k;
  if (up(near0(Math.hypot(Math.max(0, Math.abs(x - CAMP.x) - CAMP.a), Math.max(0, Math.abs(z - CAMP.z) - CAMP.b)) + n, 34, 80)) || ch >= T.pier && up(near0(Math.max(Math.abs(x + 60) - 210, Math.abs(z - 60) - 90, 0) + n, 10, 60))) return 1; if (ch >= T.moon) up(near0(Math.hypot(Math.max(0, Math.abs(x - 430) - (ch < T.shed ? 170 : 270)), Math.max(0, Math.abs(z + 180) - (ch < T.shed ? 120 : 190))) + n, 14, 70)); return k;
}
const level = (ch: number): number => ch < T.base ? 0 : ch < T.town ? 1 : ch < T.strip ? 2 : 3;
function paint(x: number, z: number, ch: number, g: Ground): void {
  const h = g.h = shape(x, z, level(ch)), d = beach(x, z); g.water = -Infinity; if (h < -.5) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  const n = wn(x, z, 120, 25), m = wn(x, z, 42, 27); if (d < 60 + 9 * n + 4 * m) { g.veg = 0; g.surf = Surf.Sand; g.surfW = .98; return; } const c = cleared(x, z, ch); if (d < 84 + 12 * n) { g.veg = mix(.7, .05, c); g.surf = Surf.Sand; g.surfW = mix(.75, .4, c) * smooth(92 + 12 * n, 62, d + 10 * m) + .12; return; }
  if (c < .02) { g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; return; } const farm = ch >= T.town && (sdPoly(FARM, x, z) < 0 || ch >= T.city && sdPoly(FARM2, x, z) < 0), ind = ch >= T.town && x < -4300 ? near0(yard(x, z), -60, 30) : 0, hill = near0(baseD(x, z), 0, 60) * (ch < T.city ? 1 : .5), camp = ch < T.town ? smooth(.6, 1, c) : 0, raw = Math.max(ind * .8, hill, camp);
  /* 一片地只用一种地面，深浅靠权重连着变：两种地面来回切换，边上会像迷彩 */ const lush = x < -2500 && x > -4300 && z > 900 && z < 2150; g.veg = mix(1, farm ? .05 : mix(.1, .03, raw), smooth(0, .6, c)); g.surf = lush ? Surf.Grass : Surf.Dirt; g.surfW = lush ? .6 * c : c * (mix(.34, .62, raw) + .1 * n + .05 * m);
}
/** 规划以长满以后的样子为准，以前的章由 patch 改回去 */
export const ground = (x: number, z: number, g: Ground): void => paint(x, z, 9999, g);
export const plain = (x: number, z: number): number => Math.max(1.4, shape(x, z, 3));
const STEPS = [...new Set<number>([972, T.camp, T.pier, T.moon, T.shed, T.base, T.town, T.strip, T.city, T.villa, ...STAGES])].sort((a, b) => a - b), last = STEPS[STEPS.length - 1];
export const patches: TerrainPatch[] = [{ id: 'scenes:shutiao-years', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: STEPS, apply(x, z, ch, g) { if (ch >= last || weightAt(x, z) < .02) return; const o = { ...g }; paint(x, z, ch, o); const k = weightAt(x, z); if (k >= 1) { Object.assign(g, o); return; } g.h = g.h + (o.h - shape(x, z, 3)) * k; g.veg = mix(g.veg, o.veg, k); if (k > .5) { g.surf = o.surf; g.surfW = o.surfW; } } }];
void aveD;
