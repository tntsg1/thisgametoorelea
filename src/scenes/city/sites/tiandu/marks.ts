// 天都的两道内墙、墙上的城楼和墙脚的房子，西门长街两边的骑楼。里外三层长方形城墙和一条直街通到天宫（838）。
// 写到的：西门到皇宫是一条笔直的长街（838）；进城排队，街边摊子又多起来（841）；城破起火（832）；天宫砸下来，四周房子塌一圈（880）。
// 推测：内墙、中墙的位置、高矮和材料，城楼、马道、墙脚房子和骑楼的样子。
import { place, type Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { house, turret, type GateKind } from './gates.ts';
import { CLOTH, DARK, MARBLE, MC, PAVE3, PI, Pen, Site, TEAK, TILE, VERM, WALL2, WALLC, WASH, awning, banners, cos, goods, hash, jig, lampPost, max, min, mx, near2, person, porridge, rect, rickshaw, round, sin, tiled, trees, wagon, wood, type Era, type Mesh, type RGB } from './kit.ts';
import { GRID_X, GRID_Z, HUB, INNER, MIDDLE, OUTER, T, burntAt, quakeAt } from './plan.ts';

/** 城墙两边空地的半宽（护城的空地） */ const BAND = 32, GROUND: RGB = mx(MARBLE, PAVE3, .55, 1);
interface Ring { id: string; a: number; b: number; h: number; w: number; c: RGB; cap: RGB }
const RINGS: Ring[] = [{ id: 'mid', a: MIDDLE[0], b: MIDDLE[1], h: 9, w: 3.2, c: mx(WALLC, MARBLE, .2), cap: mx(MARBLE, PAVE3, .2) }, { id: 'in', a: INNER[0], b: INNER[1], h: 8, w: 3, c: mx(WALLC, MARBLE, .42), cap: MARBLE }];
const GATE: GateKind = { w: 18, d: 6, h: 13, arch: 3.6, n: 3, c: mx(WALLC, MARBLE, .5), top: 'hall' };
const stone = (m: Mesh, c: RGB, seed: number): Mesh => m.mat('plain', 'concrete_worn', c, { seed, wear: .45 });

/** 一段内墙，长 2l：石基、收分的墙身、马道、两道垛口。−t 朝外 */
function piece(p: Pen, l: number, k: Ring, seed: number): void {
  const m = p.f(), L = p.lod, { w, h } = k; stone(m, jig(k.c, .93 + seed % 5 * .025), seed);
  for (const f of [-1, 1]) m.quad([[-l, -1.5, f * w], [l, -1.5, f * w], [l, h, f * (w - .6)], [-l, h, f * (w - .6)]], [0, .1, f], [[0, 0], [l * 2, 0], [l * 2, h + 1.5], [0, h + 1.5]], .9);
  stone(m, k.cap, seed + 1); m.box(0, h - .2, 0, l, h + .05, w - .6); for (const f of [-1, 1]) m.box(0, h, f * (w - .85), l, h + .8, .25);
  if (L < 1) return; stone(m, jig(WALL2, 1.05), seed + 2); for (const f of [-1, 1]) m.box(0, 2.2, f * (w - .1), l, 2.5, .22, { bottom: true });
  if (L < 2) return; const n = max(1, round(l * 2 / 2.4)); stone(m, k.cap, seed + 3); for (let i = 0; i < n; i++) { const s = -l + (i + .5) * l * 2 / n; m.box(s, h + .8, -w + .85, l / n * .6, h + 1.6, .25); }
  stone(m, jig(k.c, 1.1), seed + 4); for (let i = 0; i < 3; i++) for (const f of [-1, 1]) m.box((i - 1) * l * .66, -1, f * (w - .2), .45, h - .7, .28);
  if (seed % 6 === 0) { /* 马道：靠里侧上墙的坡道 */ stone(m, WALLC, seed + 5); const N = 16; for (let i = 0; i < N; i++) m.box(-l + 1 + (i + .5) * .8, -1, w + .9, .4, (i + 1) * h / N, 1); }
}
/** 次街过墙的豁口：两座方墩 */
function piers(p: Pen, k: Ring, gap: number, seed: number): void {
  const m = p.f(), h = k.h + 2.6; for (const f of [-1, 1]) { stone(m, jig(k.c, 1.06), seed); m.box(f * (gap + 3), -1.5, 0, 3, h, k.w + 1.4); stone(m, k.cap, seed + 1); m.box(f * (gap + 3), h, 0, 3.4, h + .5, k.w + 1.8, { bottom: true }); tiled(m, f * (gap + 3), h + .5, 0, 3.4, k.w + 1.6, 1.8, TILE[0], { ev: .7, hip: 2, seed }); }
}
/** 靠着墙根搭的房子，t 朝外伸 */
function hut(p: Pen, a: number, seed: number): void {
  const m = p.f(), L = p.lod, h = 2.6 + seed % 3 * .5, b = 2.6; m.mat('plain', seed % 4 ? 'plaster' : 'brick', jig(seed % 4 ? WASH[seed % 6] : WALLC, .92), { seed, wear: .6 }); m.box(0, -.5, 0, a, h, b);
  if (L < 1) { m.mat('plain', 'roof_tile', TILE[seed % 5], { seed }); m.box(0, h, 0, a + .2, h + .6, b + .2); return; }
  tiled(m, 0, h, 0, a, b, 1.3, TILE[seed % 5], { ev: .4, seed }); if (L > 1) { m.mat('plain', 'concrete', DARK); for (const f of [-1, 1]) { m.box(-a * .4, 0, f * (b + .02), .55, 2, .03); m.box(a * .45, 1, f * (b + .02), .6, 2, .03); } }
}
const SIDES = (k: Ring): { x: number; z: number; g: number; len: number; ns: boolean }[] => [{ x: -k.a, z: -k.b, g: 0, len: k.a * 2, ns: true }, { x: k.a, z: -k.b, g: PI / 2, len: k.b * 2, ns: false }, { x: k.a, z: k.b, g: PI, len: k.a * 2, ns: true }, { x: -k.a, z: k.b, g: -PI / 2, len: k.b * 2, ns: false }];
function side(e: Era, ch: number, k: Ring, i: number): void {
  const S = new Site(e, HUB, 0), q = SIDES(k)[i], ux = cos(q.g), uz = sin(q.g), at = (d: number, t = 0): P => [q.x + ux * d - uz * t, q.z + uz * d + ux * t];
  /* 空地：比墙两边各宽三十米 */ S.area([at(q.ns ? -BAND : BAND, -BAND), at(q.len + (q.ns ? BAND : -BAND), -BAND), at(q.len + (q.ns ? BAND : -BAND), BAND), at(q.ns ? -BAND : BAND, BAND)], GROUND, .96);
  const mid = q.len / 2, open: [number, number][] = [[mid, 25]]; for (const v of q.ns ? GRID_X : GRID_Z) { const d = mid + v * (i < 2 ? 1 : -1); if (d > 30 && d < q.len - 30) open.push([d, 7]); }
  const gap = (d: number, m = 0): boolean => open.some(([o, r]) => Math.abs(d - o) < r + m);
  const marks = [0, q.len, ...open.map(o => o[0])].sort((a, b) => a - b), stops = [...open.flatMap(([o, r]) => [o - r, o + r]), 0, q.len].sort((a, b) => a - b);
  for (let j = 0; j < stops.length; j += 2) { const s0 = stops[j], s1 = stops[j + 1], n = max(1, round((s1 - s0) / 36)), l = (s1 - s0) / n / 2; for (let v = 0; v < n; v++) { const [x, z] = at(s0 + (v * 2 + 1) * l); S.put(x, z, q.g, l + 4, 0, p => piece(p, l + .1, k, i * 97 + j * 13 + v)); } }
  for (const [o, r] of open) { const [x, z] = at(o); if (o === mid) S.put(x, z, q.g - PI / 2, 26, 0, p => house(p, GATE, ch, true)); else S.put(x, z, q.g, 14, 0, p => piers(p, k, r - 1, i * 7 + Math.round(o))); }
  /* 城楼：两个豁口之间一座，四角各一座 */ for (let j = 0; j + 1 < marks.length; j++) { const a = marks[j], b = marks[j + 1]; if (b - a < 300) continue; const [x, z] = at((a + b) / 2); S.put(x, z, q.g, 12, 0, p => { const m = p.f(); stone(m, jig(k.c, 1.04), j); m.box(0, -1.5, -1.6, 9.5, k.h + .4, k.w + 2.4); turret(p, k.h + .4, 1.05, j * 5 + i); }); }
  if (q.ns) for (const d of [0, q.len]) { const [x, z] = at(d); S.put(x, z, q.g, 16, 0, p => { const m = p.f(); stone(m, jig(k.c, 1.04), 9); m.box(0, -1.5, 0, 8.5, k.h + 1.6, 8.5); turret(p, k.h + 1.6, 1.2, i * 31 + (d ? 1 : 0)); }); }
  /* 墙根的房子：里外两面，一簇一簇的 */ for (let d = 24, n = 0; d < q.len - 24; d += 13, n++) for (const f of [-1, 1]) { const h = hash(i * 17 + n, f * 3 + k.a); if (gap(d, 16) || hash(Math.floor(n / 6) + i * 7, f + k.b) < .35 || h < .12) continue; const [x, z] = at(d, f * (k.w + 3.4 + h)); S.put(x, z, q.g, 7, 2, p => hut(p, 4.4 + h * 1.6, 1000 + i * 131 + n * 3 + f)); }
  /* 外侧的行道树 */ trees(S, Array.from({ length: Math.floor(q.len / 19) }, (_, n): number => n * 19 + 10).filter(d => !gap(d, 8)).map((d, n): [number, number, number] => { const [x, z] = at(d, -(BAND - 7)); return [x, z, 7 + hash(n, i) * 4]; }), i * 53 + round(k.a));
  near2(e, () => { const war = ch >= T.fall && ch < T.open; for (let d = 60, n = 0; d < q.len; d += 140, n++) { if (gap(d, 10)) continue; const [x, z] = at(d, .4); S.put(x, z, q.g, 1, 2, p => person(p.at(0, 0, 0, true, k.h), { seed: n + i * 20, pose: n % 3 ? 'stand' : 'walk' })); } if (!war) for (let d = 30, n = 0; d < q.len - 30; d += 37, n++) { const [x, z] = at(d, (n % 2 ? 1 : -1) * (13 + hash(n, i) * 9)); if (n % 9 === 4) S.put(x, z, q.g, 3, 1, p => wagon(p, n + i)); else S.put(x, z, q.g + (n % 2) * PI + hash(n, 2), 1, 2, p => person(p, { seed: n * 3 + i, pose: n % 4 ? 'walk' : 'carry' })); } });
}
const polyOf = (k: Ring, i: number): P[] => { const [x, z] = HUB, B = BAND; return ([rect(-k.a - B, -k.b - B, k.a + B, -k.b + B), rect(k.a - B, -k.b + B, k.a + B, k.b - B), rect(-k.a - B, k.b - B, k.a + B, k.b + B), rect(-k.a - B, -k.b + B, -k.a + B, k.b - B)][i]).map(([s, t]): P => [x + s, z + t]); };

// ───────── 西门长街两边的骑楼 ─────────
/** 一间铺面，长 2a：下面是廊子，上面住人。s 沿街，t 往里（廊柱在 t = 0） */
function shop(p: Pen, a: number, seed: number, ruin: boolean): void {
  const m = p.f(), L = p.lod, wall = jig(WASH[[0, 1, 1, 2, 3, 0][seed % 6]], .96 + seed % 3 * .03), h = 8.2 + (seed % 7 === 0 ? 1.4 : 0), body = (): Mesh => m.mat('plain', seed % 5 === 2 ? 'brick' : 'plaster', seed % 5 === 2 ? jig(WALLC, 1.05) : wall, { seed, wear: .4 });
  if (ruin) { m.mat('plain', 'brick', jig(mx(MC.graphite, WALLC, .45), 1), { seed, wear: 1, soot: .5 }); for (let i = 0; i < 4; i++) m.box(-a + (i + .5) * a / 2, -.5, 7 + hash(seed, i) * 3, a / 4, .8 + hash(seed, i + 7) * 3.6, .5); m.box(a - .3, -.5, 7, .3, 2 + seed % 4, 4.5); if (L > 0) { m.mat('plain', 'gravel', jig(WALLC, .8), { seed }); for (let i = 0; i < 3; i++) m.box(-a * .6 + i * a * .6, -.3, 3.4 + hash(seed, i) * 3, 2, .4 + hash(i, seed), 1.8); } return; }
  body(); if (L > 1) m.box(0, -.5, 7.2, a, 4, 4.2); else m.box(0, -.5, 7.2, a, 4, 4.2, { top: false }); m.box(0, 3.9, 5.4, a, h, 6, { bottom: L > 1, top: false });
  if (L < 3) { m.mat('plain', 'roof_tile', TILE[2], { seed }); for (const f of [-1, 1]) m.quad([[-a, h, 5.4 + f * 6.5], [a, h, 5.4 + f * 6.5], [a, h + 2.6, 5.4], [-a, h + 2.6, 5.4]], [0, 1, f * .4], [[0, 0], [a * 2, 0], [a * 2, 6], [0, 6]]); m.mat('plain', 'concrete', DARK); m.box(0, 0, 2.96, a - .5, 3.2, .03); if (L < 2) { m.box(0, 5.2, -.62, a - .8, 6.8, .03); return; } } else tiled(m, 0, h, 5.4, a, 6, 2.6, TILE[2], { ev: .55, seed });
  /* 檐口的线脚、二层的窗 */ m.mat('plain', 'plaster', mx(MARBLE, wall, .4), { wear: .2 }); m.box(0, 3.9, -.68, a, 4.35, .14, { bottom: true }); m.box(0, h - .35, -.68, a, h, .14, { bottom: true });
  const n = max(2, round(a / 3)); for (let i = 0; i < n; i++) { const s = -a + (i + .5) * a * 2 / n; m.mat('plain', 'concrete', DARK); m.box(s, 5.2, -.62, .62, 7.1, .03); if (L > 2) { m.mat('plain', 'bark', seed % 3 ? TEAK : VERM, { wear: .4 }); for (const f of [-1, 1]) m.box(s + f * .86, 5.2, -.66, .2, 7.1, .05); m.box(s, 7.1, -.66, .9, 7.35, .1, { bottom: true }); } }
  /* 廊柱 */ body(); const N = max(2, round(a / 3)); for (let i = 0; i <= N; i++) { const s = -a + .28 + i * (a * 2 - .56) / N; m.box(s, -.3, -.3, .28, 3.9, .3); if (L > 1) { m.box(s, 3.2, -.3, .55, 3.9, .34, { bottom: true }); } }
  m.mat('plain', 'concrete', jig(DARK, 1.1)); m.box(0, 0, 2.96, a - .5, 3.2, .03); m.mat('plain', 'paving', PAVE3, { wear: .5 }); m.box(0, -.3, 1.2, a, .12, 1.8);
  if (L < 3) return; wood(m, TEAK, seed); m.box(-a * .45, 0, 2.2, 1.6, .9, .45); m.mat('plain', 'plaster', CLOTH[seed % 6], { wear: .3 }); m.box(a * .35, 2.5, -.34, 1.1, 3.6, .05, { bottom: true });
}
/** 长街被三条南北次街和两道墙分开 */ const RUNS: [number, number][] = [[-OUTER[0] + 42, -MIDDLE[0] - BAND], [-MIDDLE[0] + BAND, -INNER[0] - BAND], [-INNER[0] + BAND, -272]];
function street(e: Era, ch: number, from: number, to: number, run: number): void {
  const S = new Site(e, [HUB[0], HUB[1]], 0), war = ch >= T.siege && ch < T.open, cross = (x: number): boolean => GRID_X.some(v => Math.abs(x - v) < 8 + 8);
  S.area(rect(from, -21, to, 21), mx(PAVE3, MARBLE, .3), .9);
  for (const f of [-1, 1]) { const n = max(1, round((to - from) / 24)), w = (to - from) / n; for (let i = 0; i < n; i++) { const x = from + (i + .5) * w, seed = run * 1000 + i * 2 + (f > 0 ? 1 : 0); if (cross(x)) continue; const wx = HUB[0] + x, wz = HUB[1] + f * 24, hit = ch >= T.fall && ch < T.open + 10 && hash(seed, 3) < burntAt(wx, wz) * .8 || ch >= T.crash && ch < T.clear + 10 && hash(seed, 5) < quakeAt(wx, wz) ** 2; S.put(x, f * 18, f > 0 ? 0 : PI, w / 2 + 6, 0, p => shop(p, w / 2 - .3, seed, hit)); } }
  near2(e, () => { for (let x = from + 20, i = 0; x < to - 10; x += 34, i++) for (const f of [-1, 1]) { if (cross(x)) continue; if (i % 2 === 0) S.put(x, f * 15.6, PI / 2, 4, 1, p => banners(p, 11, ch, T.coup)); else S.put(x, f * 15.6, 0, 1, 1, p => lampPost(p, 5.5, !war)); if (war) continue; const s = x + 12 + hash(i, f + 5) * 8; if (i % 3 === 1) S.put(s, f * 13.4, f > 0 ? PI : 0, 3, 1, p => i % 6 === 1 ? porridge(p, i + run) : awning(p, { a: 1.8, b: 1.2, h: 2.2, seed: i * 3 + f + run, c: CLOTH[(i + run) % 6], what: 'goods' })); else S.put(s, f * 16.4, hash(i, 9) * 6, 1.4, 2, p => goods(p, i % 2 ? 'sack' : 'box', i)); }
    if (war) return; for (let x = from + 8, i = 0; x < to - 8; x += 9.5, i++) { const t = (i % 2 ? 1 : -1) * (3 + hash(i, run) * 9), east = t > 0; if (i % 11 === 3) S.put(x, t * .6, east ? 0 : PI, 3, 1, p => wagon(p, i + run)); else if (i % 7 === 2) S.put(x, t, east ? 0 : PI, 1.5, 1, p => rickshaw(p, i)); else S.put(x, t, (east ? 0 : PI) + hash(i, 4) * .5, 1, 2, p => person(p, { seed: i + run * 300, pose: i % 5 ? 'walk' : 'carry' })); } });
}
export const MARKS: Place[] = [
  ...RINGS.flatMap(k => [0, 1, 2, 3].map(i => place(`td:${k.id}wall${i}`, polyOf(k, i), [T.fall, T.coup, T.open], (ch, e) => side(e, ch, k, i)))),
  ...RUNS.map(([a, b], i) => place('td:long' + i, rect(a, -32, b, 32).map(([s, t]): P => [HUB[0] + s, HUB[1] + t]), [T.siege, T.fall, T.coup, T.open, T.open + 10, T.crash, T.clear, T.clear + 10], (ch, e) => street(e, ch, a, b, i))),
];
