// 废弃小镇（919–921）：十号定居点以北约二十公里的林区边上，一层平房、围墙、歪歪扭扭的街，两侧是小树林。掠夺者在这里伏击车队（920），镇中心放过一枚定时的核弹，后来被运走（921）。坐标 ll:112.31935819,21.6998626。
// 推测的：镇子多大、街怎么拐、有多少房子；路障和烧毁的车是按“伏击车队”画的。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import type { StyName, Layer } from '../../styles.ts';
import { M } from '../../city.ts';
import { place, type Item, type Place } from '../../kit.ts';
import { RoadCls, Z, road, wn, type Line, type Site as Def, type SiteDef } from '../../site.ts';
import { Path, sdPoly, type P } from '../../poly.ts';
import { bushes, crater, fire, junk, poles, trees, well } from '../../north/kit.ts';
import type { Fire } from '../../fx.ts';
import { mossOf } from '../laishan/moss.ts';
import { slim } from '../luoye/lib.ts';
import { people } from '../xizhou/folk.ts';
import { wreck } from '../xizhou/war.ts';
import { HUE, K, MC, Site, T as TT, crate, face, jig, mx, truck, type RGB } from '../haiya1/lib.ts';
import { dem } from './dem_town.ts';

const SITE = 'll:112.31935819,21.6998626', BOX: [number, number, number, number] = [-720, -720, 720, 720], T = { wait: 919, fight: 920, after: 921 } as const;
/** 镇子的边、歪歪扭扭的主街和几条巷子 */
const EDGE: P[] = [[-150, -270], [-30, -310], [110, -290], [176, -190], [160, -60], [186, 70], [150, 210], [40, 300], [-90, 290], [-170, 190], [-150, 60], [-184, -80]];
const MAIN: P[] = [[-60, 720], [-52, 520], [-20, 360], [-34, 280], [12, 214], [-14, 150], [22, 84], [-4, 14], [14, -52], [-22, -120], [18, -190], [2, -262], [34, -360], [20, -520], [48, -720]];
const LANES: P[][] = [[[-6, 20], [-54, 34], [-98, 12], [-150, 30]], [[-4, 14], [48, -6], [92, 18], [156, 2]], [[18, 200], [66, 216], [104, 186], [140, 196]], [[-16, 160], [-62, 176], [-110, 152], [-148, 160]], [[-20, -112], [-70, -132], [-112, -104], [-158, -124]], [[-14, -138], [44, -150], [88, -124], [150, -140]]];
const LINES: Line[] = [road('fu', MAIN, 3, RoadCls.Dirt, { ruin: .5, lamps: false, through: true })], ps = new Path([MAIN, ...LANES], 90), pm = new Path([MAIN], 90), nearS = (x: number, z: number) => ps.near(x, z)?.d ?? 1e4;
const SQ = { x: 2, z: 8, r: 17 } as const;
interface Home { x: number; z: number; g: number; a: number; b: number; seed: number; k: number }
/** 沿街的平房，朝向跟着街拐；后面再散几栋 */
const HOMES: Home[] = (() => { const o: Home[] = [], r = rng(920); let n = 0; for (const [li, l] of [MAIN, ...LANES].entries()) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (const e of [-1, 1]) for (const row of [0, 1]) for (let v = 6 + r() * 5; v < L; v += 15 + r() * 7) { const w = 4.4 + r() * 2.6, d = 3.4 + r() * 1.2, off = 6.4 + d + r() * 3 + row * 22, x = a[0] + ux * v - uz * e * off, z = a[1] + uz * v + ux * e * off; if (sdPoly(EDGE, x, z) > -9 || Math.hypot(x - SQ.x, z - SQ.z) < SQ.r + 7 || nearS(x, z) < d + 4 || o.some(q => Math.hypot(q.x - x, q.z - z) < 13) || r() < .1) continue; o.push({ x, z, g: Math.atan2(uz, ux) + (e > 0 ? Math.PI : 0) + (r() - .5) * .3, a: w, b: d, seed: 920 + n++ * 5, k: r() }); } void li; } return o; })();
const shape = (x: number, z: number): number => { const d = sdPoly(EDGE, x, z), real = dem(x, z); return mix(mix(16.5 + x * .012, real, .35), real, smooth(-20, 120, d)) + .25 * noise2(x / 26, z / 26, 921); };
const weightAt = (x: number, z: number): number => { const n = 24 * wn(x, z, 110, 922), e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return Math.max(1 - smooth(120, 260, sdPoly(EDGE, x, z) + n), 1 - smooth(12, 60, (pm.near(x, z)?.d ?? 1e4) + n * .2)) * smooth(8, 90, e); };
function ground(x: number, z: number, g: Ground): void { const d = sdPoly(EDGE, x, z), s = nearS(x, z), n = wn(x, z, 44, 923); g.h = shape(x, z); g.water = -Infinity; if (s < 5 + 3 * n || Math.hypot(x - SQ.x, z - SQ.z) < SQ.r) { g.veg = .06; g.surf = Surf.Dirt; g.surfW = .85; return; } if (d < 4 + 8 * n) { /* 路边还是踏实的土，往外荒草慢慢合拢 */ const q = smooth(5, 21, s + 9 * n + 5 * noise2(x / 9, z / 9, 924)); g.veg = .12 + .5 * q; g.surf = Surf.Dirt; g.surfW = .7 * (1 - q); return; } g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; }

const SKIN: [Layer, RGB][] = [['plaster', mx(MC.ceramic, MC.sand, .4, .8)], ['brick', mx(MC.rust, MC.concrete, .45, .9)], ['concrete_worn', mx(MC.concrete, MC.sand, .3, .85)], ['plaster', mx(MC.ceramic, MC.olive, .25, .78)]];
const town: Place = place('h10:fuji', EDGE.map(([x, z]): P => [x * 1.12, z * 1.12]), [T.wait, T.fight, T.after], (ch, e) => {
  const S = new Site(e, [0, 0], 0), r = rng(9200), hot = ch >= T.wait && ch < T.after, hurt = ch >= T.fight; for (const l of LANES) S.street(l, 2, RoadCls.Dirt, { lamps: false, flat: true, ruin: .5 }); S.spot(SQ.x, SQ.z, SQ.r, mx(MC.sand, MC.soil, .5, .74), .8, .2, 5);
  HOMES.forEach((b, i) => { const [lay, c] = SKIN[(b.seed * 3 >> 1) % 4], broke = b.k < .24, o = { seed: b.seed, wear: .85, green: .4 + b.k * .3, soot: hurt && b.k > .82 ? .8 : .1, lit: 0, dir: b.k * 6.28 }; S.bld(b.x, b.z, b.a, b.b, broke ? 2.6 : 3 + (b.seed % 4) * .15, broke ? M.Box : M.House, 'house' as StyName, lay, jig(c, .8 + b.k * .25), { ...o, roof: b.k > .6 ? 'corrugated' : 'roof_tile', rtint: b.k > .6 ? mx(TT.tin, MC.rust, .5) : mx(MC.rust, MC.graphite, .35, .85), keep: broke ? .45 + b.k : hurt && b.k > .82 ? .6 : 1 }, b.g);
    /* 院墙：齐胸到两米高的砖墙，塌了几段 */ const A = b.a + 3.2, B = b.b + 5.4, w: [number, number, number, number][] = [[-A, -B, A, -B], [-A, b.b + 2, -A, -B], [A, b.b + 2, A, -B]]; if (b.k > .2) w.forEach(([s0, t0, s1, t1], j) => { const L = Math.hypot(s1 - s0, t1 - t0), n = Math.max(1, Math.round(L / 4)), dg = Math.atan2(t1 - t0, s1 - s0), C = Math.cos(b.g), D = Math.sin(b.g); for (let q = 0; q < n; q++) { if (((q * 7 + j * 5 + i) % 9) < 2) continue; const u = (q + .5) / n, s = mix(s0, s1, u), t = mix(t0, t1, u), x = b.x + C * s - D * t, z = b.z + D * s + C * t; if (nearS(x, z) < 3.4 || HOMES.some(h => h !== b && Math.hypot(h.x - x, h.z - z) < 6.4)) continue; S.put(x, z, b.g + dg, L / n / 2 + .5, 1, p => { const m = p.f(), h = 1.85 - ((q * 3 + i) % 5) * .22, a = L / n / 2; m.mat('plain', (i + j) % 3 ? 'brick' : 'rubble', jig((i + j) % 3 ? mx(MC.rust, MC.concrete, .5, .85) : mx(MC.concrete, MC.sand, .4, .75), .9 + (q % 3) * .06), { seed: i + q, wear: .9, green: .4 }); if (p.lod > 1 && (q + i) % 4 === 0) { m.box(-a / 2, -.5, 0, a / 2, h, .13); m.box(a / 2, -.5, 0, a / 2, h * .55, .13); } else m.box(0, -.5, 0, a, h, .13); }); } }); });
  S.put(SQ.x + 6, SQ.z - 5, .4, 3, 1, p => well(p)); slim(e, () => { const at: [number, number, number][] = []; for (let i = 0; i < 90; i++) { const x = (r() * 2 - 1) * 190, z = (r() * 2 - 1) * 310; if (sdPoly(EDGE, x, z) > -4 || nearS(x, z) < 6 || HOMES.some(h => Math.hypot(h.x - x, h.z - z) < 8.5)) continue; if (i % 2) at.push([x, z, 4 + r() * 6]); else bushes(S, x, z, 3, 11, i, .7, 1); } trees(S, at, 924); for (let i = 0; i < 22; i++) { const h = HOMES[(i * 13) % HOMES.length]; S.put(h.x + Math.sin(h.g) * (h.b + 4), h.z - Math.cos(h.g) * (h.b + 4), i, 2, 2, p => junk(p, 1.6, i)); } poles(S, MAIN.slice(3, -3).map(([x, z]): P => [x + 5, z]), 7.5, 38); });
  // 两侧的小树林
  const g: [number, number, number][] = []; for (let i = 0; i < 150; i++) { const e0 = i % 2 ? 1 : -1, x = e0 * (188 + r() * 70), z = (r() * 2 - 1) * 260; if (sdPoly(EDGE, x, z) > 8) g.push([x, z, 7 + r() * 7]); } slim(e, () => trees(S, g, 925));
  if (hot || hurt) { // 路障、掠夺者的车、镇中心的木箱；打过以后是弹坑和烧毁的车
    for (const [z, x] of [[196, 4], [-176, 14]] as const) S.put(x, z, .1, 6, 1, p => { const m = p.f(); for (let i = 0; i < 9; i++) crate(m, -4 + (i % 5) * 2, (i % 2) * .5, .8, .6, .5, jig(i % 3 ? TT.old : mx(MC.rust, MC.graphite, .3), .8), i > 4 ? .95 : 0, i); m.mat('metal', 'rust', K.iron, { wear: 1 }); for (let i = 0; i < 4; i++) { m.bar([-4.5 + i * 3, 0, -1.4], [-3.4 + i * 3, 1.5, -.4], .1); m.bar([-3.4 + i * 3, 0, -1.4], [-4.5 + i * 3, 1.5, -.4], .1); } });
    if (!hurt) { S.put(SQ.x - 4, SQ.z + 2, .3, 3, 1, p => { const m = p.f(); m.mat('plain', 'bark', TT.plank, { wear: .4 }); m.box(0, .12, 0, 1.6, .24, 1); m.mat('metal', 'concrete', mx(MC.olive, MC.graphite, .3), { wear: .4 }); m.limb([[-1.2, .72, 0], [.9, .72, 0], [1.35, .72, 0]], [.46, .46, .2], 16, true); m.mat('metal', 'concrete', mx(MC.hazard, MC.straw, .3)); m.box(-.3, .3, .47, .16, 1.1, .03); }); for (let i = 0; i < 4; i++) S.put(...([[-62, 44], [70, -14], [-78, -126], [62, 206]] as P[])[i], i, 5, 1, p => truck(p, { c: jig(mx(MC.rust, K.khaki, .4), .8), load: i % 2 ? 'none' : 'crates', seed: 900 + i })); people(S, [[SQ.x, SQ.z, 9, 12, 'worker'], [-24, 176, 5, 12, 'worker'], [20, -160, 5, 12, 'worker']], 926); }
    else { for (const [x, z, a] of [[-8, 176, 1.3], [16, 100, 1.9], [4, -30, 1.4], [-14, -104, 1.8], [34, 210, .4]] as const) wreck(S, x, z, a, Math.abs(x * 3 + z)); for (let i = 0; i < 24; i++) crater(S, (r() * 2 - 1) * 120, (r() * 2 - 1) * 240, 1.4 + r() * 2.4, i + 920, ch < T.after ? .9 : .5); if (ch < T.after) for (let i = 0; i < 5; i++) S.put([-8, 60, -70, 20, -30][i] + 4, [170, 40, -120, -96, 210][i], i, 2, 1, p => fire(p, true, true, i)); }
  } void face; void HUE;
});
const smoke: Fire[] = [{ at: [[-8, 176, 60, .5], [16, 100, 55, .45], [4, -30, 70, .55], [-60, -118, 45, .4]], from: T.fight, to: T.after, black: true, R: 500 }, { at: [[-8, 176, 35, .3], [16, 100, 30, .25]], from: T.after, to: 922, R: 500 }];
const places: Place[] = [town], region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const live = (x: number, z: number) => Math.min(1, .8 + .4 * noise2(x / 210, z / 210, 777)), veil = mossOf({ box: BOX, from: 601, to: 860, live: 789, veil: (x, z, ch) => ch > 789 ? 0 : live(x, z), husk: (x, z, ch) => ch < 790 ? 0 : (1 - (ch - 790) / 70) * live(x, z), edge: weightAt });
const open = (): Def => ({
  center: [0, 0], weight: weightAt, ground, plain: shape, lake: () => 1e4, region, lines: LINES, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .8, ruin: () => .5, worn: () => 1, marks: () => 0, farm: () => 'none', places, place: (x, z, m) => sdPoly(EDGE, x, z) < m ? 'village' : undefined, lit: () => false,
  /* “天国”：601 章盖满，790 章清掉以后剩干皮 */ gloom: [601, 830], over: veil,
});
export const haiya10t: SiteDef = { id: 'haiya10t', siteKey: SITE, bounds: [...BOX], top: 45, changesAt: [601, 790, 800, 815, 830, 845, 860, T.wait, T.fight, T.after, 922], smoke, open };
export type { Item };
