// 手工场地：巨石城、曙光城、菱湖公园与前哨基地、轮胎厂、贝特街、砖厂、布朗农庄、机场、远溪镇、公路镇。
// 每个场地输出和通用城区相同的数据：建筑记录、道路、地面色块，外加专门的构件（巨壁、城门、城堡、高炉）。注释里的数字是章号；没有章号的布置是推测。
import { LOOK, SIGNAL } from '../../shared/style.ts';
import { beite } from './home/beite.ts';
import { dawn } from './home/dawn.ts';
import { gonglu } from './home/gonglu.ts';
import { carve, jushiNear, marketAt, plazaAt, siteAt } from './home/jushi.ts';
import { industry } from './home/jushi_ind.ts';
import { FSTACKS, LINKS, inInd, linkAt, lotsAt } from './home/jushi_plan.ts';
import { town } from './home/jushi_town.ts';
import { RIM, baoxin } from './home/baoxin.ts';
import { LINGHU, linghu } from './home/linghu.ts';
import { outpost } from './home/outpost.ts';
import { steel } from './home/steel.ts';
import { yuanxi } from './home/yuanxi.ts';
import { C as MC, hexRGB, mx as blend } from './pal.ts';
import { clamp, mix, noise2, rng, smooth } from '../../shared/noise.ts';
import { M, PAL, clip, jit, pick, type RGB } from './city.ts';
import { farm } from './farm.ts';
import { bunker, bx, ell, fill, lampRow, place, street, wallLine, CONC, DIRT, GRASS, PAINT, PLOT, TILE, TIN, YARD, type Item, type Kind, type Opt, type Place } from './kit.ts';
import type { Mesh } from './mesh.ts';
import { HIVE } from './hive.ts';
import { north } from './north/index.ts';
import { AIRPORT, BEITE, BROWN, FACTORY, GONGLU, JUSHI_AREA, JUSHI_WALL, NIUMA, PARK, RoadCls, SHUGUANG, YUANXI } from './plan.ts';
import { areaOf, centroid, curve, distLine, inset, inside, offsetLine, sdPoly, split, splitLoop, type P, type Poly } from './poly.ts';
import type { Layer, StyName } from './styles.ts';
import { creekD } from './terrain.ts';

export { lamp, type Area, type Built, type Item, type Place } from './kit.ts';

// ───────── 巨石城（清泉市三环西北边缘）─────────
const ZONE: P[] = [inInd(-268, 8), inInd(396, 8), inInd(396, 306), inInd(293, 306), inInd(293, 545), inInd(-268, 545)];
const WALL_T: RGB = blend(blend(MC.concrete, MC.graphite, .12), hexRGB(LOOK.jushi.main), .14), WALL_H = 60, INNER: P[] = curve([[-8745, 9640], [-8690, 9980], [-8800, 10290], [-9090, 10420], [-9420, 10330], [-9560, 10040], [-9520, 9700], [-9280, 9470], [-8970, 9450]], 30, true), TOWER: P = [-9120, 9920];
const gates: { p: P; n: P; w: number }[] = [{ p: [-7965, 9088], n: [1, 0], w: 9 }, { p: [-9058, 8488], n: [.115, -.993], w: 7 }, { p: [-10700, 9670], n: [-.985, .174], w: 8 }, { p: [-8940, 11461], n: [.06, .998], w: 7 }];
const jushiRoads: { p: P[]; hw: number }[] = [
  { hw: 10, p: curve([[-7940, 9088], [-8200, 9110], [-8480, 9260], [-8700, 9560], [-8760, 9700]], 25) }, { hw: 7, p: curve([[-9058, 8470], [-9040, 8800], [-9090, 9140], [-9130, 9480]], 25) },
  { hw: 8, p: curve([[-9540, 9880], [-9850, 9800], [-10200, 9640], [-10480, 9640], [-10720, 9668]], 25) }, { hw: 7, p: curve([[-9110, 10400], [-9060, 10760], [-8990, 11150], [-8938, 11480]], 25) }, { hw: 6, p: curve([[-8700, 10060], [-8380, 10160], [-7890, 10240]], 25) }, { hw: 6, p: curve([[-9480, 10260], [-9800, 10620], [-10260, 11080]], 25) }, { hw: 6, p: curve([[-9480, 9560], [-9760, 9160], [-10060, 8640]], 25) } ];
const INDUS: P[] = [[-9880, 8600], [-10700, 9100], [-10900, 9640], [-10180, 9620], [-9760, 9460], [-9740, 9040]];
function jushiHeight(x: number, z: number, r: () => number) { const d = Math.max(0, sdPoly(INNER, x, z)), w = -sdPoly(JUSHI_WALL, x, z); const k = d / (d + w); return clamp((k < .34 ? mix(40, 27, k / .34) : k < .69 ? mix(21, 15, (k - .34) / .35) : mix(12, 8, (k - .69) / .31)) * (.66 + r() * .64), 5.5, 50); }
/** 从内城中心按方位角在内墙和外墙之间取点：k = 0 贴内墙，1 贴外墙 */
const between = (k: number, n = 44): P[] => { const c = centroid(INNER), hit = (p: P[], a: number) => { let lo = 0, hi = 3000; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; inside(p, c[0] + Math.cos(a) * m, c[1] + Math.sin(a) * m) ? lo = m : hi = m; } return lo; }; return curve(Array.from({ length: n }, (_, i) => { const a = i / n * 6.28318, d = mix(hit(INNER, a), hit(JUSHI_WALL, a), k + .035 * noise2(Math.cos(a) * 2, Math.sin(a) * 2, 53)); return [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d] as P; }), 32, true); };
/** 外城的两道环街；里面那道沿着一圈旧墙走（推测：原文只写了内墙和巨壁，环街和旧墙按“一层层往外扩建”补） */
const RINGS2 = [between(.34), between(.69)];
/** 烟囱：工业区一片，外城零散（535：几乎和巨壁一样高）。x, z, 高, 是否冒烟 */
export const STACKS: [number, number, number, boolean][] = [[-8420, 10620, 51, true], [-8620, 9080, 49, false], [-9840, 10780, 54, true], [-8260, 9560, 47, true], [-9300, 11060, 52, false], [-10010, 10240, 50, true], [-9280, 8860, 46, true], ...FSTACKS.map(q => [q.x, q.z, q.h, q.smoke] as [number, number, number, boolean])];
const jushi = place('jushi', JUSHI_AREA, [253, 353, 360, 401, 526, 544, 546, 547, 550, 556, 558, 1010], (ch, e) => {
  const { items, blds, areas, streets } = e, ring = inset({ p: JUSHI_WALL, e: JUSHI_WALL.map(() => 0) }, 34)!; areas.push({ p: JUSHI_AREA, c: blend(MC.asphalt, MC.sand, .25, 1.01) }, { p: JUSHI_WALL, c: blend(MC.asphalt, MC.concrete, .35, .97) }, { p: INNER, c: ch >= 544 ? blend(MC.concrete, MC.asphalt, .42) : blend(MC.concrete, MC.asphalt, .2) });
  let ps: Poly[] = splitLoop(ring, INNER, 11).filter(q => !inside(INNER, ...centroid(q.p))); if (ps.length > 1) ps = ps.sort((a, b) => areaOf(b.p) - areaOf(a.p));
  const outer: Poly = { p: ring.p, e: ring.p.map(() => 0) }; let parts: Poly[] = [outer]; for (const l of jushiRoads) { const a = l.p[0], b = l.p[1], y = l.p[l.p.length - 1], x = l.p[l.p.length - 2], k = 90, u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(y[0] - x[0], y[1] - x[1]), L: P[] = [[a[0] + (a[0] - b[0]) / u * k, a[1] + (a[1] - b[1]) / u * k], ...l.p, [y[0] + (y[0] - x[0]) / v * k, y[1] + (y[1] - x[1]) / v * k]]; parts = parts.flatMap(q => split(q, L, l.hw)); streets.push(street(l.p, l.hw, RoadCls.New, { lamps: true })); }
  for (const [i, q] of RINGS2.entries()) { parts = parts.flatMap(u => splitLoop(u, q, i ? 6 : 10)); streets.push(street([...q, q[0]], i ? 6 : 7, RoadCls.New, { lamps: true })); }
  void ps; streets.push(street([...ring.p, ring.p[0]], 6, RoadCls.New), street([...INNER, INNER[0]], 9, RoadCls.New, { lamps: true }));
  const off = (x: number, z: number) => marketAt(x, z, 7) || lotsAt(ch, x, z, 9) || linkAt(ch, x, z, 8) || sdPoly(INNER, x, z) < 30 || RINGS2.some(q => distLine(q, x, z) < 27) || jushiRoads.some(l => { for (let i = 0; i < l.p.length - 1; i++) { const a = l.p[i], b = l.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < l.hw + 5) return true; } return false; });
  parts.forEach((q, i) => { const s0 = e.streets.length; fill(e, q, 'dense', { t: 8200, hw: 3.6, seed: 4100 + i, cls: RoadCls.Lane, h: jushiHeight, keepOut: (x, z) => off(x, z) || inside(ZONE, x, z) || STACKS.some(s => Math.hypot(x - s[0], z - s[1]) < 13), walk: .8, lit: .3 }); carve(e, s0, (x, z) => marketAt(x, z, -1) || lotsAt(ch, x, z, 1) || linkAt(ch, x, z, 1) || inside(ZONE, x, z) || sdPoly(INNER, x, z) < 9); e.pack(); });
  for (const [i, R] of RINGS2.entries()) for (const q of clip([...R, R[0]], (x, z) => jushiRoads.some(l => distLine(l.p, x, z) < l.hw + 9) || inside(INDUS, x, z))) castWall(items, q.filter((_, k) => k % 2 === 0 || k === q.length - 1), i ? 30 : 43, i ? 7 : 9);
  // 工业区与钢铁厂：烟囱几乎和巨壁一样高（535）
  for (const l of LINKS) if (ch >= (l.from ?? 0)) streets.push(street(l.p, l.hw, RoadCls.New, { lamps: true })); industry(ch, e); town(ch, e);
  for (const [x, z, h, on] of STACKS.slice(0, -FSTACKS.length)) blds.push(bx(x, z, 3.4 + h % 3 * .4, 3.4 + h % 3 * .4, h, 'plain', h % 2 ? 'brick' : 'concrete_worn', h % 2 ? blend(MC.rust, MC.concrete, .3) : WALL_T, { m: M.Chimney, tag: on ? 'smoke' : undefined, soot: .5 }), bx(x + 9, z + 5, 7, 5, 9, 'plant', 'concrete_worn', WALL_T, { soot: .5, wear: .7, lit: .8 }));
  // 内城：巨石大厦和十余座翻新的战前大楼；第 544 章大厦被炸塌，第 545 章起内城消失；第 550 章起盖预制板公寓楼
  const r = rng(9120), ringT: P[] = ell(TOWER[0], TOWER[1], 255, 290, 13, .2, 3);
  if (ch < 544) {
    blds.push({ ...bx(TOWER[0], TOWER[1], 34, 30, 420, 'curtain', 'concrete_panel', blend(MC.asphalt, MC.alloy, 0, .57), { m: M.Mega, lit: .9, tag: 'tower' }), seed: 6 }); ringT.forEach(([x, z], i) => blds.push(bx(x, z, 17 + r() * 7, 14 + r() * 5, 110 + r() * 170, i % 3 ? 'hotel' : 'curtain', 'concrete', jit(r, pick(r, i % 3 ? PAL.off : PAL.glass)), { m: M.Tower, lit: .9 }, r() * 1.6)));
    wallLine(items, [...INNER, INNER[0]].filter((_, i) => i % 3 === 0 || i === INNER.length), 14, 2.4, { min: 1, tint: blend(MC.concrete, MC.graphite, .2, 1.06) });
  } else {
    const T = { m: M.Rubble, roof: 'rubble' as Layer, green: .02 }, late = ch >= 550; blds.push(bx(TOWER[0], TOWER[1], 62, 54, late ? 15 : 27, 'plain', 'rubble', blend(MC.asphalt, MC.sand, .35, .98), T, .3), bx(TOWER[0] + 74, TOWER[1] + 36, 46, 24, late ? 7 : 14, 'plain', 'rubble', blend(MC.asphalt, MC.sand, .4, 1.02), T, .5), bx(TOWER[0] - 62, TOWER[1] - 56, 42, 27, late ? 7 : 12, 'plain', 'rubble', blend(MC.concrete, MC.soil, .4, .89), T, 1.1), { ...bx(TOWER[0] - 8, TOWER[1] + 6, 34, 30, 420, 'curtain', 'concrete_panel', blend(MC.asphalt, MC.alloy, .25, .95), { m: M.Mega, keep: late ? .075 : .13, dir: 2.1, soot: .35, wear: 1, lit: 0 }), seed: 6 });
    // 内墙没有推倒，炸开了几道口子
    for (const [k, q] of clip([...INNER, INNER[0]], (x, z) => noise2(x / 90, z / 90, 544) > .22 || jushiRoads.some(l => distLine(l.p, x, z) < l.hw + 6)).entries()) wallLine(items, q.filter((_, i) => i % 2 === 0 || i === q.length - 1), 26 + k % 3 * 3, 7, { min: 0, sty: 'bigwall', tint: WALL_T });
    ringT.forEach(([x, z], i) => { const h = 110 + r() * 170, a = 17 + r() * 7, b = 14 + r() * 5, k = r(); if (ch >= 550 && k < .55) return; blds.push(bx(x, z, a, b, h, i % 3 ? 'office' : 'curtain', 'concrete', jit(r, pick(r, PAL.off)), { m: M.Tower, keep: k < .3 ? .25 + k : .62 + k * .35, dir: Math.atan2(TOWER[1] - z, TOWER[0] - x), wear: .9, soot: .55, lit: .15 }, r() * 1.6)); });
    const s0 = streets.length; if (ch >= 550) fill(e, { p: INNER, e: INNER.map(() => 14) }, 'panel', { t: 9000, hw: 5, seed: 550, lit: .42, cls: RoadCls.St, keepOut: (x, z) => siteAt(x, z, 24) || ringT.some(q => Math.hypot(x - q[0], z - q[1]) < 48) }); carve(e, s0, (x, z) => siteAt(x, z, 4));
  }
  // 墙外：门前广场、旅馆街、货栈、窝棚区（247、248、382）；墙两侧各一栋插进云里的战前大楼，巨壁嵌在它们中间
  const slum = split({ p: JUSHI_AREA, e: JUSHI_AREA.map(() => 5) }, [[-7500, 9088], [-7700, 9088], [-7960, 9088]], 26), S = clipOut(JUSHI_AREA, JUSHI_WALL); void slum;
  for (let i = 0; i < S.length; i++) { const s0 = streets.length; fill(e, { p: S[i], e: S[i].map(() => 0) }, 'shack', { t: 2600, hw: 1.7, seed: 8800 + i, cls: RoadCls.Dirt, walk: .5, keepOut: (x, z) => sdPoly(JUSHI_WALL, x, z) < 42 || gates.some(g => { const dx = x - g.p[0], dz = z - g.p[1], u = dx * g.n[0] + dz * g.n[1], v = Math.abs(-dx * g.n[1] + dz * g.n[0]); return u > -20 && v < 24 + u * .08; }) || plazaAt(x, z, 8) || towers.some(t => Math.hypot(x - t[0], z - t[1]) < 78), dens: .95 }); carve(e, s0, (x, z) => plazaAt(x, z, 2) || sdPoly(JUSHI_WALL, x, z) < 36 || gates.some(g => { const dx = x - g.p[0], dz = z - g.p[1], u = dx * g.n[0] + dz * g.n[1]; return u > -20 && u < 160 && Math.abs(-dx * g.n[1] + dz * g.n[0]) < 22; })); e.pack(); }
  for (const [i, t] of towers.entries()) blds.push({ ...bx(t[0], t[1], t[2], t[3], t[4], i ? 'mega' : 'megaB', 'concrete_worn', PAL.off[i], { m: M.Mega, wear: .8, green: .15, lit: .06, keep: i ? .9 : .94, dir: 1 }, t[5]), seed: i ? 17 : 40 });
  for (const g of gates) streets.push(street([[g.p[0] - g.n[0] * 30, g.p[1] - g.n[1] * 30], [g.p[0] + g.n[0] * 90, g.p[1] + g.n[1] * 90]], g.w, RoadCls.St)); greatWall(items);
  jushiNear(ch, e, { wall: JUSHI_WALL, inner: INNER, avenues: jushiRoads, rings: RINGS2 });
});
/** 外城环墙：分块浇筑的墙体、出挑的压顶、约 130 米一座棱堡（推测：原文只写了巨壁和内墙） */
function castWall(items: Item[], p: P[], h: number, w: number) {
  wallLine(items, p, h, w, { min: 0, sty: 'bigwall', tint: WALL_T }); let acc = 60; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, n = i;
    items.push({ x, z, r: L / 2 + 6, min: 1, build(m, y) { m.frame(x, y, z, ux, uz); m.mat('bigwall', 'concrete_worn', blend(WALL_T, MC.graphite, .16), { seed: n, wear: .7, soot: .15 }); m.box(0, h - 2.4, 0, L / 2 + w / 2, h + .2, w / 2 + 1.5, { bottom: true }); m.box(0, -1, 0, L / 2 + w / 2, h * .2, w / 2 + 1.7); } });
    acc += L; if (acc < 130) continue; acc = 0; const s = w * 1.35, H = h + 11; items.push({ x, z, r: s * 1.8, min: 0, build(m, y, lod) { m.frame(x, y, z, ux, uz); m.mat('bigwall', 'concrete_worn', blend(WALL_T, MC.graphite, .08), { seed: n * 3, wear: .75, soot: .2 }); m.tube(0, -1, 0, s * 1.5, H - 6, s * 1.08, 8, false); m.tube(0, H - 6, 0, s * 1.08, H - 4, s * 1.28, 8, false); m.tube(0, H - 4, 0, s * 1.28, H, s * 1.28, 8); if (!lod) return; m.mat('plain', 'concrete', blend(MC.graphite, MC.asphalt, .5)); for (const e of [1, -1]) { m.box(0, H - 2.6, e * s * 1.18, s * .4, H - 1.5, .14); m.box(e * s * 1.18, H - 2.6, 0, .14, H - 1.5, s * .4); } m.mat('plain', 'rust', blend(MC.rust, MC.graphite, .4), { wear: 1 }); m.bar([s * .5, H, 0], [s * .5, H + 9, 0], .3); } }); }
}
/** 门洞两侧的战前大楼：x, z, 半长, 半宽, 高, 朝向 */
const towers: [number, number, number, number, number, number][] = [[-7968, 8806, 46, 38, 690, .06], [-7936, 9428, 40, 44, 640, -.03]];
function clipTo(p: P[], q: P[]): P[] { return p.map(v => { if (inside(q, v[0], v[1])) return v; const c = centroid(p); let t = 0; for (let k = 0; k < 40 && !inside(q, mix(v[0], c[0], t), mix(v[1], c[1], t)); k++) t += .025; return [mix(v[0], c[0], t), mix(v[1], c[1], t)] as P; }); }
/** 环形区域（外框减内框）切成四边形段 */
function clipOut(o: P[], q: P[]): P[][] { const out: P[][] = [], c = centroid(q), n = 22, at = (p: P[], a: number): P => { let lo = 0, hi = 4000; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; inside(p, c[0] + Math.cos(a) * m, c[1] + Math.sin(a) * m) ? lo = m : hi = m; } return [c[0] + Math.cos(a) * lo, c[1] + Math.sin(a) * lo]; }; for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, m = (a + b) / 2; out.push([at(o, a), at(o, m), at(o, b), at(q, b), at(q, m), at(q, a)]); } return out; }

/** 巨壁：约二十层楼高（247），外侧有扶壁，顶上有炮位、导弹架、雷达和升降机（247、345） */
function greatWall(items: Item[]) {
  const pts: P[] = []; const W = JUSHI_WALL; for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), gs = gates.map(g => ((g.p[0] - a[0]) * (b[0] - a[0]) + (g.p[1] - a[1]) * (b[1] - a[1])) / L).filter((t, k) => t > 24 && t < L - 24 && Math.hypot(mix(a[0], b[0], t / L) - gates[k].p[0], mix(a[1], b[1], t / L) - gates[k].p[1]) < 30).sort((p, q) => p - q), cut = [0, ...gs.flatMap(t => [t - 23, t + 23]), L]; // 城门占的那一段单独切出来，门洞正好在登记的位置，对着大路
    for (let c = 0; c < cut.length - 1; c++) { const l = cut[c + 1] - cut[c], n = c % 2 ? 1 : Math.max(1, Math.round(l / 46)); for (let k = 0; k < n; k++) { const t = (cut[c] + l * k / n) / L; pts.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } } }
  const n = pts.length, sgn = 1, nor = pts.map((_, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [z / l * sgn, -x / l * sgn] as P; }); const c = centroid(W), flip = (pts[0][0] - c[0]) * nor[0][0] + (pts[0][1] - c[1]) * nor[0][1] < 0 ? -1 : 1; for (const v of nor) { v[0] *= flip; v[1] *= flip; }
  const T = WALL_T;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = pts[i], b = pts[j], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = gates.find(q => Math.hypot(q.p[0] - x, q.p[1] - z) < L / 2 + 1);
    items.push({ x, z, r: L / 2 + 20, min: 0, build(m, y0, lod, gy) {
      const y = gy(x, z), H = WALL_H, rel = (p: P, d: number): P => [p[0] + d * nor[p === a ? i : j][0] - x, p[1] + d * nor[p === a ? i : j][1] - z]; void y0; m.frame(x, y, z); m.aoLo = .62; const mat = (k = 1, s: StyName = 'bigwall') => m.mat(s, 'concrete_worn', [T[0] * k, T[1] * k, T[2] * k], { seed: i * 5, wear: .8, green: .04, soot: .1 }), face = (d0: number, d1: number, y1: number, y2: number, out: boolean) => { const p = out ? [rel(a, d0), rel(b, d0), rel(b, d1), rel(a, d1)] : [rel(b, d0), rel(a, d0), rel(a, d1), rel(b, d1)], q = p.map((v, k) => [v[0], k < 2 ? y1 : y2, v[1]]), e1 = [q[1][0] - q[0][0], 0, q[1][2] - q[0][2]], e2 = [q[3][0] - q[0][0], y2 - y1, q[3][2] - q[0][2]], N = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]], l = Math.hypot(N[0], N[1], N[2]) || 1, s = N[0] * nor[i][0] + N[2] * nor[i][1], w = Math.sign(s || 1) * (out ? 1 : -1) / l, NN = N.map(v => v * w), hgt = Math.hypot(y2 - y1, d1 - d0); const U = Math.max(1, Math.round(L / 6)) * 6, ord = flip > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2], uv = [[0, y1], [U, y1], [U, y1 + hgt], [0, y1 + hgt]]; wind(m, ord.map(k => q[k]), NN, ord.map(k => uv[k]), [.6, .6, 1, 1]); };
      const top = (d0: number, d1: number, yy: number, ao = .9) => { const p = [rel(a, d0), rel(b, d0), rel(b, d1), rel(a, d1)].map(v => [v[0], yy, v[1]]); wind(m, p, [0, 1, 0], [[0, d0], [L, d0], [L, d1], [0, d1]], [ao, ao, ao, ao]); };
      const ob = 13, ot = 9, ib = -10, it = -8, hi = H - 7; mat(); face(ob, ot, g ? 17 : -3, hi, true); face(ib, it, g ? 17 : -3, hi, false); mat(.93); face(ot + 2, ot + 2, hi - 1.5, H, true); face(it - 1.5, it - 1.5, hi - 1.5, H, false); mat(.8, 'plain'); top(it - 1.5, ot + 2, H - 1.6); wind(m, [rel(a, ot), rel(b, ot), rel(b, ot + 2), rel(a, ot + 2)].map(v => [v[0], hi - 1.5, v[1]]), [0, -1, 0], [[0, 0], [L, 0], [L, 2], [0, 2]], [.4, .4, .4, .4]);
      if (lod >= 1) { mat(1, 'plain'); top(ot + 1, ot + 2, H); face(ot + 1, ot + 1, H - 1.6, H, false); }
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), out = flip; m.frame(x, y, z, Math.cos(ang), Math.sin(ang)); const o = -out; // t 轴正向为 (-uz, ux)
      const side = (nor[i][0] * -Math.sin(ang) + nor[i][1] * Math.cos(ang)) > 0 ? 1 : -1; void o;
      if (!g) { mat(.95); m.box(0, -3, side * 12.4, 2.6, H - 13, 3.4); if (lod > 0) { mat(.9); m.box(0, H - 13, side * 11.6, 2.6, H - 8, 2.4); } }
      else { mat(.9); for (const s of [1, -1]) { m.box(s * (g.w + (L / 2 - g.w) / 2 + 1), -3, side * 1.4, (L / 2 - g.w) / 2 + 1, 17.2, 12.6); m.box(s * (g.w + 4), -3, side * 15, 3.6, 26, 4.4); } m.box(0, 17, side * 14.2, g.w + 8, 22, 3.2, { bottom: true }); m.flat(-g.w, -11, g.w, 13, 17, .35, true); m.mat('plain', 'rust', blend(MC.asphalt, MC.soil, .4, 1.17), { wear: 1 }); for (const s of [1, -1]) m.box(s * (g.w - 1.2), 0, side * 8, g.w * .22, 15, .5); }
      if (!g && i % 4 === 0) { const B = hexRGB(LOOK.jushi.main), Y1 = hexRGB(LOOK.jushi.trim), d = side * 11.35; m.mat('plain', 'plaster', blend(B, MC.graphite, .25), { seed: i, wear: .7, soot: .2 }); m.frameBox(0, H - 40, d, 1, 0, 5, 38, .25); m.mat('plain', 'plaster', Y1, { seed: i, wear: .7 }); m.frameBox(0, H - 40, d + side * .2, 1, 0, 5, 3, .2); m.frameBox(0, H - 13, d + side * .2, 1, 0, 1.6, 9, .2); m.frameBox(0, H - 9.6, d + side * .2, 1, 0, 3.6, 2.2, .2); } // 垂到墙腰的旗：主色底、辅色边（LOOK.jushi）
      if (!g && i % 6 === 3) { const d = side * 8, hh = H + 17; mat(.93); m.tube(0, -3, d, 26, H - 6, 19, 8, false); mat(.86); m.tube(0, H - 6, d, 19, H - 3, 22, 8, false); m.tube(0, H - 3, d, 22, H + 1, 22, 8); mat(1); m.tube(0, H + 1, d, 16, hh, 13.5, 8, false); mat(.82); m.tube(0, hh, d, 15.5, hh + 2.2, 15.5, 8); if (lod > 0) { m.mat('plain', 'concrete', blend(MC.graphite, MC.asphalt, .5)); for (const e of [-6, 0, 6]) m.box(e, H - 2.2, d + side * 20.4, 1.9, H - .6, .3); m.mat('plain', 'rust', blend(MC.alloy, MC.graphite, .4), { wear: .7 }); m.tube(4, hh + 2.2, d, .6, hh + 19, .3, 6); m.mat('glow', 'concrete', hexRGB(SIGNAL.alarm), { seed: i, lit: .5, green: 1 }); m.box(4, hh + 19, d, .5, hh + 20, .5, { bottom: true }); } } // 棱堡：每隔约 280 米一座，比墙高 17 米
      if (lod < 1) return; const r = rng(i * 91 + 7), k = i % 7; m.mat('plain', 'concrete', [.03, .03, .035]); // 射孔
      for (const yy of [30, 41, 50]) for (let s = -L / 2 + 6; s < L / 2 - 4; s += 11) if (Math.abs(s) > 4) { const d = mix(13, 9, (yy + 3) / (hi + 3)) + .06; m.frameBox(s, yy, side * d, 1, 0, .9, .55, .1); }
      const Y = H - 1.6; m.mat('plain', 'rust', blend(MC.alloy, MC.olive, .5, .72), { wear: .6, seed: i });
      if (k === 1 || k === 4) { m.tube(0, Y, side * 3, 3.2, Y + 1.2, 3.2, 14); m.box(0, Y + 1.2, side * 3, 1.6, Y + 3.2, 1.4); m.bar([0, Y + 2.7, side * 3], [2, Y + 5.2, side * 12], .42); m.bar([.7, Y + 2.4, side * 3], [2.4, Y + 4.4, side * 9], .22); } // 牵引火炮、榴弹炮
      else if (k === 2) { m.tube(0, Y, 0, 2.4, Y + .9, 2.4, 12); m.box(0, Y + .9, 0, 1.2, Y + 2.5, 1.2); for (const s of [-.8, -.3, .3, .8]) m.bar([s, Y + 2.2, 0], [s, Y + 6.4, side * 4.6], .16); } // 防空炮
      else if (k === 3) { m.box(0, Y, 0, 2.6, Y + 1.4, 2); m.bar([-1.6, Y + 1.6, -2.4 * side], [-1.6, Y + 5, 3.4 * side], 1.5, 1.4); m.bar([1.6, Y + 1.6, -2.4 * side], [1.6, Y + 5, 3.4 * side], 1.5, 1.4); } // 导弹发射箱
      else if (k === 5) { m.mat('panelwall', 'concrete_worn', blend(MC.concrete, MC.alloy, 0, 1.01)); m.box(0, Y, -1, 5, Y + 6, 4); m.mat('plain', 'rust', blend(MC.concrete, MC.alloy, 0, .74), { wear: .8 }); m.tube(0, Y + 6, -1, .5, Y + 11, .35, 8); if (i % 2) { m.bar([-4.6, Y + 12.5, -1], [4.6, Y + 12.5, -1], .35, 3.4); m.bar([-4.6, Y + 12.5, -.6], [4.6, Y + 12.5, -.6], .15, 2.6); } }
      else { m.box(0, Y, side * 6, .5, Y + 1.5, .5); m.bar([0, Y + 1.7, side * 5.4], [0, Y + 2, side * 7.4], .14); }
      m.mat('lamp', 'concrete', [1, .93, .78], { lit: .9 }); m.box(-L / 2 + 2, Y + 3.6, side * 9.4, .7, Y + 4.4, .5, { bottom: true }); m.mat('plain', 'rust', blend(MC.asphalt, MC.sand, .2, 1.16)); m.bar([-L / 2 + 2, Y, side * 9.4], [-L / 2 + 2, Y + 3.6, side * 9.4], .16);
      if (i % 5 === 0) { m.mat('plain', 'rust', blend(MC.soil, MC.ceramic, .25, .93), { wear: 1 }); for (const s of [-2.4, 2.4]) for (const t of [-11.4, -15.2]) m.bar([s, -1, side * t], [s, H + 1, side * t], .36); for (let yy = 4; yy < H; yy += 5) { m.bar([-2.4, yy, side * -15.2], [2.4, yy + 5, side * -15.2], .2); m.bar([-2.4, yy, side * -11.4], [-2.4, yy, side * -15.2], .2); m.bar([2.4, yy, side * -11.4], [2.4, yy, side * -15.2], .2); } const cy = 6 + r() * 40; m.box(0, cy, side * -13.3, 2, cy + 3.2, 1.7, { bottom: true }); } // 升降机
      if (lod > 2) { m.mat('plain', 'rust', blend(MC.concrete, MC.soil, .25, .8), { wear: 1 }); for (let q = 0; q < 3; q++) { const s = (r() - .5) * (L - 6); m.bar([s, 2, side * -10.4], [s, H - 9, side * -8.4], .35); } for (let s = -L / 2; s < L / 2; s += 2.4) m.bar([s, Y, side * -8.9], [s, Y + 1.1, side * -8.9], .07); m.bar([-L / 2, Y + 1.1, side * -8.9], [L / 2, Y + 1.1, side * -8.9], .07); }
    } }); }
}
/** 四边形，按给定法线自动选择绕向 */
function wind(m: Mesh, p: number[][], n: number[], uv: number[][], ao: number[]) { const e1 = p[1].map((v, i) => v - p[0][i]), e2 = p[2].map((v, i) => v - p[0][i]), c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0) { p = [p[0], p[3], p[2], p[1]]; uv = [uv[0], uv[3], uv[2], uv[1]]; ao = [ao[0], ao[3], ao[2], ao[1]]; } m.quad(p, n, uv, ao); }

const shuguang = place('shuguang', SHUGUANG, [164, 286, 290, 300, 368, 397, 401, 411, 413, 420, 432, 440, 444, 455, 468, 480, 492, 500, 522, 525, 530, 545, 550, 560, 600, 618, 640, 760, 913], dawn);

// ───────── 菱湖湿地公园与前哨基地 ─────────
const park = place('park', PARK, [16, 47, 57, 83, 221, 237, 286, 401], outpost);
// ───────── 轮胎厂与 81 号钢铁厂（第 193 章迁入）─────────
const factory = place('factory', FACTORY, [52, 101, 193, 300], steel);
const beite1 = place('beite', BEITE, [124, 221], beite);
const niuma = place('niuma', NIUMA, [87], (ch, e) => { if (ch < 87) return; e.areas.push({ p: NIUMA, c: blend(MC.rust, MC.canvas, .4, .93) }); for (let i = 0; i < 7; i++) { const j = Math.floor(i / 4) * 50, x = -575 + (i % 4) * 33 - j * .69, z = -835 + (i % 4) * 32 + j * .72; e.items.push({ x, z, r: 9, min: 2, build(m, y) { m.frame(x, y, z); m.mat('plain', 'brick', blend(MC.rust, MC.ceramic, .1, .97), { seed: i, wear: .9, soot: .6 }); m.tube(0, -1, 0, 6, 3.4, 5.2, 14, false); m.tube(0, 3.4, 0, 5.2, 5.6, 1.1, 14, true); m.tube(3.6, 0, 3.6, .8, 9, .6, 8); } }); } fill(e, { p: [[-545, -715], [-470, -668], [-415, -620], [-415, -580], [-525, -672]], e: [1, 1, 1, 1, 1] }, 'house', { t: 0, hw: 2, seed: 87 }); e.blds.push(bx(-445, -705, 16, 7, 5, 'shed', 'corrugated', blend(MC.soil, MC.concrete, .35, 1.06), { m: M.Shed, roof: 'corrugated', rtint: blend(MC.rust, MC.alloy, .2, 1.02) })); });
/** 菱湖沿岸：芦苇、栈道、鸟粪石；236 劳改营，260 水渠，415 村子，551 养殖场 */
const rim: Place = { ...place('baoxin', RIM, [], baoxin), poly: [] }; // 坑沿一圈，远看不画底色
const lake: Place = { ...place('linghu', LINGHU, [60, 236, 260, 300, 415, 551], linghu), poly: [] }; // 只有岸边一圈，远看不画底色
/** 布朗农庄：第 288 章归新联盟，第 526 章起有拖拉机 */
const brown = place('brown', BROWN, [288, 526], farm);
const airport = place('airport', AIRPORT, [286, 456], (ch, e) => { if (ch < 286) return; const a: P = [2850, -13780], b: P = [5250, -12150], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, at = (s: number, t: number): P => [a[0] + ux * s - uz * t, a[1] + uz * s + ux * t], rc = (s0: number, t0: number, s1: number, t1: number, c: RGB) => e.areas.push({ p: [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)], c }); rc(0, -24, L, 24, blend(MC.concrete, MC.graphite, .2, 1.06)); rc(200, 90, L - 300, 112, blend(MC.concrete, MC.graphite, .2, 1.06)); for (const s of [200, 1100, L - 322]) rc(s, 24, s + 22, 90, blend(MC.concrete, MC.graphite, .2, 1.06)); rc(700, 112, 1700, 250, CONC); for (let s = 30; s < L - 30; s += 60) rc(s, -.6, s + 32, .6, blend(MC.ceramic, MC.sand, .3, 1.12)); for (let k = -18; k < 20; k += 4) for (const s of [10, L - 45]) rc(s, k, s + 35, k + 2, blend(MC.ceramic, MC.sand, .3, 1.12));
  const g = Math.atan2(uz, ux); for (let i = 0; i < 5; i++) { const p = at(760 + i * 115, 285); e.blds.push(bx(p[0], p[1], 46, 28, 17, 'shed', 'corrugated', blend(MC.alloy, MC.graphite, 0, .91), { m: M.Shed, roof: 'corrugated', rtint: blend(MC.alloy, MC.canvas, .25, 1.02) }, g)); } const t = at(1420, 285); e.blds.push(bx(t[0], t[1], 50, 12, 9.6, 'office', 'concrete', blend(MC.ceramic, MC.sand, .4), {}, g)); const w = at(1500, 262); e.items.push({ x: w[0], z: w[1], r: 8, min: 1, build(m, y) { m.frame(w[0], y, w[1]); m.mat('panelwall', 'concrete', blend(MC.ceramic, MC.sand, .4, 1.02)); m.tube(0, -1, 0, 3, 26, 2.6, 10); m.mat('curtain', 'concrete', blend(MC.alloy, MC.graphite, 0, .91), { lit: .9 }); m.tube(0, 26, 0, 4.4, 30, 5.4, 10); m.mat('plain', 'concrete', blend(MC.concrete, MC.alloy, .15, 1.1)); m.tube(0, 30, 0, 5.8, 30.7, 5.8, 10); } }); });
const yuanxi1 = place('yuanxi', YUANXI, [217, 240, 260, 300], yuanxi);
const gonglu1 = place('gonglu', GONGLU, [201, 213, 1053], gonglu);
export const places: Place[] = [HIVE, jushi, shuguang, park, factory, beite1, niuma, lake, rim, brown, airport, yuanxi1, gonglu1, ...north.map(q => q[0] === 'huayuan' || q[0] === 'baohuyuan' ? { ...place(...q), trim: true } : place(...q))];
export { offsetLine };
