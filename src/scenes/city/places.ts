// 手工场地：巨石城、曙光城、菱湖公园与前哨基地、轮胎厂、贝特街、砖厂、布朗农庄、机场、远溪镇、公路镇。
// 每个场地输出和通用城区相同的数据：建筑记录、道路、地面色块，外加专门的构件（巨壁、城门、城堡、高炉）。注释里的数字是章号；没有章号的布置是推测。
import { LOOK, SIGNAL } from '../../shared/style.ts';
import { beite } from './home/beite.ts';
import { dawn } from './home/dawn.ts';
import { gonglu } from './home/gonglu.ts';
import { greyLane, more, outskirts } from './home/jushi_more.ts';
import { carve, jushiNear, marketAt, plazaAt, siteAt, offRoads } from './home/jushi.ts';
import { industry } from './home/jushi_ind.ts';
import { inner, STUBS } from './home/jushi_inner.ts';
import { FSTACKS, LINKS, slumLots, inInd, linkAt, lotsAt, sideRoads } from './home/jushi_plan.ts';
import { town } from './home/jushi_town.ts';
import { damAt, greatWall } from './home/jushi_dam.ts';
import { checkpoint } from './home/jushi_wall.ts';
import { west } from './home/jushi_west.ts';
import { RIM, baoxin } from './home/baoxin.ts';
import { LINGHU, linghu } from './home/linghu.ts';
import { outpost } from './home/outpost.ts';
import { slum } from './home/slum.ts';
import { steel } from './home/steel.ts';
import { yuanxi } from './home/yuanxi.ts';
import { C as MC, hexRGB, mx as blend } from './pal.ts';
import { clamp, mix, noise2, rng, smooth } from '../../shared/noise.ts';
import { M, PAL, clip, jit, pick, type RGB } from './city.ts';
import { farm } from './farm.ts';
import { bunker, bx, ell, fill, lampRow, place, street, wallLine, CONC, DIRT, GRASS, PAINT, PLOT, TILE, TIN, YARD, type Item, type Kind, type Opt, type Place } from './kit.ts';
import type { Mesh } from './mesh.ts';
import { HIVE } from './hive.ts';
import { BODY } from './sites/qingquan/body.ts';
import { north } from './north/index.ts';
import { airfield } from './home/airfield.ts';
import { out } from './out/index.ts';
import { ruins } from './ruins/index.ts';
import { AIRPORT, BEITE, BROWN, FACTORY, GONGLU, JUSHI_AREA, JUSHI_WALL, PARK, RoadCls, SHUGUANG, YUANXI } from './plan.ts';
import { areaOf, centroid, curve, distLine, inset, inside, offsetLine, sdPoly, split, splitLoop, type P, type Poly } from './poly.ts';
import type { Layer, StyName } from './styles.ts';
import { creekD } from './terrain.ts';

export { lamp, type Area, type Built, type Item, type Place } from './kit.ts';

// ───────── 巨石城（清泉市三环西北边缘）─────────
const ZONE: P[] = [inInd(-268, 8), inInd(396, 8), inInd(396, 306), inInd(293, 306), inInd(293, 545), inInd(-268, 545)];
const WALL_T: RGB = blend(blend(MC.concrete, MC.graphite, .12), hexRGB(LOOK.jushi.main), .14), INNER: P[] = curve([[-8745, 9640], [-8690, 9980], [-8800, 10290], [-9090, 10420], [-9420, 10330], [-9560, 10040], [-9520, 9700], [-9280, 9470], [-8970, 9450]], 30, true), TOWER: P = [-9120, 9920];
export const gates: { p: P; n: P; w: number }[] = [{ p: [-7965, 9088], n: [1, 0], w: 9 }, { p: [-9058, 8488], n: [.115, -.993], w: 7 }, { p: [-10700, 9670], n: [-.985, .174], w: 8 }, { p: [-8940, 11461], n: [.06, .998], w: 7 }];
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
const jushi = place('jushi', JUSHI_AREA, [253, 353, 355, 360, 401, 526, 538, 541, 544, 546, 547, 550, 553, 554, 556, 557, 558, 620, 1010, 1063], (ch, e) => {
  const { items, blds, areas, streets } = e, ring = inset({ p: JUSHI_WALL, e: JUSHI_WALL.map(() => 0) }, 34)!; areas.push({ p: JUSHI_AREA, c: blend(MC.soil, MC.asphalt, .4, .95) }, { p: JUSHI_WALL, c: blend(MC.asphalt, MC.concrete, .35, .97) }, { p: INNER, c: ch >= 544 ? blend(MC.concrete, MC.asphalt, .42) : blend(MC.concrete, MC.asphalt, .2) });
  let ps: Poly[] = splitLoop(ring, INNER, 11).filter(q => !inside(INNER, ...centroid(q.p))); if (ps.length > 1) ps = ps.sort((a, b) => areaOf(b.p) - areaOf(a.p));
  const outer: Poly = { p: ring.p, e: ring.p.map(() => 0) }; let parts: Poly[] = [outer]; for (const l of jushiRoads) { const a = l.p[0], b = l.p[1], y = l.p[l.p.length - 1], x = l.p[l.p.length - 2], k = 90, u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(y[0] - x[0], y[1] - x[1]), L: P[] = [[a[0] + (a[0] - b[0]) / u * k, a[1] + (a[1] - b[1]) / u * k], ...l.p, [y[0] + (y[0] - x[0]) / v * k, y[1] + (y[1] - x[1]) / v * k]]; parts = parts.flatMap(q => split(q, L, l.hw)); streets.push(street(l.p, l.hw, RoadCls.New, { lamps: true })); }
  for (const [i, q] of RINGS2.entries()) { parts = parts.flatMap(u => splitLoop(u, q, i ? 6 : 10)); streets.push(street([...q, q[0]], i ? 6 : 7, RoadCls.New, { lamps: true })); }
  void ps; streets.push(street([...ring.p, ring.p[0]], 6, RoadCls.New), street([...INNER, INNER[0]], 9, RoadCls.New, { lamps: true }));
  const off = (x: number, z: number) => marketAt(x, z, 7) || lotsAt(ch, x, z, 9) || linkAt(ch, x, z, 8) || sdPoly(INNER, x, z) < 30 || RINGS2.some(q => distLine(q, x, z) < 27) || jushiRoads.some(l => { for (let i = 0; i < l.p.length - 1; i++) { const a = l.p[i], b = l.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < l.hw + 5) return true; } return false; });
  const main = [...jushiRoads, ...RINGS2.map((q, i) => ({ p: [...q, q[0]], hw: i ? 6 : 7 })), { p: [...ring.p, ring.p[0]], hw: 6 }, ...sideRoads(ch), ...STUBS]; parts.forEach((q, i) => { const s0 = e.streets.length, b0 = e.blds.length; fill(e, q, 'dense', { t: 8200, hw: 3.6, seed: 4100 + i, cls: RoadCls.Lane, h: jushiHeight, keepOut: (x, z) => off(x, z) || inside(ZONE, x, z) || STACKS.some(s => Math.hypot(x - s[0], z - s[1]) < 13), walk: .8, lit: .3 }); carve(e, s0, (x, z) => marketAt(x, z, -1) || lotsAt(ch, x, z, 1) || linkAt(ch, x, z, 1) || inside(ZONE, x, z) || sdPoly(INNER, x, z) < 9); offRoads(e.blds, b0, main); e.pack(); });
  for (const [i, R] of RINGS2.entries()) for (const q of clip([...R, R[0]], (x, z) => jushiRoads.some(l => distLine(l.p, x, z) < l.hw + 9) || inside(INDUS, x, z))) castWall(items, q.filter((_, k) => k % 2 === 0 || k === q.length - 1), i ? 30 : 43, i ? 7 : 9);
  // 工业区与钢铁厂：烟囱几乎和巨壁一样高（535）
  for (const l of LINKS) if (ch >= (l.from ?? 0)) streets.push(l.lane ? street(l.p, l.hw, RoadCls.Lane) : street(l.p, l.hw, RoadCls.New, { lamps: true })); industry(ch, e); town(ch, e); west(ch, e); more(ch, e); for (const [i, g] of gates.entries()) if (i) checkpoint(e, ch, g, i - 1);
  for (const [x, z, h, on] of STACKS.slice(0, -FSTACKS.length)) blds.push(bx(x, z, 3.4 + h % 3 * .4, 3.4 + h % 3 * .4, h, 'plain', h % 2 ? 'brick' : 'concrete_worn', h % 2 ? blend(MC.rust, MC.concrete, .3) : WALL_T, { m: M.Chimney, tag: on ? 'smoke' : undefined, soot: .5 }), bx(x + 9, z + 5, 7, 5, 9, 'plant', 'concrete_worn', WALL_T, { soot: .5, wear: .7, lit: .8 }));
  // 内城：巨石大厦和十余座翻新的战前大楼；第 544 章大厦被炸塌，第 545 章起内城消失；第 550 章起盖预制板公寓楼
  if (ch < 544) blds.push({ ...bx(TOWER[0], TOWER[1], 34, 30, 420, 'curtain', 'concrete_panel', blend(MC.asphalt, MC.alloy, 0, .57), { m: M.Mega, lit: .9, tag: 'tower' }), seed: 6 });
  else { const T = { m: M.Rubble, roof: 'rubble' as Layer, green: .02 }, late = ch >= 550; blds.push(bx(TOWER[0], TOWER[1], 62, 54, late ? 15 : 27, 'plain', 'rubble', blend(MC.asphalt, MC.sand, .35, .98), T, .3), bx(TOWER[0] + 74, TOWER[1] + 36, 46, 24, late ? 7 : 14, 'plain', 'rubble', blend(MC.asphalt, MC.sand, .4, 1.02), T, .5), bx(TOWER[0] - 62, TOWER[1] - 56, 42, 27, late ? 7 : 12, 'plain', 'rubble', blend(MC.concrete, MC.soil, .4, .89), T, 1.1), { ...bx(TOWER[0] - 8, TOWER[1] + 6, 34, 30, 420, 'curtain', 'concrete_panel', blend(MC.asphalt, MC.alloy, .25, .95), { m: M.Mega, keep: late ? .075 : .13, dir: 2.1, soot: .35, wear: 1, lit: 0 }), seed: 6 }); }
  // 内墙：路口断开，544 以后被碎石撞出几道口子（544），没有推倒
  for (const q of clip([...INNER, INNER[0]], (x, z) => ch >= 544 && noise2(x / 90, z / 90, 544) > .22 || jushiRoads.some(l => distLine(l.p, x, z) < l.hw + 6)) as P[][]) if (q.length > 1) wallLine(items, q.filter((_, i) => i % 2 === 0 || i === q.length - 1), 18, 3.2, { min: 0, sty: 'bigwall', tint: blend(MC.concrete, MC.graphite, .2, 1.02) });
  inner(ch, e, INNER);
  // 墙外：门前广场、旅馆街、货栈、窝棚区（247、248、382）；墙两侧各一栋插进云里的战前大楼，巨壁嵌在它们中间
  for (const [i, t] of towers.entries()) blds.push({ ...bx(t[0], t[1], t[2], t[3], t[4], i ? 'mega' : 'megaB', 'concrete_worn', PAL.off[i], { m: M.Mega, wear: .8, green: .15, lit: .06, keep: i ? .9 : .94, dir: 1 }, t[5]), seed: i ? 17 : 40 });
  greyLane(e); slum(e, { site: 'qingquan', area: JUSHI_AREA, wall: JUSHI_WALL, gates, keep: (x, z) => plazaAt(x, z, 6) || slumLots(x, z, 1) || damAt(gates, x, z, 5), seed: 8800 }); outskirts(ch, e);
  for (const g of gates) streets.push(street([[g.p[0] - g.n[0] * 30, g.p[1] - g.n[1] * 30], [g.p[0] + g.n[0] * 90, g.p[1] + g.n[1] * 90]], g.w, RoadCls.St)); greatWall(items, gates, ch);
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


const shuguang = place('shuguang', SHUGUANG, [138, 142, 164, 168, 175, 212, 241, 247, 255, 260, 276, 286, 287, 290, 300, 304, 310, 330, 357, 368, 382, 397, 401, 409, 411, 413, 416, 420, 432, 440, 444, 453, 455, 468, 480, 492, 500, 517, 522, 525, 530, 532, 545, 550, 560, 600, 618, 640, 656, 700, 726, 760, 776, 780, 870, 880, 895, 913], dawn);

// ───────── 菱湖湿地公园与前哨基地 ─────────
const park = place('park', PARK, [16, 21, 47, 57, 83, 106, 117, 170, 208, 215, 221, 237, 262, 283, 286, 401, 427, 524, 1037], outpost);
// ───────── 轮胎厂与 81 号钢铁厂（第 193 章迁入）─────────
const factory = place('factory', FACTORY, [52, 101, 114, 193, 200, 213, 215, 230, 242, 249, 251, 263, 272, 274, 275, 277, 287, 297, 300, 302, 317], steel);
const beite1: Place = { ...place('beite', BEITE, [124, 129, 221], beite), trim: true }; // 四周街坊伸进围墙的部分切掉
/** 菱湖沿岸：芦苇、栈道、鸟粪石；236 劳改营，260 水渠，415 村子，551 养殖场 */
const rim: Place = { ...place('baoxin', RIM, [660], baoxin), poly: [] }; // 坑沿一圈，远看不画底色
const lake: Place = { ...place('linghu', LINGHU, [60, 236, 260, 300, 415, 551], linghu), poly: [] }; // 只有岸边一圈，远看不画底色
/** 布朗农庄：第 288 章归新联盟，第 526 章起有拖拉机 */
const brown = place('brown', BROWN, [288, 526], farm);
/** 北机场、城北军营、监狱、飞艇充气站（home/airfield.ts） */
const airport = place('airport', AIRPORT, [286, 300, 322, 406, 411, 500, 559, 640, 662], airfield);
const yuanxi1 = place('yuanxi', YUANXI, [217, 240, 260, 300], yuanxi);
const gonglu1 = place('gonglu', GONGLU, [201, 213, 1053], gonglu);
export const places: Place[] = [HIVE, BODY, { ...jushi, whole: true }, shuguang, park, factory, beite1, lake, rim, brown, airport, yuanxi1, gonglu1, ...out.map(q => place(...q)), ...ruins.map(q => place(...q)), ...north.map(q => q[0] === 'huayuan' || q[0] === 'baohuyuan' ? { ...place(...q), trim: true } : place(...q))];
export { offsetLine };
