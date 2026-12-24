// 云下市母巢脚下的地铁枢纽，五层的模型。规格和依据见 shub.ts，坑、断口、菌柄的外形见 scenes/city/sites/yunxia/pit.ts，通用构件见 ruin.ts。
// 每层在自己的地面坐标里画：y 从本层地面算起。四面各有一条 S 到 W 的外圈，自动扶梯井、房间都在外圈里；中间到断口是大厅。
import { lip, PIT, pitR, ROOTS, strand, TRAINS } from '../../scenes/city/sites/yunxia/pit.ts';
import type { V3 } from '../../shared/maw.ts';
import { bake, type Baked } from '../bake.ts';
import { feeler, pool } from '../flesh.ts';
import { ad, bore, car, esc, fence, litter, rubble, sign, steps } from '../h117.ts';
import { Kit, M, type Chunk, type RGB } from '../kit.ts';
import { bulbs, dark, flood } from '../metro.ts';
import { track } from '../p101.ts';
import { person } from '../people.ts';
import { crate, desk, locker, shelf, sinks, toiletCubicle } from '../props.ts';
import { lits } from '../spec.ts';
import * as T from '../tech.ts';
import { abs, atan2, bracket, carpet, climb, clump, cord, cos, creeper, DARK, deck, fine, floor, gates, GRIME, guts, hypot, puddle, max, min, mix, mx, noise2, PALE, pillar, pods, quiet, RAW, RED, rng, rock, SCAR, scaffold, shop, shroom, sides, sin, slabs, smooth, SOIL, STEEL, strip, TAU, trunk, scum, shards, vending, WALL, waste, YEL, PI } from './ruin.ts';
import { DONE, EDGE, FY, HUB, LEVELS, LIVE, PF, RISE, S, SAFE, SLAB, TZ, W, WILD, WORK } from './shub.ts';

/** 轨道走哪两面：一号线、三号线东西向，二号线南北向 */
const rail = (k: number, i: number) => k === 3 ? i % 2 === 0 : k > 1 && i % 2 === 1;
/** 本层楼板上通往下一层的扶梯井，和从上一层下来的扶梯：在每面外圈里的位置 */
const wells = (k: number, i: number) => k === 1 || k === 3 ? [-45, 45] : k === 2 && i % 2 === 0 ? [0] : [], down = (k: number, i: number) => k === 1 ? [0] : wells(k - 1, i);
const V0 = 112, V1 = 124.4, DW = 8, inside = (x: number, z: number, f: number, m = 0) => hypot(x, z) > lip(atan2(z, x), f) + m;
const LAMP: RGB = [1, .9, .72], NEON: RGB = [.88, .95, 1];

/** 菌柄在本层高度范围内的一段 */
function stem(k: Kit, y0: number, a: number, b: number, zone: string) {
  k.at(zone); k.live(15, () => { for (let i = 0; i < 7; i++) { const Y = (y: number) => (y + PIT + 4) / (428 + PIT + 4), n = max(3, Math.round((b - a) / 1.5)), q = 36, P = Array.from({ length: n + 1 }, (_, j) => { const y = mix(a, b, j / n), [x, , z, w] = strand(i, Y(y)); return Array.from({ length: q }, (_, e): V3 => { const h = e / q * TAU, t = y * .13 + i, c = cos(h), s = sin(h), R = w * (1 + .035 * cos(h * 9 + t * 2) + .05 * noise2(h * 1.3 + i * 9, y / 9, 71) * sin(h / 2) + .035 * noise2(c * 4 + i * 5, s * 4 + y / 3, 72)); return [x + c * R, y - y0, z + s * R]; }); });
    k.m(M.Flesh); k.grid(P, { close: true, crease: 80, flip: true, dye: (j, e) => { const h = e / q * TAU, y = mix(a, b, j / n), g = .5 + .5 * cos(h * 9 + (y * .13 + i) * 2); return [...mx(mx(RED, DARK, .35), PALE, .08 + .24 * g + .14 * noise2(y / 4, h * 3, i)), .58 + .42 * g]; } }); } });
}
/** 从坑口斜着照进来的天光：一圈看不见的灯，越往里越暗，柱子和墙会留下影子 */
function glow(k: Kit, f: number) { const n = 26; k.at('光'); for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, d = lip(a, f) - 5; k.shine(cos(a) * d, 5, sin(a) * d, [.8, .9, 1], 120 - f * 14, 74); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.shine(cos(a) * 63, 5.6, sin(a) * 63, [.8, .9, 1], 70 - f * 8, 40); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; k.shine(cos(a) * 12, 5.6, sin(a) * 12, [.8, .9, 1], 34 - f * 4, 34); } }
/** 外墙、柱网、扶梯、站台和轨道：四层共用 */
function shellOf(k: Kit, lv: number) {
  const h = RISE - SLAB, f = lv, RIN = (a: number) => lip(a, f), r = rng(lv * 91 + 7); glow(k, f); k.at('板'); deck(k, RIN, S, 0, SLAB, { seed: lv * 11, c: lv === 1 ? [.44, .42, .37] : lv === 4 ? [.34, .34, .31] : [.4, .4, .37], mat: lv === 4 ? M.Worn : M.Tile });
  sides(k, i => {
    const R = rail(lv, i); k.at('板'); strip(k, S, W, 0, SLAB, wells(lv, i).map(u => [u, DW, V0, V1]), { c: lv === 1 ? [.37, .355, .31] : [.32, .32, .29], mat: lv === 4 ? M.Worn : M.Tile });
    // 外墙：轨道穿过的地方留洞，接一小段隧道
    k.at('墙'); k.m(M.Worn, WALL); const wall = (a: number, b: number, y0 = 0, y1 = h) => k.box((a + b) / 2, y0, W - .3, b - a, y1 - y0, .6, { b: 0, bottom: true }); if (R) { wall(-W, -TZ - 2.6); wall(TZ + 2.6, W); wall(-TZ + 2.6, TZ - 2.6); for (const s of [-1, 1]) wall(s * TZ - 2.6, s * TZ + 2.6, 4.75); } else wall(-W, W);
    k.shell(() => { k.m(M.Concrete, RAW); for (let u = -W + 6; u < W; u += 12) if (!R || abs(u) > 14) k.box(u, -SLAB, W + .2, .6, RISE, .5, { b: 0, bottom: true }); });
    if (R) for (const s of [-1, 1]) k.put(s * TZ, 0, 0, -PI / 2, () => { k.at('隧'); for (const e of [0, 1, 2] as const) { k.at(e === 2 ? 'ceil' : '隧'); bore(k, W - .2, W + 17, e); } dark(k, '隧', W + 17, 0, 1); });
    // 站台和轨道
    if (R) { const a0 = i * PI / 2, v0 = (u: number) => { let v = 60; for (; v < S; v += .5) if (inside(u, v, f, .6)) { const x = cos(-a0) * u + sin(-a0) * v; void x; break; } return v; }; void v0;
      const edge = (u: number) => { const c = cos(i * PI / 2), s = sin(i * PI / 2); for (let v = 55; v < S; v += .5) { const x = c * u + s * v, z = -s * u + c * v; if (inside(x, z, f, .8)) return v; } return S; }, q = Array.from({ length: 9 }, (_, j) => -5.6 + j * 1.4); k.at('台');
      for (let j = 0; j < 8; j++) { const a = max(edge(q[j]), edge(q[j + 1])) + .4 + r() * .8, c = (q[j] + q[j + 1]) / 2; k.m(M.Concrete, [.48, .48, .45]); k.box(c, 0, (a + W - .7) / 2, 1.4, PF - .05, W - .7 - a, { b: 0 }); k.m(M.Tile, j === 0 || j === 7 ? [.56, .5, .3] : mx([.6, .6, .56], GRIME, .25 + r() * .2)); k.box(c, PF - .05, (a + W - .7) / 2, 1.4, .05, W - .7 - a, { b: 0 }); }
      for (const s of [-1, 1]) { const e = edge(s * TZ) + 1; k.put(s * TZ, 0, 0, -PI / 2, () => { k.at('台'); quiet(k, () => track(k, e, W + 16, 0)); k.at('台', 1); k.m(M.Rust, [.42, .3, .22]); for (const q of [-.72, .72]) k.sweep([[e + .4, .2, q], [e - .8, .15, q], [e - 2.4, -.5, q + .2], [e - 3.6, -1.7, q + .5]], .05, 5, { smooth: 2 }); }); }
      for (let v = 98; v < W - 3; v += 8) if (inside(0, v, f)) { k.at('柱'); k.put(0, PF, v, 0, () => pillar(k, 0, 0, v | 0, h - PF, .8)); if (v < 125) sign(k, '柱', 0, PF + 2.8, v + 4, 0, lv === 2 ? '一号线 站台' : lv === 3 ? '二号线 站台' : '三号线 站台', 2.6, .6); }
    }
    // 从上一层下来的扶梯；第一层是通到街上的楼梯
    for (const u of down(lv, i)) { k.at('梯'); const p = R && u === 0 ? PF : 0; if (lv === 1) { k.put(u, 0, V1, PI / 2, () => steps(k, RISE - .4, V1 - V0, 6.4)); k.m(M.Tile, [.52, .53, .5]); for (const s of [-1, 1]) k.box(u + s * 3.7, 0, (V0 + W) / 2, .3, h, W - V0, { b: 0, bottom: true }); sign(k, '梯', u, 3.4, V0 - .4, 0, `${'DCBA'[i]} 出口`, 2.8, 1.4); } else for (const s of [-2.3, 0, 2.3]) k.put(u + s, p, V0 + .4, -PI / 2, () => esc(k, RISE - p, V1 - V0 - .6)); }
    for (const u of wells(lv, i)) { k.at('梯', 1); fence(k, [[u - 4.1, 0, V0], [u - 4.1, 0, V1]]); fence(k, [[u + 4.1, 0, V0], [u + 4.1, 0, V1]]); fence(k, [[u - 4.1, 0, V0], [u + 4.1, 0, V0]]); sign(k, '梯', u, 2.9, V1 + 2, 0, lv === 1 ? '换乘 一号线' : lv === 2 ? '换乘 二号线' : '换乘 三号线', 3, 1.8); }
  });
  sides(k, i => { corner(k, (i + lv) % 4); k.at('厅', 1); k.m(M.Plain, mx(YEL, GRIME, .45)); for (let u = -S + 4; u < S - 4; u += 3.2) if (abs(noise2(u / 7, i, lv)) > .08) k.floor(u, S - 3.4, 3, .3, .012); });
  // 柱网 12 米，断口边缘的几根歪着
  k.at('柱'); for (let x = -96; x <= 96; x += 12) for (let z = -96; z <= 96; z += 12) { if (!inside(x, z, f, 1.4) || (lv > 1 && (lv === 3 ? abs(x) : abs(z)) < 14)) continue; const d = hypot(x, z) - lip(atan2(z, x), f), v = floor(noise2(x, z, lv) * 50 + 60); if (d < 5) k.pose([x, -.1, z], [(r() - .5) * .16, 0, (r() - .5) * .16], () => pillar(k, 0, 0, v, h)); else pillar(k, x, z, v, h); }
  // 顶上的风管线槽，只在走进去时看得到
  k.at('ceil', 1); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = 92 + 14 * (i % 2), x = cos(a) * q, z = sin(a) * q; if (inside(x, z, f - 1, 5)) guts(k, x, h - .1, z, 18, a + PI / 2, i + lv * 30); }
}
/** 菌体：断口上的菌毯、从菌柄伸过来的粗索、柱子上的细索、伞菌和孢囊。清理以后只剩锯断的几截 */
function growth(k: Kit, lv: number, n: number, big: number) {
  const r = rng(lv * 131 + 17), f = lv, RIN = (a: number) => lip(a, f), y = FY[lv - 1], from = 50; k.at('菌', 0, WILD); carpet(k, RIN, 26, lv * 7 + 3, .62, { out: 104 }); k.live(15, () => { for (let i = 0; i < n; i++) { const a = (i + r() * .7) / n * TAU, R = big * (.7 + r() * .8); creeper(k, a, from, RIN(a + .05), 20 + r() * 30, R, r, -2 - r() * 4); } });
  for (let x = -96; x <= 96; x += 12) for (let z = -96; z <= 96; z += 12) { const d = hypot(x, z) - lip(atan2(z, x), f); if (d < 1.4 || d > 44 || (lv > 1 && (lv === 3 ? abs(x) : abs(z)) < 14)) continue; if (r() < 1.05 - d / 44) { climb(k, x, z, RISE - SLAB, .16 + r() * .22, r); if (r() < .7) climb(k, x, z, 2 + r() * 3, .1 + r() * .1, r); } if (r() < .5 - d / 100) for (let j = 0; j < 3; j++) { const w = floor(r() * 4) * PI / 2; bracket(k, j, x + sin(w) * .5, 1 + r() * 3.6, z + cos(w) * .5, w, .6 + r() * .9); } }
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = RIN(a) + 1 + r() ** 1.6 * 34, x = cos(a) * d, z = sin(a) * d; if (max(abs(x), abs(z)) > S - 2) continue; if (i % 2) clump(k, x, .02, z, .7 + r() ** 2 * 1.9, r); else pods(k, i, x, 0, z, .7 + r() * 1.5); }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, q = RIN(a); feeler(k, i, [cos(a) * (q - .3), -.5, sin(a) * (q - .3)], [-cos(a) * .7, .25 - r() * .9, -sin(a) * .7], .3 + r() * .4); }
  // 从断口往下挂的菌丝
  for (let i = 0; i < 34; i++) { const a = r() * TAU, q = RIN(a) - .25, L = 1.6 + r() * 4; cord(k, [[cos(a) * q, -.2, sin(a) * q], [cos(a) * (q - .35), -L * .5, sin(a) * (q - .35)], [cos(a) * (q - .2 - r() * .5), -L, sin(a) * (q - .2)]], .08 + r() * .16, .02, i, { n: 6, step: .8 }); }
  // 清理以后：锯断的根茬
  k.at('菌', 0, SAFE); for (let i = 0; i < n; i++) { const a = (i + .3) / n * TAU, q = RIN(a), R = big * (.7 + r() * .7); cord(k, [[cos(a) * from, -3, sin(a) * from], [cos(a) * (from + 5), -3.6, sin(a) * (from + 5)], [cos(a) * (from + 8 + r() * 8), -4.4 - r(), sin(a) * (from + 8 + r() * 8)]], R, R * .8, i + 60, { n: 12, step: 1.4 }); void q; }
  void y; void SCAR; void PALE;
}
/** 碎石、纸屑、塌下来的吊顶，越靠近断口越多 */
function mess(k: Kit, lv: number, n: number) {
  const r = rng(lv * 57 + 9), f = lv; k.at('杂', 1); for (let i = 0; i < n; i++) { const a = r() * TAU, d = lip(a, f) + 1.5 + r() ** 1.7 * 40, x = cos(a) * d, z = sin(a) * d; if (max(abs(x), abs(z)) > S + 2) continue; if (i % 3) waste(k, i, x, .12, z, .3 + r() ** 2 * 1.3, (r() - .5) * .5); else rubble(k, x, z, .5 + r() * .9); }
  k.at('杂'); for (let i = 0; i < 260; i++) { const x = (r() - .5) * 2 * (W - 3), z = (r() - .5) * 2 * (W - 3); if (!inside(x, z, f, 2.5)) continue; if (max(abs(x), abs(z)) > S + 3 && r() < .5) continue; if (i % 2) shards(k, i >> 1, x, z, .8 + r() * .6); else if (i % 10 === 0) puddle(k, i / 10, x, z, 1.6 + r() * 3.6); else scum(k, i >> 1, x, z, 1.2 + r() ** 2 * 5, .008 + i % 7 * .002); } k.at('杂', 1);
  for (let i = 0; i < 24; i++) { const x = (r() - .5) * 2 * S, z = (r() - .5) * 2 * S; if (!inside(x, z, f, 4)) continue; k.pose([x, .06 + r() * .2, z], [r() * .3, r() * 6, r() * .3], () => k.inst(`顶板${i % 3}`, 0, 0, 0, 0, () => { k.m(M.Panel, mx([.6, .62, .6], GRIME, .3)); k.box(0, 0, 0, 1.2, .03, 2.4, { b: 0, bottom: true }); k.m(M.Metal, STEEL); for (const s of [-.6, .6]) k.box(s, -.02, 0, .03, .06, 2.4, { b: 0, bottom: true }); })); }
  sides(k, () => { litter(k, -S, S, S - 22, S - 1, 150); });
}
/** 第 709 章以后：灯、护栏、脚手架和清理的人 */
function crew(k: Kit, lv: number, spots: number[][]) {
  const f = lv; sides(k, i => { for (const s of [-1, 1]) bulbs(k, '灯', SAFE, s < 0 ? -S + 2 : 20, s < 0 ? -20 : S - 2, 4.4, S - 3 - (i % 2) * 2, 9, 15); k.at('灯', 0, SAFE); k.lamp(0, 4.7, 104, { w: 5, d: .2, c: LAMP, i: 9, r: 14 }); for (const u of [-117, -96, -68, -45, -34, -18, 0, 18, 34, 45, 68, 96, 117]) k.lamp(u, 4.9, 118.5, { w: 1.6, d: .2, c: NEON, i: 7, r: 15 }); });
  k.at('灯', 0, SAFE); { const P: number[][] = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, d = lip(a, f) + 2.2; P.push([cos(a) * d, 0, sin(a) * d]); } fence(k, P); }
  const r = rng(lv * 19 + 709); spots.forEach(([a, w, h], i) => { const d = lip(a, f) + 5, x = cos(a) * d, z = sin(a) * d, face = PI / 2 - a; k.at('工', 0, WORK); scaffold(k, cos(a) * (d + 5), 0, sin(a) * (d + 5), PI / 2 - a, w, h); flood(k, cos(a + .1) * (d + 13), sin(a + .1) * (d + 13), PI + face, 0, 60, NEON); slabs(k, cos(a - .12) * (d + 9), sin(a - .12) * (d + 9), r() * 3); slabs(k, cos(a - .17) * (d + 14), sin(a - .17) * (d + 14), r() * 3, 3); crate(k, cos(a + .16) * (d + 12), sin(a + .16) * (d + 12), 1.1, r() * 3); for (let j = 0; j < 4; j++) { const b = a + (r() - .5) * .24, e = d + 7 + r() * 8; person(k, cos(b) * e, sin(b) * e, r() * TAU, (['work', 'stand', 'walk', 'work'] as const)[j], (i + j) % 3); } void x; void z; });
}
/** 外圈里的设备间：隔墙、门、机柜 */
function plant(k: Kit, u: number, w: number, kind: number) {
  k.at('间'); k.m(M.Plaster, mx(WALL, GRIME, .3)); for (const s of [-1, 1]) k.box(u + s * w / 2, 0, (S + 2 + W) / 2, .2, RISE - SLAB, W - S - 2, { b: 0, bottom: true }); k.wall(u - w / 2, S + 2, u + w / 2, S + 2, { h: RISE - SLAB, t: .2, doors: [{ at: w * .3, w: 1.6, h: 2.3 }] });
  k.at('间', 1); const c = S + 14, row = (g: number, fn: (x: number, i: number) => void) => { const n = max(1, floor((w - 3) / g)); for (let i = 0; i < n; i++) fn(u + (i - (n - 1) / 2) * g, i); };
  if (kind === 0) row(1.3, (x, i) => { T.cabinet(k, x, c + 8.6, PI, i % 3); if (i % 5 > 0) T.cabinet(k, x, c + 1, 0, (i + 1) % 3); }); else if (kind === 1) { row(9, x => T.ahu(k, x, c + 2, 0)); T.spiral(k, [[u - w * .46, 4, c - 4], [u + w * .46, 4, c - 4]], .45); T.spiral(k, [[u - w * .46, 4.1, c + 8], [u + w * .46, 4.1, c + 8]], .34); } else if (kind === 2) { row(5.4, (x, i) => { T.pump(k, x, c, 0, 1.4); if (i % 2) T.vessel(k, x, c + 7, 1, 3); }); for (const [y, z, q] of [[3, 5, .22], [3.6, 6, .3]]) T.line(k, [[u - w * .47, y, c + z], [u + w * .47, y, c + z]], q, y > 3.2 ? [.34, .4, .42] : T.PIPE.fire); } else { row(8, x => T.transformer(k, x, c - 1, 0)); row(1.9, (x, i) => { if (i % 6) T.battery(k, x, c + 8, PI); }); }
  for (let i = 0; i < w / 7; i++) shards(k, i + kind, u - w / 2 + 2 + i * 7, c - 6 + i * 5 % 9);
  rubble(k, u + w * .3, c - 3, .8);
}
/** 外圈四个角：站长室、卫生间、仓库。墙对着大厅的一角斜切开 */
function corner(k: Kit, kind: number) {
  const h = RISE - SLAB; k.at('间'); k.m(M.Plaster, mx(WALL, GRIME, .35)); k.wall(S + 2, S + 6, S + 2, W, { h, t: .2, doors: [] }); k.wall(S + 6, S + 2, W, S + 2, { h, t: .2, doors: [] }); k.wall(S + 2, S + 6, S + 6, S + 2, { h, t: .2, doors: [{ at: 0, w: 1.8, h: 2.4 }] }); k.at('间', 1); const c = S + 14; if (kind === 0) { for (let i = 0; i < 5; i++) toiletCubicle(k, S + 8 + i * 1.5, W - 1.6, 0); sinks(k, W - 1.4, S + 10, -PI / 2, 5); } else if (kind === 1) { for (let i = 0; i < 4; i++) desk(k, S + 8 + i * 3.4, c + 2, 0); for (let i = 0; i < 4; i++) locker(k, W - 1, S + 7 + i * 2.4, -PI / 2); } else { for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) shelf(k, S + 7.5 + i * 2.5, S + 9 + j * 4.4, 0); }
  rubble(k, c, c - 4, 1.1); rubble(k, c + 5, c + 4, .8);
}
/** 掉进坑里的列车：外观里也有同样的三节 */
function wreck(k: Kit, lv: number) {
  for (const [deg, tilt, f] of TRAINS) if (f === lv) { const a = deg * PI / 180, R = pitR(a) - 1; k.at('车'); k.put(cos(a) * R, 1.9 - 1.5, sin(a) * R, PI / 2 - a + PI, () => k.pose([0, 0, 0], [tilt, 0, 0], () => k.pose([0, .1, 9.3 - 7 + .6], [0, 0, .04], () => car(k, 1, 1)))); }
  sides(k, i => { if (!rail(lv, i)) return; const s = lv === 2 ? i === 3 ? 1 : 0 : lv === 4 ? i === 1 ? -1 : 0 : 0; k.at('车'); if (s) k.put(s * TZ, 0, W - 14, 0, () => car(k, 1, 0)); });
}
const cover = (k: Kit) => { // 街面：铺装、泥土、草，断口处露出楼板
  k.at('顶'); k.put(0, RISE, 0, 0, () => { deck(k, a => lip(a, 0), S, 0, SLAB, { mat: M.Worn, c: [.42, .41, .37], seed: 3 }); sides(k, () => strip(k, S, W, 0, SLAB, [[0, 7, V0, V1]], { mat: M.Worn, c: [.4, .39, .35] })); k.at('顶', 1); const r = rng(33); for (let i = 0; i < 90; i++) { const a = r() * TAU, d = lip(a, 0) + 2 + r() * 34, x = cos(a) * d, z = sin(a) * d; if (max(abs(x), abs(z)) > W - 3 || abs(x) < 6 && abs(z) > V0 - 3 || abs(z) < 6 && abs(x) > V0 - 3) continue; k.m(M.Dirt, SOIL); if (i % 3) waste(k, i, x, .1, z, .4 + r() * 1.3, r() - .5); else k.dome(x, -.2, z, 2 + r() * 4, .5 + r() * .5, 2 + r() * 3, 14, 4); }
    sides(k, () => { k.at('顶'); k.m(M.Tile, [.5, .51, .48]); for (const s of [-1, 1]) k.box(s * 3.7, 0, (V0 + V1) / 2, .3, 1.1, V1 - V0, { b: 0 }); k.box(0, 0, V0 - .2, 7.7, 1.1, .3, { b: 0 }); k.m(M.Metal, STEEL); for (const s of [-1, 1]) for (const v of [V0, V1]) k.box(s * 3.7, 1.1, v, .14, 2.6, .14, { b: 0 }); k.m(M.Rust, [.42, .34, .28]); k.pose([0, 3.7, (V0 + V1) / 2], [.05, 0, .03], () => k.box(0, 0, 0, 8.4, .12, V1 - V0 + 1, { b: 0, bottom: true })); });
    k.at('顶', 0, [-1e9, 729]); for (const q of ROOTS) { const P: number[][] = []; for (const [i, [x, z]] of q.pts.entries()) { const e = max(abs(x), abs(z)); if (e > W) { const [u, v] = q.pts[i - 1], d = max(abs(u), abs(v)), t = (W - .2 - d) / (e - d); P.push([mix(u, x, t), q.R * .28, mix(v, z, t)]); break; } P.push([x, i ? q.R * .28 : -q.R * 1.6, z]); } /* 中线过坑口时先抬到街面以上，再往坑里弯下去 */ if (P.length) P.unshift([P[0][0] * .55, 0, P[0][2] * .55]); const C = fine(P, 1.6, true).map(([x, y, z]) => { const d = lip(atan2(z, x), 0) - 1 - hypot(x, z); return [x, d > 0 ? q.R * .28 - 1.9 * q.R * smooth(0, 1.7 * q.R, d) - 10 * smooth(1.2 * q.R, 26, d) : max(y, q.R * .12), z]; }); if (P.length > 2) trunk(k, C, q.R, q.R * (1 - .82 * P.length / q.pts.length), q.seed, (x, z) => inside(x, z, 0, -1) ? -.2 : -1e9, { n: 18, step: 2, c: mx(RED, PALE, .2) }); }
    k.at('顶', 0, WILD); for (let i = 0; i < 16; i++) { const q = ROOTS[i], p = q.pts[min(4 + i % 3, q.pts.length - 1)]; if (max(abs(p[0]), abs(p[1])) < W - 4) clump(k, p[0] + 5, 0, p[1] + 4, 1.6 + (i % 4) * .8, r); } });
};
/** 第 1 层：站厅 */
function hall(k: Kit) {
  shellOf(k, 1); cover(k); stem(k, FY[0], FY[0] - .3, FY[0] + RISE, '柄'); stem(k, FY[0], FY[0] + RISE - .2, 41, '柄上'); growth(k, 1, 13, 2.2); mess(k, 1, 130); const r = rng(401);
  sides(k, i => { k.at('铺'); for (const s of [-1, 1]) for (const [j, u] of [13.4, 21.2, 29, 36.4].entries()) shop(k, s * u, S + 4, 7.4, 13.4, RISE - SLAB, i * 3 + j * 2 + (s > 0 ? 1 : 0)); for (const s of [-1, 1]) for (const [j, u] of [57, 66, 75, 84, 93].entries()) shop(k, s * u, S + 4, 8.6, 14, RISE - SLAB, i * 5 + j + (s > 0 ? 3 : 0));
    k.at('厅'); gates(k, 0, 101, 9); k.at('厅', 1); for (const s of [-1, 1]) { k.m(M.Metal, STEEL); fence(k, [[s * 5.4, 0, 101], [s * 16, 0, 101]]); for (let j = 0; j < 4; j++) vending(k, s * (9.4 + j * 1.5), S + 1.2, PI, j + i); } sign(k, '厅', 0, 3, 98, 0, '检票口', 3, 1.8);
    for (let j = 0; j < 6; j++) { const u = -80 + j * 32; if (abs(u) > 12) ad(k, '厅', u, 1, S + 3.8, PI, j + i, true); } });
  // 服务台和长椅
  for (const [x, z] of [[96, 96], [-96, 96], [96, -96], [-96, -96]]) { k.at('厅'); k.put(x * .93, 0, z * .93, atan2(-x, -z), () => { k.m(M.Panel, [.4, .46, .48]); k.arc(3.2, 0, TAU, { h: 1.05, t: .3, gaps: [[1.2, 1.9]] }); k.m(M.Metal, STEEL); k.cyl(0, 0, 0, .5, RISE - SLAB, { n: 16 }); k.m(M.Metal, [.34, .4, .42]); k.lathe([[3.6, 3.4], [3.6, 3.9], [3, 4], [.5, 4]], 32); sign(k, '厅', 0, 4.1, 3.6, 0, '服务中心', 2.4, .5); }); }
  k.at('厅', 1); for (let i = 0; i < 44; i++) { const a = r() * TAU, d = lip(a, 1) + 8 + r() * 26, x = cos(a) * d, z = sin(a) * d; if (max(abs(x), abs(z)) > 98) continue; k.pose([x, 0, z], [r() < .3 ? 1.4 : 0, floor(r() * 4) * PI / 2, 0], () => k.inst('长椅', 0, 0, 0, 0, () => { k.m(M.Metal, STEEL); for (const s of [-.8, .8]) k.box(s, 0, 0, .06, .42, .45, { b: 0 }); k.m(M.Metal, [.42, .46, .46]); for (let j = 0; j < 4; j++) k.box(0, .42, -.2 + j * .13, 2.2, .03, .1, { b: 0, bottom: true }); })); }
  crew(k, 1, [[-.8, 10, 4], [.75, 8, 4], [2.4, 8, 4]]);
  // 第 855 章以后：断口边的观察平台
  k.at('台看', 0, DONE); { const a = PI / 2, d = lip(a, 1) + 3; k.m(M.Floor, [.55, .57, .58]); k.box(0, 0, d + 3, 16, .3, 7, { b: 0 }); k.m(M.Metal, STEEL); fence(k, [[-8, .3, d - .4], [8, .3, d - .4]]); for (const s of [-5, 0, 5]) k.lamp(s, 4.4, d + 4, { w: 2, d: .2, c: NEON, i: 8, r: 11 }); for (const s of [-4, 4]) person(k, s, d + 1.6, PI, 'stand', s > 0 ? 1 : 4, .3); }
}
/** 第 2 层：一号线站台、换乘厅 */
function line1(k: Kit) {
  shellOf(k, 2); stem(k, FY[1], FY[1] - .3, FY[1] + RISE, '柄'); growth(k, 2, 12, 2.4); mess(k, 2, 150); wreck(k, 2);
  sides(k, i => { for (const s of [-1, 1]) { plant(k, s * 27, 24, (i + (s > 0 ? 1 : 0)) % 4); plant(k, s * 78, 54, (i + 2) % 4); } });
  crew(k, 2, [[-.75, 8, 4], [2.3, 8, 4]]);
}
/** 第 3 层：二号线站台，企业留下的探测桩 */
function line2(k: Kit) {
  shellOf(k, 3); stem(k, FY[2], FY[2] - .3, FY[2] + RISE, '柄'); growth(k, 3, 12, 2.6); mess(k, 3, 160); wreck(k, 3); sides(k, i => { for (const s of [-1, 1]) { plant(k, s * 27, 24, (i + (s > 0 ? 3 : 1)) % 4); plant(k, s * 78, 54, i % 4); } });
  // 企业留下的：一圈白色探测桩、断掉的无人机、烧焦的地
  k.at('企', 0, WILD); for (let i = 0; i < 9; i++) { const a = 2.45 + (i - 4) * .055, d = lip(a, 3) + 9 + 3 * cos(i * 2.1); k.inst('探测桩', cos(a) * d, 0, sin(a) * d, i, () => { k.m(M.Metal, [.78, .8, .82]); for (let e = 0; e < 3; e++) k.pipe([[0, .9, 0], [cos(e * 2.09) * .7, 0, sin(e * 2.09) * .7]], .03, 5); k.cyl(0, .8, 0, .12, 1.3, { n: 14 }); k.cyl(0, 2.1, 0, .2, .14, { n: 14, bottom: true }); k.m(M.Plain, [.4, .75, 1], .9); k.cyl(0, 1.94, 0, .125, .05, { n: 14 }); }); k.shine(cos(a) * d, 2, sin(a) * d, [.45, .75, 1], 5, 6); } k.m(M.Dirt, [.07, .065, .06]); for (let i = 0; i < 5; i++) { const a = 2.45 + (i - 2) * .09, d = lip(a, 3) + 3.4; k.dome(cos(a) * d, -.14, sin(a) * d, 3 + i % 3, .2, 2.4, 16, 3); }
  crew(k, 3, [[.72, 8, 4], [-2.3, 8, 4]]);
}
/** 坑底小丘的高度：外观里也按这个样子 */
const mound = (x: number, z: number) => { const a = atan2(z, x), t = min(1, hypot(x, z) / (pitR(a) - 6)); return 1.5 + 9 * (1 - t) + 2.4 * noise2(x / 14, z / 14, 76) - 4 * smooth(.86, 1, t); };
/** 第 4 层：三号线站台、泡水的轨道、坑底的小丘 */
function line3(k: Kit) {
  shellOf(k, 4); stem(k, FY[3], FY[3] - 1.6, FY[3] + RISE, '柄'); growth(k, 4, 9, 2.4); mess(k, 4, 130); wreck(k, 4); const r = rng(44);
  k.at('丘'); const n = 160, m = 34, P: V3[][] = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, d = (pitR(a) - 5) * j / m, x = cos(a) * d, z = sin(a) * d; return [x, mound(x, z) + .5 * noise2(x / 3, z / 3, 77), z]; })); k.live(15, () => { k.m(M.Flesh); k.grid(P, { close: true, crease: 80, dye: (j, i) => { const [x, y, z] = P[j][i], q = noise2(x / 5, z / 5, 78); return [...mx(mx(DARK, RED, .35 + .4 * q), SCAR, .5 * smooth(.1, .6, noise2(x / 11, z / 11, 79)) + .02 * y), .75 + .2 * q]; } }); });
  // 塌下来的楼板、轿车、断梁
  k.at('塌'); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 60 + r() * 26, x = cos(a) * d, z = sin(a) * d, w = 3 + r() * 5, l = 3 + r() * 6; k.pose([x, mound(x, z) + .5, z], [(r() - .5) * 1.1, r() * 3, (r() - .5) * 1.1], () => k.inst(`塌板${i % 5}`, 0, 0, 0, 0, () => { k.m(M.Concrete, mx(RAW, GRIME, .3)); k.box(0, 0, 0, w, .8, l, { bottom: true, b: 0 }); k.m(M.Tile, [.5, .49, .45]); k.floor(0, 0, w - .1, l - .1, .81); k.m(M.Rust, [.4, .3, .22]); for (let e = 0; e < 7; e++) k.sweep([[-w / 2 + (e + .5) * w / 7, .4, l / 2], [-w / 2 + (e + .5) * w / 7, .5, l / 2 + .7], [-w / 2 + (e + .5) * w / 7 + .2, .1, l / 2 + 1.2]], .02, 4); })); } for (let i = 0; i < 90; i++) { const a = r() * TAU, d = 30 + r() * 52, x = cos(a) * d, z = sin(a) * d; waste(k, i, x, mound(x, z) + .3, z, .5 + r() ** 2 * 2.2, r() - .5); }
  k.at('菌', 0, WILD); for (let i = 0; i < 70; i++) { const a = r() * TAU, d = (i % 2 ? 60 : 8) + r() * (i % 2 ? 22 : 14), x = cos(a) * d, z = sin(a) * d; if (i % 3) clump(k, x, mound(x, z) + .1, z, .8 + r() * 2.4, r); else pods(k, i, x, mound(x, z) + .2, z, 1 + r() * 2); } for (let i = 0; i < 16; i++) { const a = r() * TAU, d = 62 + r() * 16, x = cos(a) * d, z = sin(a) * d; feeler(k, i, [x, mound(x, z), z], [r() - .5, 1, r() - .5], .5 + r() * .6); }
  // 积水：只在轨道槽和低处
  sides(k, i => { if (!rail(4, i)) return; k.at('水'); for (const s of [-1, 1]) { k.m(M.Plain, [.07, .1, .1]); k.live(8, () => k.floor(s * TZ, (96 + W) / 2, 5.6, W - 96, .3, true, 3), .3); } for (const s of [-1, 1]) { k.at('间'); plant(k, s * 27, 24, 2); plant(k, s * 78, 54, 1 + (s > 0 ? 1 : 0)); } }); sides(k, i => { if (!rail(4, i)) for (const s of [-1, 1]) { plant(k, s * 21, 34, 2); plant(k, s * 78, 54, 3); } });
  crew(k, 4, [[.8, 8, 4], [-.75, 8, 4]]);
}
/** 第 5 层：坑底下面的菌室 */
const ROOF = 29.5, cave = (r: number) => ROOF - 11 * smooth(24, 52, r);
function den(k: Kit) {
  const r = rng(55), y0 = FY[4]; k.at('岩'); rock(k, -4, FY[3] - SLAB - 1.2 - y0, EDGE, { cave: [[0, 0], [12, .1], [26, .3], [40, 1.6], [49, 5], [54, 11], [52, 17], [44, 22], [33, 26], [20, 28.4], [8, ROOF], [0, ROOF + .3]] });
  // 七股菌根：从顶上穿下来，往外撑开，再分成几条
  const R: V3[][] = []; k.at('根'); k.live(15, () => { for (let i = 0; i < 7; i++) { const [x, , z, w] = strand(i, 0), a = atan2(z, x), P: V3[] = [[x * .98, 34, z * .98], [x, 26, z], [cos(a + .05) * 39, 17, sin(a + .05) * 39], [cos(a + .12) * 42, 8, sin(a + .12) * 42], [cos(a + .2) * 45, .5, sin(a + .2) * 45], [cos(a + .24) * 47, -2, sin(a + .24) * 47]]; R.push(P); cord(k, P, w * .72, 4.4, i + 700, { n: 22, step: 1.6, c: mx(RED, PALE, .16) });
    for (let e = 0; e < 5; e++) { const s = 1 + e % 3, p = P[s], b = a + (e - 2) * .33 + .1, d = e % 2 ? 16 + r() * 12 : 48; cord(k, [[p[0], p[1], p[2]], [cos(b) * mix(38, d, .4), p[1] * .55, sin(b) * mix(38, d, .4)], [cos(b + .1) * mix(38, d, .8), 2.4, sin(b + .1) * mix(38, d, .8)], [cos(b + .16) * d, .1, sin(b + .16) * d], [cos(b + .3) * (d + (e % 2 ? -7 : 3)), -.4, sin(b + .3) * (d + (e % 2 ? -7 : 3))]], 3.2 - e * .3, .5, i * 9 + e, { n: 13, step: 1.5 }); } } });
  // 中间的孢囊柱
  k.at('柱囊'); k.live(15, () => { k.m(M.Flesh); k.sweep(Array.from({ length: 15 }, (_, j) => [1.6 * sin(j * .7), -1 + j * 2.25, 1.6 * cos(j * .9)]), t => 4.4 - 2.2 * sin(t * PI) + .5 * sin(t * 26), 26, { smooth: 2, dye: (j, q) => { const g = .5 + .5 * sin(q / 26 * TAU * 6 + j * .3); return [...mx(mx(RED, DARK, .3), PALE, .3 * g), .6 + .4 * g]; } }); }); for (let i = 0; i < 90; i++) { const t = r(), y = 1.5 + t * 27, a = r() * TAU, q = 4.4 - 2.2 * sin((y + 1) / 31 * PI) - .3, x = cos(a) * q + 1.6 * sin((y + 1) / 2.25 * .7), z = sin(a) * q + 1.6 * cos((y + 1) / 2.25 * .9); k.pose([x, y, z], [0, -a, 0], () => k.pose([0, 0, 0], [0, 0, -1.25], () => pods(k, i, 0, 0, 0, 1 + r() * 1.7))); }
  // 地面：菌毯、黏液、孢囊、伞菌、被拖进来的东西
  k.at('菌'); { const n = 120, m = 26, Q: V3[][] = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, d = 50 * j / m, x = cos(a) * d, z = sin(a) * d; return [x, .5 + .7 * noise2(x / 6, z / 6, 91) + .25 * noise2(x / 1.9, z / 1.9, 92) + 4.2 * smooth(36, 50, d), z]; })); k.m(M.Flesh); k.grid(Q, { close: true, crease: 80, dye: (j, i) => { const h = Q[j][i][1]; return [...mx(DARK, SCAR, .3 + .4 * h), .7 + .2 * min(1, h)]; } }); }
  for (const [x, z, a, b] of [[16, 14, 9, 6], [-17, 9, 7, 8], [6, -18, 10, 5], [-24, -14, 6, 5]]) pool(k, x, .8, z, a, b, x); for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 11 + r() * 34, x = cos(a) * d, z = sin(a) * d; if (i % 2) pods(k, i, x, .5, z, .9 + r() * 2.2); else clump(k, x, .5, z, .7 + r() * 1.6, r); }
  for (let i = 0; i < 60; i++) { const a = r() * TAU, d = 7 + r() * 34, y = cave(d) - .4, L = 3 + r() ** 2 * 15; cord(k, [[cos(a) * d, y, sin(a) * d], [cos(a) * d + sin(i) * .6, y - L * .5, sin(a) * d + cos(i) * .6], [cos(a) * d + sin(i * 2), y - L, sin(a) * d]], .14 + r() * .3, .03, i + 40, { n: 7, step: 1.4 }); } for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 38 + r() * 8; feeler(k, i, [cos(a) * d, 1 + r() * 5, sin(a) * d], [-cos(a), .5, -sin(a)], .6 + r() * .6); }
  k.at('车'); k.pose([-27, 1.2, -24], [.16, .8, .22], () => car(k, 1, 1)); k.at('塌'); for (let i = 0; i < 40; i++) { const a = r() * TAU, d = 14 + r() * 32; waste(k, i, cos(a) * d, .7, sin(a) * d, .6 + r() ** 2 * 2, r() - .5); }
  // 清理以后：从坑底打下来的竖井和灯
  k.at('工', 0, SAFE); T.ladder(k, 26, .6, 25, -8, PI / 2); for (const [x, z] of [[24, -4], [-14, 24], [-20, -16], [14, 26]]) flood(k, x, z, atan2(-x, -z), .7, 70, NEON); k.at('工', 0, WORK); for (const [x, z] of [[20, -8], [22, 2], [-12, 20]]) person(k, x, z, atan2(-x, -z), 'stand', 0, .8); void shroom; void DARK;
}
const DRAW = [hall, line1, line2, line3, den];
export function plan(level: number, state = 630): Kit { const k = new Kit('Y' + level, 655 + level * 17); k.state = state; k.apart = [...HUB.hidden, ...HUB.tall]; DRAW[level - 1](k); return k; }
export function build(level: number): { chunks: Chunk[]; baked: Baked[] } { const rs = HUB.regions.filter(r => r.level === level), ks = lits(LEVELS[level - 1]).map(([, c]) => plan(level, c)); return { chunks: ks[0].finish(rs), baked: ks.flatMap(k => rs.map(r => bake(r, k.lights, k.occ, k.glow))) }; }
void LIVE;
