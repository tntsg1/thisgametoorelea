// 落叶城的地面：高程照真实地形，只修铁路和公路的路基、站场、河岸、溪沟。材质和草木按章节写：382 章以前是荒地和林子，建营以后踩成泥地，建城以后一片片整平。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { inside, sdPoly } from '../../poly.ts';
import { wn } from '../../site.ts';
import { LOBE, dem } from './dem.ts';
import { AIR, ANCHORS, BASE, BOX, CITY, FENCE, HWY, LOBES, POND, POW, SITE, STAGES, STONE, T, YARD, creekAt, grown, hwyAt, onDeck, ordAt, railAt, riverAt, un, yardY } from './plan.ts';

/** 真实高程。几处小块用细一些的表，边上接回大表 */
export function base(x: number, z: number): number {
  let h = dem(x, z); for (const l of LOBES) { const d = Math.hypot(x - l.x, z - l.z); if (d < l.r * 1.35) h = mix(h, LOBE[l.id](x, z), 1 - smooth(l.r * .9, l.r * 1.3, d)); }
  return h + noise2(x / 74, z / 74, 41) * .35 + noise2(x / 23, z / 23, 42) * .08;
}
const inYard = (x: number, z: number): number => { const [s, t] = un(x, z); return Math.max(YARD.s0 - s, s - YARD.s1, YARD.t0 - t, t - YARD.t1); };
/** 西边两处公路过沟的地方，路面照这个高度走 */
const HY: [number, number][] = [[-9640, 485.6], [-9740, 482.4], [-9820, 480.2], [-10060, 480.4], [-10160, 482.6], [-10260, 487.4]];
const hwyY = (x: number): number | undefined => { if (x > HY[0][0] || x < HY[5][0]) return; for (let i = 0; i < 5; i++) if (x >= HY[i + 1][0]) { const k = (x - HY[i][0]) / (HY[i + 1][0] - HY[i][0]); return mix(HY[i][1], HY[i + 1][1], k); } return; };
/** 路基：路面半宽 w 以内是 y，两边按坡接回原地面 */
const bank = (h: number, y: number, d: number, w: number, slope = 1.6): number => { if (d <= w) return y; const e = (d - w) / slope; return h < y ? Math.max(h, y - e) : Math.min(h, y + e); };
/** rails 为假时是 517 章以前，还没有铁路 */
export function shape(x: number, z: number, rails: boolean): number {
  let h = base(x, z);
  if (rails) { const o = inYard(x, z); if (o < 40) { const y = yardY(clamp(un(x, z)[0], YARD.s0, YARD.s1)); h = o <= 0 ? y : bank(h, y, o, 0, 2.4); } const r = railAt(x, z); if (r && !r.deck && r.d < 60 && o > 0) h = bank(h, r.y, r.d, 5.2); }
  if (z < -2700 && z > -2990 && x < HY[0][0] && x > HY[5][0]) { const y = hwyY(x), d = hwyAt(x, z); if (y !== undefined && d < 40 && (x > -9850 || x < -10040)) h = bank(h, y, d, 7.5, 1.8); }
  return h;
}
/** 桥面和高架按它走 */
export function plain(x: number, z: number): number {
  const h = shape(x, z, true), y = hwyAt(x, z) < 14 ? hwyY(x) : undefined; if (y !== undefined) return Math.max(h, y); const r = riverAt(x, z), c = creekAt(x, z); let q = h;
  if (r && r.d < 60) q = Math.max(q, r.lv + 6 * (1 - smooth(10, 60, r.d)) + (h - r.lv) * smooth(10, 60, r.d)); if (c && c.d < 26) q = Math.max(q, c.lv + 2.6 * (1 - smooth(8, 26, c.d)) + (h - c.lv) * smooth(8, 26, c.d)); return q;
}
/** 岸坡：水下按深度，水上在 w 米内升到原地面 */
function shore(h: number, d: number, lv: number, w: number, dep: number, g: Ground, stone = 0, bar = w * .5, bed: number = Surf.Gravel, bw = .85): number {
  if (d < 0) { g.water = lv; g.veg = 0; g.surf = bed; g.surfW = bw; return lv - dep; } const k = smooth(0, w, d), t = mix(lv + .15, Math.max(h, lv + .6), k); g.veg *= smooth(bar * .3, bar * 1.6, d); if (d < bar) { g.surf = stone > .5 ? Surf.Concrete : bed; g.surfW = bw * (1 - smooth(bar * .6, bar, d)); } return t;
}
const pondD = (x: number, z: number): number => Math.hypot(x - POND.x, z - POND.z) - POND.r;
/** 这一章城铺到哪儿：正数在外面 */
export function cityAt(x: number, z: number, ch: number): number { if (ch < T.works || x < -12600 || x > -5400 || z < -5400 || z > 900) return 1e4; const r = grown(ch); return Math.max(sdPoly(CITY, x, z), ordAt(x, z) - r); }
const camp = (x: number, z: number) => x > -7980 && x < -6820 && z > -4860 && z < -3760 ? sdPoly(FENCE, x, z) : 1e4;
/** 踩得最实的几处：营门里外、中央空场、伙房前 */
export function paint(x: number, z: number, ch: number, g: Ground, h: number): void {
  const n = wn(x, z, 260, 44), n2 = wn(x, z, 70, 45); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0;
  // 林子：北边和溪两岸密，南边平原上是荒草和零星的树丛（382、383、402）
  const hills = smooth(484, 500, h + 9 * n), dale = 1 - smooth(120, 300, Math.abs(x + 6480 + (z + 4700) * .05) + 60 * n), wood = clamp(Math.max(hills, dale * .95 * smooth(-3100, -3700, z + 90 * n), smooth(.12, .42, wn(x, z, 620, 46)) * .85)); g.veg = clamp(.2 + .72 * wood + .16 * n2);
  if (wood < .35) { g.surf = n2 > .1 ? Surf.DryGrass : Surf.Auto; g.surfW = .16; }
  // 城周围的平原从 457 起开成了田（推测），树砍掉大半
  if (ch >= T.west && z > -3700) { const c = cityAt(x, z, ch), k = (1 - smooth(1500, 2400, c)) * smooth(-3700, -3300, z + 120 * n) * (1 - smooth(486, 500, h)); g.veg = mix(g.veg, Math.min(g.veg, .08 + .34 * smooth(-.1, -.4, wn(x, z, 780, 91)) + .1 * n2), k); }
  // 东边接瑞谷市的地方慢慢长成那边的林子，交界处不留直线
  if (x > -6250) { const k = smooth(-6100, -5440, x + 170 * n + 60 * n2); g.veg = mix(g.veg, clamp(.94 + .12 * n), k); g.surfW *= 1 - k; }
  const b = Math.hypot(x - BASE.x, z - BASE.z); if (b < BASE.r + 90 && ch >= T.ship) { const k = 1 - smooth(BASE.r - 25, BASE.r + 45, b + 16 * n2), old = ch >= T.works ? .5 : 1; g.veg = mix(g.veg, ch >= T.works ? .22 : .02, k); g.surf = ch >= T.works && n2 > -.1 ? Surf.DryGrass : Surf.Dirt; g.surfW = clamp(k * (.62 + .3 * n2) * old); }
  if (ch >= T.camp && ch < T.west) { const c = camp(x, z); if (c < 90) { const k = 1 - smooth(-10, 70, c + 18 * n2); g.veg = mix(g.veg, .03, k); g.surf = Surf.Dirt; g.surfW = clamp(k * (.5 + .34 * wn(x, z, 46, 47))); } }
  if (ch >= T.works) { const e = cityAt(x, z, ch); if (e < 160) { const k = 1 - smooth(-30, 110, e + 24 * n2); g.veg = mix(g.veg, .04, k); if (ch < T.rail) { g.surf = Surf.Dirt; g.surfW = clamp(Math.max(g.surfW, k * (.5 + .36 * wn(x, z, 52, 48)))); } else { g.surf = Surf.Auto; g.surfW = 0; } } }
}
/** 城外几处开出来的空地：机场、战俘营、城西停篷车的地方、北边水面的岸上。树和高草清掉 */
function cleared(x: number, z: number, ch: number, g: Ground): void {
  const cut = (d: number, veg: number, surf: number, w: number) => { const k = 1 - smooth(0, 34, d + 12 * wn(x, z, 60, 51)); if (k <= 0) return; g.veg = mix(g.veg, veg, k); if (w) { g.surf = surf; g.surfW = clamp(k * (w + .3 * wn(x, z, 38, 52))); } };
  if (ch >= T.air && ch < T.hub) { const [s, t] = airAt(x, z); if (Math.abs(s) < AIR.L + 130 && Math.abs(t + 50) < 220) cut(Math.max(Math.abs(s) - AIR.L - 60, t - 60, -t - 165), .07, Surf.DryGrass, .4); }
  if (ch >= T.name && ch < T.west) { const dx = x - POW.x, dz = z - POW.z, c = Math.cos(POW.a), q = Math.sin(POW.a); cut(Math.max(Math.abs(dx * c + dz * q) - POW.w - 28, Math.abs(dz * c - dx * q) - POW.d - 28), .04, Surf.Dirt, .4); }
  // 五辆车停了没多久：只有车圈里、拴骆驼的地方和摊子前踩出土来，边上还是草
  if (ch >= T.works && ch < T.west) { const n = 11 * wn(x, z, 19, 55) + 6 * wn(x, z, 7, 56); cut(Math.min(Math.hypot(x + 8242, z + 3454) - 12, Math.hypot((x + 8217) * .8, z + 3401) - 10, Math.hypot((x + 8270) * .7, z + 3436) - 4) + n, .1, Surf.Dirt, .42); }
  if (ch >= T.trade) cut(Math.hypot(x + 6632, z + 6886) - 58, .08, Surf.Dirt, .3);
}
const airAt = (x: number, z: number): [number, number] => { const c = Math.cos(AIR.a), q = Math.sin(AIR.a), dx = x - AIR.x, dz = z - AIR.z; return [dx * c + dz * q, dz * c - dx * q]; };
/** 一点的地面。ch 决定有没有铁路和踩出来的泥地 */
export function at(x: number, z: number, ch: number, g: Ground): void {
  let h = shape(x, z, ch >= T.rail); paint(x, z, ch, g, h); cleared(x, z, ch, g); if (ch >= T.air) { const [s, t] = airAt(x, z), d = Math.max(Math.abs(s) - AIR.L - 30, Math.abs(t) - AIR.W - 8); if (d < 14) h = mix(478.5, h, smooth(0, 14, d)); } /* 跑道要平：最多挖填 0.9 米 */ const rl = ch >= T.rail ? railAt(x, z) : undefined;
  if (rl && rl.d < 24 && !rl.deck) { g.veg = 0; g.surf = Surf.Gravel; g.surfW = .8 * (1 - smooth(6, 20, rl.d)); } if (ch >= T.rail && inYard(x, z) < 6) { g.veg = 0; g.surf = Surf.Gravel; g.surfW = .55 + .2 * wn(x, z, 40, 49); }
  const hy = hwyAt(x, z); if (hy < 22) g.veg *= smooth(9, 22, hy);
  const r = riverAt(x, z), c = creekAt(x, z); if (r && r.d < 130) h = shore(h, r.d, r.lv, 30, Math.min(4, .5 - r.d / 6), g, 0, 5.5 + 3 * wn(x, z, 44, 54), Surf.Gravel, .5);
  if (c && c.d < 40) { const w = 7 + Math.max(0, h - c.lv - 1.5) * 1.5; const q = shore(h, c.d, c.lv, w, Math.min(1.1, .3 - c.d / 4), g, 0, 1.8 + .8 * wn(x, z, 30, 53), Surf.Mud, .4); h = r && r.d < 6 ? Math.min(h, q) : Math.min(q, Math.max(h, c.lv + .3)); if (r && r.d < 0) { g.water = r.lv; g.surf = Surf.Gravel; g.surfW = .9; } }
  if (pondD(x, z) < 0 && h < POND.lv + 1.2) { const e = smooth(POND.lv + 1.2, POND.lv + .1, h); g.veg = mix(g.veg, .1, e); g.surf = Surf.Mud; g.surfW = .7 * e; if (h < POND.lv) { g.water = POND.lv; g.veg = 0; } }
  // 锚坑：链端的铁锚拖出来的深坑，飞艇走了以后还在（377、409）
  for (const [ax, az] of ANCHORS) { const d = Math.hypot(x - ax, z - az); if (d < 19) { const lip = 1.3 * Math.exp(-(((d - 11.5) / 2.6) ** 2)); h += d < 11 ? -3.6 * (1 - (d / 11) ** 2) : 0; h += lip; if (ch >= T.ship) { g.veg = 0; g.surf = Surf.Dirt; g.surfW = .9 * (1 - smooth(13, 19, d)); } } }
  { const d = Math.hypot(x - STONE[0], z - STONE[1]); if (d < 46) { h = mix(LOBE.hill(STONE[0], STONE[1]) - .4, h, smooth(20, 46, d)); if (ch >= T.name) g.veg = mix(.05, g.veg, smooth(24, 50, d)); } }
  g.h = h;
}
export const ground = (x: number, z: number, g: Ground): void => at(x, z, 630, g);
export const CHANGES: number[] = [T.ship, T.camp, T.name, T.works, T.air, T.west, T.rail, ...STAGES].filter((c, i, a) => a.indexOf(c) === i).sort((a, b) => a - b);
const o: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 引擎按第 630 章的样子铺好以后，别的章在这里改 */
export const patch = (weight: (x: number, z: number) => number): TerrainPatch => ({ id: 'scenes:luoye-chapters', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: CHANGES, apply(x, z, ch, g) { if (CHANGES.filter(c => c <= ch).length === CHANGES.filter(c => c <= 630).length) return; const w = weight(x, z); if (w <= 0) return; at(x, z, ch, o); if (w >= 1) { Object.assign(g, o); return; } if (w > .5) { g.h = mix(g.h, o.h, w); g.veg = mix(g.veg, o.veg, w); g.surf = o.surf; g.surfW = o.surfW * w; } } });
export { inside, onDeck, HWY };
