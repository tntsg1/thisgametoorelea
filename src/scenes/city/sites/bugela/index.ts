// 布格拉自由邦（313–1070 章，转述）：高科技、低生活水平的城市。成排的钢铁高楼（1062）围着火石集团大厦（653），脚下是拥挤的旧楼和窝棚；
// 西南城区有巨蛋形的生态公园（1062），东边是仿生人工厂；内战（1061 起）打烂了南区，之后重建。分区的边界、尺寸和街道走向是推测。
// 普通街坊由城市引擎生成，这里只写规划；专用构件在 src/scenes/bugela/。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, hash3, mix, rng, smooth } from '../../../../shared/noise.ts';
import { M, PAL, add, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { CONC, YARD, bx, fill, lampRow, place, street, stuff, type Era, type Item } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { areaOf, distLine, inside, type P } from '../../poly.ts';
import { RoadCls, Z, cutBy, road, within, wn, type Line, type Site, type SiteDef } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { streetLife } from '../../../bugela/streetlife.ts';
import { EGG, egg, grove, huoshi, pipeRack, plant } from '../../../bugela/landmarks.ts';
import { GLOW, WORDS, blade, icon, lin3, row, type Neon } from '../../../bugela/signs.ts';
import { fronts } from '../../../bugela/front.ts';
import { grid, SUB } from '../../../bugela/grid.ts';
import { maglev } from '../../../bugela/maglev.ts';
import { GRIME, bridge, tower } from '../../../bugela/tower.ts';
import { pods, stalls } from '../../../bugela/hang.ts';
import { cableCars, cargoRope } from '../../../bugela/ropes.ts';
import { REFIT, refitAt, refits, smoke, tickers } from '../../../bugela/refit.ts';
import { dem } from './dem.ts';
import { exits } from './exits.ts';

/** 火石大厦、市中心：和资料库的锚点一致 */
export const HQ: P = [260, -2270], CENTER: P = [300, 300], DOME: P = [-2650, 2450];
const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 钢铁高楼区、生态公园、工厂、南区 */
export const STEEL = rect(-1000, -2720, 1520, -380), PARK = rect(-3000, 2130, -2300, 2770), WORKS = rect(2720, -1000, 3980, 420), SOUTH = rect(-560, 1950, 1960, 3650);
/** 高楼区的行列：八行，大街左右各四行 */
const ROWS = [-868, -604, -340, -76, 596, 860, 1124, 1388], STEP = 136, N = 16;

/** 第 i 条横街 */
const CROSS = (i: number) => -2700 + i * 408;
interface Spot { x: number; z: number; h: number; a: number; b: number; seed: number; turn: number }
/** 每一行高楼的位置：横街、火石大厦周围留空，越靠近大厦越高 */
export function rows(): Spot[][] {
  const r = rng(1062); return ROWS.map((x, i) => { const o: Spot[] = []; for (let j = 0; j < N; j++) { const z = -2632 + j * STEP + (r() - .5) * 14, c = ((z + 2700) % 408 + 408) % 408; if (z > -440 || Math.min(c, 408 - c) < 34 || Math.hypot(x - HQ[0], z - HQ[1]) < 170) continue; const near = 1 - Math.min(1, Math.hypot(x - HQ[0], z + 1900) / 2000); o.push({ x: x + (r() - .5) * 14, z, h: 96 + near * 96 + r() * r() * 110, a: 27 + r() * 15, b: 24 + r() * 14, seed: 1000 + i * 50 + j, turn: r() < .5 ? 1 : -1 }); } return o; });
}
function steel(_ch: number, e: Era) {
  const r = rng(1063), at = rows(); e.areas.push({ p: STEEL, c: mx(CONC, MC.asphalt, .75) }); e.items.push(huoshi(...HQ), ...refits()); for (const [x0, x1] of [[140, 232], [288, 380]]) e.areas.push({ p: rect(x0, -648, x1, -394), c: mx(MC.asphalt, MC.graphite, .4) });
  // 大街、行间街、横街
  e.streets.push(street([[260, -2130], [260, -380]], 24, RoadCls.Art, { h1: 24, ruin: .17 })); for (const x of [-736, -472, -208, 728, 992, 1256]) e.streets.push(street([[x, -2700], [x, -390]], 6)); for (let i = 0; i <= 6; i++) { const z = CROSS(i); if (z > -400 || z < -2690) continue; e.streets.push(street([[-990, z], [i === 1 ? 130 : 1510, z]], 6)); if (i === 1) e.streets.push(street([[390, z], [1510, z]], 6)); }
  for (const w of at) for (const q of w) e.items.push(tower(q.x, q.z, q.a, q.b, q.h, q.seed, q.turn, 0), ...pods(q));
  // 同一行相邻两栋之间的钢桥，高低错开
  for (const row of at) for (let j = 0; j + 1 < row.length; j++) { if (r() < .28) continue; const p = row[j], q = row[j + 1]; for (let k = 0; k < (r() < .3 ? 2 : 1); k++) { const g: Parameters<typeof bridge> = [p.x + (r() - .5) * 20, p.z + p.b * .5, q.x + (r() - .5) * 20, q.z - q.b * .5, 22 + r() * Math.min(p.h, q.h) * .55, 2.2 + r() * 1.6, r() * 1e5]; e.items.push(bridge(...g), ...stalls(...g)); } }
  // 楼脚之间塞满旧楼：到处加盖，留出高楼的位置
  const cols = [[-988, -744], [-728, -480], [-464, -216], [-200, 226], [294, 720], [736, 984], [1000, 1248], [1264, 1508]]; for (const [k, [x0, x1]] of cols.entries()) for (let i = 0; i < 6; i++) { const z0 = CROSS(i) + 8, z1 = Math.min(-392, z0 + 408 - 16); if (z1 - z0 < 60) continue; fill(e, { p: rect(x0, z0, x1, z1), e: [0, 0, 0, 0] }, 'dense', { t: 5200, hw: 2.6, seed: 700 + k * 10 + i, cls: RoadCls.Lane, lit: .8, dens: .8, h: (x, _z, q) => (Math.abs(x - 260) < 95 ? 20 : 9) + q() * q() * (Math.abs(x - 260) < 95 ? 52 : 30), keepOut: (x, z) => Math.hypot(x - HQ[0], z - HQ[1]) < 100 || refitAt(x, z, 14) || at.some(w => w.some(t => Math.abs(t.x - x) < t.a * 1.3 + 15 && Math.abs(t.z - z) < t.b * 1.3 + 13)) }); }
  filthy(e.blds, .42); signage(e, 88, b => Math.abs(b.x - 260) < 62 ? .75 : Math.abs(b.x - 260) < 120 ? .2 : .07); e.items.push(...fronts(e.blds, 260, 95));
  // 管廊沿行间街走，路灯和街边灯箱
  for (const x of [-726, 738, 1266]) e.items.push(...pipeRack(x, -2600, x, -420, 9, x)); lampRow(e.items, [[238, -2120], [238, -390]], 42); lampRow(e.items, [[282, -390], [282, -2120]], 42);
  for (let i = 0; i < 20; i++) { const d = r() < .5 ? -1 : 1, z = -2080 + r() * 1660; e.items.push(sign(260 + d * (27 + r() * 3), z, 2.2 + r() * 1.8, i)); }
}
/** 油烟和酸雨把墙熏黑（推测） */
const filthy = (o: Bld[], k: number) => { for (const b of o) { const q = k * (.7 + .6 * hash3(b.seed, 7, 9)); b.tint = mx(b.tint, GRIME, q); b.rtint = mx(b.rtint, GRIME, q); b.soot = Math.min(1, b.soot + .3); b.wear = Math.min(1, b.wear + .2); } };
/** 街边独立的灯箱柱 */
const sign = (x: number, z: number, w: number, k: number): Neon => ({ glow: [x, 6 + WORDS[(k * 7 + 3) % WORDS.length].length * w * .67, z, WORDS[(k * 7 + 3) % WORDS.length].length * w * w * .42, ...lin3(GLOW[k * 5 % GLOW.length])], x, z, r: 9, min: 1, build(m, y, lod) { m.frame(x, y, z); m.mat('plain', 'rust', mx(MC.graphite, MC.alloy, .3), { wear: .6 }); m.box(0, -.5, 0, .28, 6, .28); blade(m, 0, 6, 0, WORDS[(k * 7 + 3) % WORDS.length], w, GLOW[k * 5 % GLOW.length], .8, k * 13 & 255, lod); } });
/** 给一栋旧楼的某一面挂招牌：伸出来的竖招牌、贴墙的横招牌、店招图标。f 是面的编号，0、2 是长边 */
function hang(b: Bld, f: number, seed: number): Neon {
  const s = f < 2 ? 1 : -1, long = !(f & 1), nx = (long ? -b.uz : b.ux) * s, nz = (long ? b.ux : b.uz) * s, D = long ? b.b : b.a, L = long ? b.a : b.b, r = rng(seed), t = r(), x = b.x + nx * D, z = b.z + nz * D, w = Math.min(2.4, 1 + b.h * .04 + r() * .6), word = pick(r, WORDS), col = pick(r, GLOW), n = word.length, H = n * w * 1.35, Y = 3.6 + r() * Math.max(.5, b.h - H - 5), u = r() - .5, k = t < .5 && b.h > H + 5 ? 0 : t < .78 ? 1 : 2, wr = Math.min(w * .8, L * 1.7 / (n * 1.05)), Yi = Math.min(b.h - 2.5, 5.5 + r() * 6), wi = 2.4 + r() * 2, kind = Math.floor(r() * 3);
  return { glow: [x + nx, k === 0 ? Y + H / 2 : k === 1 ? 4.2 : Yi, z + nz, k === 0 ? n * w * w * .42 : k === 1 ? n * wr * wr * .42 : wi * wi * .9, ...lin3(col)], x, z, r: 8, min: 1, build(m, y, lod) {
    if (k === 0) { m.frame(x, y, z, nx, nz); blade(m, 1.1 + w * .7, Y, u * 1.6 * (L - 1), word, w, col, .75, seed & 255, lod); } else { m.frame(x, y, z, nz, -nx); if (k === 1) row(m, 0, 3.5, .5, word, wr, col, .75, seed & 255, lod); else icon(m, kind, u * L, Yi, .5, wi, col, .8, seed & 255, lod); }
  } };
}
/** 临街的楼挂招牌：near 返回到最近街道的距离，越近挂得越多 */
function signage(e: Era, seed: number, much: (b: Bld) => number) { const r = rng(seed); for (const b of e.blds) if (b.lit > 0) { const t = r(); b.lit = t < .15 ? .03 : b.lit * (.12 + .75 * t * t); } // 每栋楼亮灯的多少差得很远
  for (const b of [...e.blds]) { const k = b.h > 6 && b.lit > 0 && b.keep > .95 ? much(b) : 0; for (let f = 0; f < 4; f++) if (r() < k) e.items.push(hang(b, f, Math.floor(r() * 1e6))); } }

/** 南区。1061 起：楼打穿、烧黑、灯灭；1066 起：清出空地，搭起框架和塔吊（章号按“内战后重建”估的，推测） */
function south(ch: number, e: Era) {
  const r = rng(77); e.areas.push({ p: SOUTH, c: ch >= 1061 ? mx(CONC, MC.soil, .5) : mx(CONC, MC.asphalt, .75) }); /* 贫民区一半的街没人修，路灯是黑的；打仗时全黑 */ const dark = (on: boolean) => ({ ruin: ch >= 1061 && ch < 1066 ? .45 : on ? 0 : .24 }); for (const [i, x] of [120, 760, 1380].entries()) e.streets.push(street([[x, 1960], [x, 3640]], 7, undefined, dark(i !== 1))); for (const [i, z] of [2380, 2800, 3220].entries()) e.streets.push(street([[-550, z], [1950, z]], 7, undefined, dark(i === 0)));
  const xs = [-560, 120, 760, 1380, 1960], zs = [1950, 2380, 2800, 3220, 3650]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const n = e.streets.length; fill(e, { p: rect(xs[i] + 9, zs[j] + 9, xs[i + 1] - 9, zs[j + 1] - 9), e: [0, 0, 0, 0] }, 'dense', { t: 9000, hw: 3, seed: 900 + i * 7 + j, cls: RoadCls.Lane, lit: .14 + .46 * hash3(i, j, 61), dens: .9, h: (_x, _z, q) => 12 + q() * q() * 46 }); /* 巷子的路灯多半坏了 */ for (const s of e.streets.slice(n)) if (hash3(s.seed, i, j) < .7) s.ruin = .24; }
  for (const b of e.blds) b.wear *= .6; filthy(e.blds, .34);
  const T: [number, number, number][] = []; for (let i = 0; i < 9; i++) T.push([-300 + (i % 3) * 860 + r() * 200, 2150 + Math.floor(i / 3) * 520 + r() * 160, 70 + r() * 70]); e.blds = e.blds.filter(b => !T.some(t => Math.abs(b.x - t[0]) < 46 && Math.abs(b.z - t[1]) < 42));
  if (ch < 1061) { signage(e, 89, () => .05); T.forEach((t, i) => e.items.push(tower(t[0], t[1], 26, 24, t[2], 5000 + i))); return; }
  // 炮火从南往北推进，越往南越惨
  const hits = Array.from({ length: 11 }, () => { const v = Math.sqrt(r()); return [mix(-480, 1880, r()), mix(2050, 3600, v), 60 + r() * r() * 170] as const; }), near = (x: number, z: number) => { let m = 0; for (const [a, b, R] of hits) m = Math.max(m, 1 - smooth(.55, 1.35, Math.hypot(x - a, z - b) / R + .3 * wn(x, z, 60, 6))); return m; }; // 炮火落点，周围夷平
  const hurt = (x: number, z: number) => clamp(Math.max(.42 + (z - 2350) / 1400 + .5 * wn(x, z, 320, 4), near(x, z) * 1.6), 0, 1.3), blot = (x: number, z: number, R: number, c: RGB, w = .3) => e.areas.push({ p: Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.2832, q = R * (1 - w + 2 * w * r()); return [clamp(x + Math.cos(a) * q, -556, 1956), clamp(z + Math.sin(a) * q, 1954, 3646)] as P; }), c });
  for (const [x, z, R] of hits) if (ch < 1066) { blot(x, z, R * 1.05, mx(CONC, MC.graphite, .5)); blot(x, z, R * .72, mx(MC.soil, MC.graphite, .55)); blot(x, z, R * .4, mx(MC.graphite, MC.asphalt, .5)); } else { blot(x, z, R * .95, mx(MC.sand, MC.concrete, .5), .08); blot(x, z, R * .45, mx(MC.concrete, MC.ceramic, .35), .05); } T.forEach((t, i) => { if (hurt(t[0], t[1]) < .55) e.items.push(tower(t[0], t[1], 26, 24, t[2], 5000 + i, 1, 0, 0)); else e.blds.push(bx(t[0], t[1], 24, 21, t[2], 'megaB', 'concrete_worn', mx(MC.graphite, MC.concrete, .4), { m: M.Tower, keep: .3 + r() * .4, wear: 1, soot: .9, lit: 0 })); });
  // 瓦砾：大小、朝向都不齐，砖红、混凝土灰和烟熏黑混在一起；烧过的楼墙和屋顶都发黑
  const burnt = (c: RGB, q: number) => mx(c, mx(MC.graphite, MC.soil, .25, .8), q), heap = (b: Bld): Bld => { const a = r() * 6.283, s = .5 + r() * .95, q = r(); return { ...b, x: b.x + (r() - .5) * 9, z: b.z + (r() - .5) * 9, ux: Math.cos(a), uz: Math.sin(a), a: Math.max(3, b.a * s), b: Math.max(2.5, b.b * (.5 + r() * .8)), m: M.Rubble, sty: 'plain', mat: 'rubble', roof: 'rubble', h: 1 + q * q * 7.5, tint: burnt(mx(MC.concrete, pick(r, [MC.rust, MC.soil, MC.concrete, MC.canvas]), .35 * r()), .3 + .45 * r()), lit: 0 }; };
  const hulk = (b: Bld, lo: number, hi: number): Bld => { const q = .3 + .45 * r(); return { ...b, keep: lo + r() * (hi - lo), wear: 1, soot: .6 + r() * .4, tint: burnt(b.tint, q), rtint: burnt(b.rtint, .7), lit: 0 }; };
  const keep: Bld[] = []; for (const b of e.blds) { const k = hurt(b.x, b.z), t = r(); if (t < k * .88) { if (ch >= 1066 && r() < .86) { if (b.a > 7 && r() < .5) keep.push({ ...b, m: M.Frame, sty: 'frame' as StyName, mat: 'concrete' as Layer, h: 3.2 * Math.max(3, Math.round(b.h / 3.2 * (.6 + r() * 1.3))), tint: jit(r, MC.concrete), wear: .15, soot: 0, lit: 0 }); else if (r() < .4) keep.push({ ...b, sty: 'panel' as StyName, mat: 'concrete_panel' as Layer, tint: jit(r, mx(MC.concrete, MC.ceramic, .5)), wear: .1, soot: 0, lit: .8 }); continue; } if (near(b.x, b.z) > .6) { const u = r(); if (u < .24) keep.push(hulk(b, .1, .42)); else if (u < .86) keep.push(heap(b)); } else keep.push(t < k * .3 ? heap(b) : hulk(b, .2, .85)); } else { const w = ch < 1066 ? k * .5 : 0; keep.push({ ...b, tint: burnt(b.tint, w * r()), soot: Math.min(1, b.soot + k * .5), lit: r() < k ? 0 : b.lit }); } } e.blds = keep; signage(e, 90, b => b.sty === 'panel' ? .1 : .03);
  if (ch >= 1066) for (let i = 0; i < 20; i++) { const h = hits[i % hits.length]; e.items.push(crane(clamp(h[0] + (r() - .5) * h[2] * 2.4, -500, 1900), clamp(h[1] + (r() - .5) * h[2] * 2.4, 2000, 3600), 48 + r() * 36, r() * 6.28)); }
}
const crane = (x: number, z: number, h: number, ang: number): Item => ({ x, z, r: 48, min: 0, build(m, y, lod) { m.frame(x, y, z, Math.cos(ang), Math.sin(ang)); m.mat('plain', 'rust', mx(MC.hazard, MC.concrete, .25), { wear: .5 }); if (lod < 1) { m.box(0, 0, 0, .9, h, .9); m.box(14, h, 0, 28, h + 1.4, .7); return; } for (const [a, b] of [[-.9, -.9], [.9, -.9], [.9, .9], [-.9, .9]]) m.bar([a, 0, b], [a, h, b], .2); for (let k = 0, n = Math.round(h / 3); k < n; k++) { const s = k & 1 ? 1 : -1; m.bar([-.9 * s, k * 3, .9], [.9 * s, k * 3 + 3, .9], .12); m.bar([-.9 * s, k * 3, -.9], [.9 * s, k * 3 + 3, -.9], .12); } for (const e of [-.7, .7]) m.bar([-14, h, e], [44, h, e], .22); m.bar([-14, h + 2.4, 0], [40, h + 1.6, 0], .22); for (let k = 0; k < 19; k++) m.bar([-14 + k * 3, h, k & 1 ? .7 : -.7], [-12.5 + k * 3, h + 2.2, 0], .1); m.box(-12, h - 2.4, 0, 2, h, 1); m.box(1.8, h - 2.4, 0, 1, h - .2, 1); m.bar([28, h, 0], [28, h * .4, 0], .06); } });

/** 通用厂区里两百多米的工艺塔是巨楼城市的尺度，这里压到三十米上下，颜色也旧一些（推测） */
const low = (b: Bld) => { if (b.m === M.Chimney) b.h *= .55; else if (b.h > 34) { b.h = 18 + b.h * .1; if (b.m === M.Tower) b.m = M.Box; } b.tint = mx(b.tint, mx(MC.rust, MC.graphite, .5), .12 + .3 * hash3(b.seed, 3, 5)); };
function works(_ch: number, e: Era) {
  const r = rng(31); e.areas.push({ p: WORKS, c: YARD }); for (const z of [-960, -500, -40, 380]) e.streets.push(street([[2730, z], [3970, z]], 7)); for (const x of [2745, 3340, 3955]) e.streets.push(street([[x, -990], [x, 410]], 7));
  // 六块厂区，每块四座装配厂房，其余地方是配套车间、储罐和堆场
  const at: P[] = []; for (const x0 of [2752, 3347]) for (const z0 of [-953, -493, -33]) for (let k = 0; k < 4; k++) at.push([x0 + 150 + (k & 1) * 285, z0 + 105 + (k >> 1) * 205]); at.forEach(([x, z], i) => e.items.push(plant(x, z, 1, 0, 60 + i)));
  for (const [i, x0] of [2752, 3347].entries()) for (const [j, z0] of [-953, -493, -33].entries()) fill(e, { p: rect(x0, z0, x0 + 580, z0 + (j === 2 ? 405 : 446)), e: [0, 0, 0, 0] }, 'ind', { t: 26000, hw: 5, seed: 300 + i * 9 + j, cls: RoadCls.St, lit: .6, keepOut: (x, z) => at.some(q => Math.abs(q[0] - x) < 104 && Math.abs(q[1] - z) < 52) });
  e.blds.forEach(low);
  for (const [x, z] of at) for (let k = 0; k < 9; k++) if (r() < .8) e.blds.push(bx(x - 62 + k * 15.5, z + 42 + r() * 5, 6.1, 2.5, 2.6 * (1 + Math.floor(r() * 3)), 'plain', 'corrugated', jit(r, pick(r, [MC.rust, MC.vaultBlue, MC.olive, MC.alloy, MC.canvas]), .1), { roof: 'corrugated', lit: 0 }));
  for (const z of [-615, -155]) e.items.push(...pipeRack(2760, z, 3940, z, 7, z)); for (let i = 0; i < 4; i++) e.blds.push(bx(3060 + i * 230, -520 + (i & 1) * 460, 3.4, 3.4, 78 + r() * 30, 'plain', 'concrete_worn', MC.concrete, { m: M.Chimney, lit: 0 })); lampRow(e.items, [[2740, -512], [3960, -512]], 48); lampRow(e.items, [[2740, -52], [3960, -52]], 48);
}
function park(ch: number, e: Era) {
  e.areas.push({ p: PARK, c: mx(MC.olive, MC.straw, .25, .9) }, { p: Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2; return [DOME[0] + Math.cos(a) * 196, DOME[1] + Math.sin(a) * 196] as P; }), c: mx(CONC, MC.ceramic, .2) }); e.items.push(egg(...DOME, ch >= 1066 ? 0 : ch >= 1061 ? .42 : 0)); e.streets.push(street([[DOME[0] + 170, DOME[1] - 40], [DOME[0] + 345, DOME[1] - 60]], 6)); for (const [x, z, k] of [[-2958, 2330, 0], [-2344, 2590, 1], [-2800, 2740, 2], [-2490, 2160, 3]]) e.blds.push(bx(x, z, 26, 14, 9 + k * 3, k & 1 ? 'hotel' : 'grid', 'concrete', jit(rng(k + 5), PAL.glass[k]))); const ring: P[] = Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI * 2; return [DOME[0] + Math.cos(a) * (EGG.a + 40), DOME[1] + Math.sin(a) * (EGG.a + 40)] as P; });
  // 园路：环形步道、四条通到街角的斜路；草地踩秃的几块；成丛的树避开路和小楼（布置是推测）
  const r = rng(1063), walk = Array.from({ length: 49 }, (_, i) => { const a = i / 48 * Math.PI * 2, R = 262 + 9 * Math.sin(a * 3 + 1); return [DOME[0] + Math.cos(a) * R, DOME[1] + Math.sin(a) * R] as P; }), paths: P[][] = [ring, walk, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [[DOME[0] + u * 140, DOME[1] + v * 136], [DOME[0] + u * 215 + v * 14, DOME[1] + v * 205], [DOME[0] + u * 341, DOME[1] + v * 312]] as P[])];
  for (const [i, p] of paths.entries()) if (i) e.streets.push(street(p, i > 1 ? 2.6 : 2.1, RoadCls.Lane, { seed: 90 + i }));
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, R = 200 + r() * 190, x = DOME[0] + Math.cos(a) * R, z = DOME[1] + Math.sin(a) * R, q = 6 + r() * 20, blob = Array.from({ length: 14 }, (_, k) => { const b = k / 14 * 6.283, w = q * (.65 + .6 * r()); return [x + Math.cos(b) * w * 1.5, z + Math.sin(b) * w] as P; }); if (blob.every(b => inside(PARK, b[0], b[1]))) e.areas.push({ p: blob, c: r() < .6 ? mx(MC.soil, MC.straw, .45) : mx(MC.olive, MC.graphite, .3) }); }
  const near = (x: number, z: number) => Math.min(...paths.map(p => distLine(p, x, z))), small = [[-2958, 2330], [-2344, 2590], [-2800, 2740], [-2490, 2160]]; for (let i = 0, n = 0; i < 400 && n < 34; i++) { const x = mix(-2985, -2315, r()), z = mix(2145, 2755, r()); if (Math.hypot(x - DOME[0], z - DOME[1]) < 222) continue; const t: [number, number, number][] = []; for (let k = 0, m = 4 + Math.floor(r() * 9); k < m; k++) { const a = r() * 6.283, q = 4 + r() * 24, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (!inside(PARK, X, Z) || near(X, Z) < 5 || small.some(b => Math.abs(b[0] - X) < 34 && Math.abs(b[1] - Z) < 22) || t.some(o => Math.hypot(o[0] - X, o[1] - Z) < 4.5)) continue; t.push([X, Z, 5 + r() * 8]); } if (t.length > 2) { e.items.push(grove(t, 1100 + i)); n++; } }
  for (const p of paths) { const at = e.items.length, L: number[] = [], w = lin3([1, .82, .58]); lampRow(e.items, p, 34); let acc = 17; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; acc < d; acc += 34) L.push(mix(a[0], b[0], acc / d), 7, mix(a[1], b[1], acc / d), 5, w[0], w[1], w[2]); acc -= d; } if (e.items[at]) (e.items[at] as Neon).glow = L; }
}

/** 普通城区的楼：两三块来历不同的体量紧贴着拼成一栋，高低差得很远 */
const LOOKS: [StyName, Layer, RGB[]][] = [['megaB', 'concrete', PAL.dark], ['grid', 'concrete', PAL.off], ['ribbon', 'concrete', PAL.off], ['office', 'concrete_worn', PAL.off], ['curtain', 'concrete', PAL.glass], ['curtainG', 'concrete', PAL.glass], ['shellV', 'concrete', PAL.dark], ['shellH', 'concrete', PAL.dark], ['megaBL', 'concrete', PAL.dark], ['slumflat', 'plaster', PAL.old], ['plant', 'concrete_worn', PAL.dark]];
function patchwork(c: Ctx, top: number) {
  const { r } = c; for (const q of lots(c.bl.lot, 1250 + r() * 2300, 3 + r() * 3, r)) { const f = fit(q, 32, 25, .97); if (!f || f.b < 6) continue; const n = f.a > 13 ? 2 + Math.floor(r() * 2) : 1, h0 = r() < .22 ? top * (.55 + .45 * r()) : top * (.12 + .3 * r()); let s = -f.a; for (let i = 0; i < n; i++) { const w = i === n - 1 ? (f.a - s) / 2 : (f.a - s) / (n - i) * (.55 + r() * .5) / 1, u = s + w, b = f.b * (.68 + r() * .32), H = Math.max(9, h0 * (i ? .35 + r() * .9 : 1)), h = Math.min(w, b) < 15 ? Math.min(H, 60 + Math.min(w, b) * 5.5) : H, [sty, mat, pal] = pick(r, LOOKS); if (w < 3) break; add(c, { x: f.x + f.ux * u, z: f.z + f.uz * u, ux: f.ux, uz: f.uz, a: w - .05, b }, h, h > 70 && Math.min(w, b) > 8 ? M.Tower : M.Box, sty, { mat, tint: jit(r, pick(r, pal), .06), keep: 1, lean: 0, fallen: false, wear: .12 + r() * r() * .5, green: .03, soot: r() * .35, lit: r() < .1 ? .04 : .3 + .5 * r() }); s += w * 2; }
    // 沿街的竖招牌：红蓝两色占多数，商业街上一栋挂两三块
    const ox = f.x - c.bl.c[0], oz = f.z - c.bl.c[1], du = ox * f.ux + oz * f.uz, dv = -ox * f.uz + oz * f.ux; /* 街坊中心指向楼的方向就是朝街的方向 */
    for (let i = 0, n = r() < .85 ? 1 + Math.floor(r() * 2.6) : 0; i < n; i++) { const end = r() < (Math.abs(du) > Math.abs(dv) ? .6 : .3), d = r() < .12 ? (r() < .5 ? 1 : -1) : Math.sign(end ? du : dv) || 1, u = end ? d * (f.a + .5) : f.a * (r() - .5) * 1.7, v = end ? f.b * (r() - .5) * 1.7 : d * (f.b + .5), q = r(), tint = q < .4 ? GLOW[0] : q < .78 ? GLOW[1] : pick(r, GLOW); c.out.push({ ...c.out[c.out.length - 1], x: f.x + f.ux * u - f.uz * v, z: f.z + f.uz * u + f.ux * v, ux: end ? -f.uz : f.ux, uz: end ? f.ux : f.uz, a: .7 + r() * 1.5, b: .22, h: 5 + r() * 15, m: M.Box, sty: 'glow', tag: 'neon', mat: 'concrete', roof: 'concrete', tint, rtint: MC.graphite, keep: 1, green: 0, lit: .16 + r() * .14, seed: Math.floor(r() * 255) }); } }
}

/** 横穿全城的高架快速路，磁悬浮线架在它正上方 */
const SKYWAY = road('skyway', [[-8500, 900], [-4600, 560], [-2000, 150], [300, 60], [1700, 300], [2720, 420], [3980, 420], [5000, 440], [9000, 300]], 15, RoadCls.Exp, { ruin: .05 });
function open(): Site {
  const T = { ruin: .07, through: true }, out = (x: number, z: number) => Math.hypot((x - 250) / 5000, (z - 150) / 4700) + .16 * wn(x, z, 2300, 3) + .05 * wn(x, z, 700, 9), base = (x: number, z: number) => 1204 - x * .0058 - z * .0022, flat = (x: number, z: number) => mix(dem(x, z), base(x, z), .55), where = within([['grid', rect(...SUB)], ['steel', STEEL], ['park', PARK], ['works', WORKS], ['south', SOUTH]]),
    // 城缘：一片片往荒地里伸，有缺口。按楼栋算，不按街块算，所以没有整齐的边
    rag = (x: number, z: number) => out(x, z) + .17 * wn(x, z, 520, 21) + .09 * wn(x, z, 190, 22), thin = (c: Ctx) => { for (let i = c.out.length - 1; i >= 0; i--) { const b = c.out[i]; if (rag(b.x, b.z) + .1 * wn(b.x, b.z, 45, 23) > .98) c.out.splice(i, 1); } };
  const REGION = rect(-8600, -8200, 9100, 8500);
  // 先是贯穿全城的干道，压着手工场地的边走，再是高架环线。城外接口：北 (-300,-8100)、南 (900,8400)、西 (-8500,900)、东 (9000,300)
  const LINES = [road('westRow', [[-1500, -8150], [-1250, -5000], [-1000, -3200], [-1000, -2720], [-1000, -1500], [-1000, -380], [-960, 200], [-700, 1300], [-560, 1950], [-560, 2800], [-560, 3650], [-700, 5200], [-900, 8450]], 11, RoadCls.Art, T), road('eastRow', [[1900, -8150], [1700, -5000], [1520, -3200], [1520, -2720], [1520, -1500], [1520, -380], [1600, 300], [1860, 1350], [1960, 1950], [1960, 2800], [1960, 3650], [2100, 5200], [2400, 8450]], 11, RoadCls.Art, T),
      road('worksRow', [[3000, -8150], [2800, -3000], [2720, -1500], [2720, -1000], [2720, -300], [2720, 420], [2850, 1500], [3100, 4000], [3500, 8450]], 9, RoadCls.Art, T), road('parkRow', [[-2700, -8150], [-2560, -2700], [-2400, 700], [-2300, 1600], [-2300, 2130], [-2300, 2770], [-2320, 3500], [-2600, 8450]], 9, RoadCls.Art, T),
      road('steelN', [[-8550, -3500], [-3000, -2900], [-1600, -2720], [-1000, -2720], [260, -2720], [1520, -2720], [2100, -2740], [4600, -3000], [9050, -3700]], 10, RoadCls.Art, T), road('steelS', [[-8550, -1100], [-3000, -520], [-1600, -380], [-1000, -380], [260, -380], [1520, -380], [2100, -640], [2720, -1000], [3300, -1000], [3980, -1000], [5000, -1100], [9050, -1800]], 10, RoadCls.Art, T),
      SKYWAY, road('mid', [[-8550, 2000], [-4600, 2130], [-3000, 2130], [-2300, 2130], [-1400, 2020], [-560, 1950], [700, 1950], [1960, 1950], [3000, 2060], [9050, 2700]], 10, RoadCls.Art, { ...T, end: [6163, 2395] }), road('low', [[-8550, 3000], [-4600, 2800], [-3000, 2770], [-2300, 2770], [-1400, 3250], [-560, 3650], [700, 3650], [1960, 3650], [3000, 3760], [9050, 4300]], 10, RoadCls.Art, T),
      road('parkW', [[-3000, 2130], [-3000, 2770]], 7, RoadCls.St, T), road('worksE', [[3980, -1000], [3980, 420]], 7, RoadCls.St, T), road('ringA', [[260, -3560], [2300, -3350], [4350, -1700], [4500, 900], [3500, 3600], [900, 4450], [-1700, 4200], [-3800, 3100], [-3950, 400], [-3350, -1900], [-1500, -3400]], 17, RoadCls.Exp, { closed: true, ruin: .04 }),
      road('north', [[260, -2720], [230, -4200], [-150, -6200], [-300, -8100]], 14, RoadCls.Art, { ruin: .1 }), road('south', [[260, -380], [280, 300], [420, 1150], [700, 1950]], 13, RoadCls.Art, { ruin: .05 }), road('southOut', [[700, 3650], [760, 5200], [900, 8400]], 12, RoadCls.Art, { ruin: .12, end: [768, 5393] })];
  /** 干道出了城就没人修：在城缘断成两截，外面那截路面破损、没有灯。切地块仍按整条路切 */
  const fray = (l: Line): Line[] => { if (l.closed) return [l]; const p = l.pts, far = (i: number) => out(...p[i]) + .06 * wn(p[i][0], p[i][1], 900, 27) > .98; let a = 0, b = p.length - 1; while (a < b && far(a)) a++; while (b > a && far(b)) b--; const o: Line[] = []; if (a > 0) o.push({ ...l, id: l.id + 'A', pts: p.slice(0, a + 1), ruin: .34 }); if (b > a) o.push({ ...l, pts: p.slice(a, b + 1) }); if (b < p.length - 1) o.push({ ...l, id: l.id + 'B', pts: p.slice(b), ruin: .34 }); return o; };
  const pts = (id: string) => LINES.find(l => l.id === id)!.pts, out3 = exits({ E: pts('skyway'), W: [...pts('skyway')].reverse(), N: pts('north') }), town = (x: number, z: number) => 1 - smooth(1.18, 1.62, out(x, z));
  return {
    wired: true, center: CENTER, weight: (x, z) => { const w = town(x, z); if (w >= 1) return 1; const q = out3.bed(x, z); return q ? 1 - (1 - w) * (1 - q.w) : w; }, core: town, deck: out3.deck, plain: flat,
    ground(x, z, g) { const e = out(x, z); g.h = flat(x, z) + wn(x, z, 210, 8) * .8 * smooth(.8, 1.1, e); g.water = -Infinity; g.veg = clamp((e - .85) * 1.6) * .45; const q = e > .95 ? out3.bed(x, z) : undefined; if (q) { const a = town(x, z) * (1 - q.w); g.h = (g.h * a + q.y * q.w) / (a + q.w); if (q.w > .999) g.veg *= .3; } g.surf = e > 1.02 ? Surf.Auto : Surf.Dirt; g.surfW = e > 1.02 ? .5 : .85; },
    region: REGION, split: () => LINES.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), lines: LINES.flatMap(fray),
    zone(x, z) { if (where(x, z)) return Z.Place; const e = out(x, z), j = wn(x, z, 1100, 31), k = wn(x, z, 420, 32); return e > 1.24 || rag(x, z) > 1.2 ? Z.Wild : x > 2500 + 620 * j + 260 * k && z < 1900 + 700 * k && z > -2400 + 700 * j && e > .42 && e < .9 + .1 * k ? Z.Industry : e + .17 * j + .13 * k < .56 ? Z.Urban : Z.OldRes; },
    keepOut: (x, z) => rag(x, z) + .05 * wn(x, z, 90, 25) > 1.02, dense: (x, z) => 1 - smooth(.84, 1.03, rag(x, z)), wild: (x, z) => clamp(.04 + (out(x, z) - .8) * .5), ruin: () => 0, /* 大多数街有路灯；老居民区有些街段断了电没人修，越靠城缘越多 */ worn: (x, z) => .5 * wn(x, z, 330, 41) + .4 * wn(x, z, 110, 42) > .42 - .5 * smooth(.45, .95, out(x, z)) ? .3 : .06, sizes: { [Z.Urban]: [90000, 15000], [Z.OldRes]: [70000, 9500] },
    build(c) {
      const [x, z] = c.bl.c, e = out(x, z), r = c.r; if (areaOf(c.bl.lot) < 90) return false; // 高楼和老居民区按小街坊犬牙交错，不沿大街区的直边分
      const old = c.bl.z === Z.OldRes, core = e + .12 * wn(x, z, 560, 34) + .1 * wn(x, z, 210, 35); if ((old || c.bl.z === Z.Urban) && core < (old ? .52 : .6)) { patchwork(c, 58 + 130 * (1 - smooth(.18, .56, e)) + r() * 30); filthy(c.out.filter(b => b.sty !== 'glow'), .44); return true; }
      if (old || c.bl.z === Z.Urban) { const edge = smooth(.84, .98, e + .08 * wn(x, z, 600, 24)); if (r() < .16 * (1 - edge)) { patchwork(c, 62); filthy(c.out.filter(b => b.sty !== 'glow'), .4); thin(c); return true; }
        if (r() < edge) stuff(Object.assign(c, { kept: true, lit: .1 + .35 * r() }), r() < .7 ? 'shack' : 'dense', { t: 0, hw: 2, seed: 1, dens: .85 - .45 * smooth(.98, 1.14, e), h: () => 5.4 }); else stuff(Object.assign(c, { kept: true, lit: .15 + .4 * r() }), 'dense', { t: 0, hw: 2, seed: 1, dens: .95, h: (_x, _z, q) => 8 + q() * q() * 26 * Math.max(.25, 1.35 - e) }); for (const b of c.out) b.wear *= .55; /* 有人住，碎窗不多 */ filthy(c.out, .32); thin(c); return true; }
      // 小工厂和仓库
      if (c.bl.z === Z.Industry) { stuff(Object.assign(c, { kept: true, lit: .3 }), 'ind', { t: 0, hw: 2, seed: 1 }); c.out.forEach(low); thin(c); return true; } return false;
    },
    places: [place('steel', STEEL, [], steel), place('park', PARK, [1061, 1066], park), place('works', WORKS, [], works), place('south', SOUTH, [1061, 1066], south),
      // 变电站和从大裂谷来的高压线
      place('grid', rect(...SUB), [], (_ch, e) => { e.areas.push({ p: rect(...SUB), c: mx(YARD, MC.graphite, .3) }); }), place('power', rect(-700, -8500, 700, -4700), [], (_ch, e) => { e.items.push(...grid()); }),
      // 半空的线：缆车和货运索道，不占地
      place('lines', rect(-1700, -9000, 2700, 200), [1061, 1066], (_ch, e) => { e.items.push(...cableCars(rows()), ...cargoRope(REFIT)); }),
      place('maglev', rect(-4700, -2200, 5100, 700), [], (_ch, e) => { e.items.push(...maglev(SKYWAY.pts)); }),
      // 街面陈设：不占地，只登记构件。南区打仗和重建期间没有摊子
      place('street', rect(-3600, -4300, 4100, 4300), [1061, 1066], (ch, e) => streetLife(e, [-3600, -4300, 4100, 4300], (x, z) => ch >= 1061 && inside(SOUTH, x, z) ? 0 : 1 - smooth(.42, .8, out(x, z))))], place: where,
  };
}
export const bugela: SiteDef = { id: 'bugela', siteKey: 'bugela:', bounds: [-9900, -9700, 9900, 9700], top: 230, changesAt: [1061, 1066], ownLights: true, smoke, tickers, open }; void inside;
