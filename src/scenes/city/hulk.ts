// 把钢铁之心号在图鉴里的外形（gallery/models/ironheart.ts）换成城市的网格和材质，让地图、大场面和图鉴用同一份。在 Worker 里算。
// 图鉴坐标 x 左舷、y 上、z 艇首；这里 s 艇首、y 上、t 右舷，所以 s=z、t=−x，手性不变。
import { B, type Chunk } from '../../gallery/models/geo.ts';
import { TOL, bay, bridge, deckTop, hullSec, island, keel, mainGun, nacelle, prop5, prow, radar, stumpL, tail, wingL, type Q } from '../../gallery/models/ironheart.ts';
import CR from '../../../data/crests.json';
import { S, U } from '../../gallery/models/ironheart.ts';
import { hanzi } from './hanzi.ts';
import type { Mesh } from './mesh.ts';
import type { RGB } from './city.ts';
import { C as MC, mx } from './pal.ts';
import type { Layer, StyName } from './styles.ts';

type Look = [StyName, Layer, RGB, { wear?: number; soot?: number; lit?: number }?];
const SKIN = mx(MC.graphite, MC.alloy, .24, .86), BARE = mx(MC.alloy, MC.ceramic, .3, .9), RED = mx(MC.scarlet, MC.rust, .3, .9);
/** 图鉴材质名 → 城市材质 */
const LOOK: Record<string, Look> = {
  paint: ['hull', 'concrete', SKIN, { wear: .42, soot: .12 }], belt: ['metal', 'concrete', mx(MC.graphite, MC.alloy, .18, .92), { wear: .4, soot: .15 }], dark: ['metal', 'concrete', mx(MC.graphite, MC.asphalt, .3, .62), { wear: .35 }], steel: ['metal', 'concrete', mx(MC.alloy, MC.graphite, .35, .9), { wear: .4 }], black: ['plain', 'concrete', mx(MC.asphalt, MC.graphite, .2, .25), { wear: 0 }], soot: ['metal', 'concrete', mx(MC.asphalt, MC.graphite, .4, .5), { wear: .7, soot: .6 }],
  gold: ['metal', 'concrete', mx(MC.hazard, MC.canvas, .3, .85), { wear: .45 }], cu: ['metal', 'concrete', mx(MC.rust, MC.hazard, .35, 1.1), { wear: .25 }], fin: ['metal', 'concrete', mx(mx(MC.graphite, MC.rust, .3, 1), MC.alloy, .25, .95), { wear: .5, soot: .2 }], red: ['hull', 'concrete', RED, { wear: .5 }], white: ['metal', 'concrete', mx(MC.ceramic, MC.alloy, .2, .95), { wear: .2 }], deck: ['metal', 'asphalt', mx(MC.graphite, MC.asphalt, .35, .9), { wear: .7 }],
  union: ['plain', 'concrete', mx(MC.vaultBlue, MC.alloy, .25, 1.1), { wear: .4 }], rubber: ['plain', 'concrete', mx(MC.asphalt, MC.graphite, .3, .5), { wear: .1 }], rib: ['metal', 'rust', mx(MC.graphite, MC.rust, .35, .9), { wear: .8 }], liner: ['plain', 'concrete', mx(MC.graphite, MC.asphalt, .4, .6), { wear: .2 }], glass: ['plain', 'concrete', mx(MC.graphite, MC.vaultBlue, .22, .34), { wear: 0 }], lit: ['seam', 'concrete', [1, .78, .48], { lit: .55, soot: 1 }], tip: ['plain', 'plaster', mx(MC.hazard, MC.straw, .2, 1), { wear: .3 }],
};
/** 贴着艇身铺的材质：贴图坐标沿曲面走，接缝才不会断；背面看不到，不要 */ const WRAP = new Set(['paint', 'belt', 'red', 'gold', 'fin']);
const lin = (a: RGB | number[], k: readonly number[], e: number, second: number): RGB => { const q = a.map((v, i) => v * k[i]) as RGB, r = second > 0 ? q.map((v, i) => v + (RED[i] * k[i] - v) * second) as RGB : q; return e > 0 ? r.map((v, i) => v + (BARE[i] - v) * e) as RGB : r; };
/** 写进城市网格。at 把图鉴坐标搬到要画的位置；inHull 表示这一块是艇身 */
export function pour(m: Mesh, list: Chunk[], inHull: boolean) {
  for (const c of list) { const L = LOOK[c.mat] ?? LOOK.dark, n = c.pos.length / 3, wrap = inHull && WRAP.has(c.mat), key = new Uint32Array(n), P = c.pos, N = c.nor, seen = new Map<number, number[]>();
    const keep: number[] = []; for (let i = 0; i < c.idx.length; i += 3) { const a = c.idx[i]; if (wrap) { const x = P[a * 3], y = P[a * 3 + 1], r = Math.hypot(x, y) || 1, d = (N[a * 4] * x + N[a * 4 + 1] * y) / 32767 / r; if (d < -.55 && Math.hypot(x, y) > 9) { const b = c.idx[i + 1], e = c.idx[i + 2], f = (q: number) => (N[q * 4] * P[q * 3] + N[q * 4 + 1] * P[q * 3 + 1]) < 0; if (f(b) && f(e)) continue; } } keep.push(i); }
    const used = new Uint8Array(n); for (const i of keep) { used[c.idx[i]] = used[c.idx[i + 1]] = used[c.idx[i + 2]] = 1; }
    for (let i = 0; i < n; i++) { if (!used[i]) continue; const q = (v: number, k: number) => Math.round(Math.min(2, v / 32767.5) * k), j = i * 4, k = q(c.col[j], 10) | q(c.col[j + 1], 10) << 5 | q(c.col[j + 2], 10) << 10 | Math.round(c.aux[j] / 255 * 3) << 15 | (c.aux[j + 3] > 127 ? 1 : 0) << 17; key[i] = k; const s = seen.get(k); if (s) s.push(i); else seen.set(k, [i]); }
    const map = new Int32Array(n); for (const [k, V] of seen) { const col = [(k & 31) / 10, (k >> 5 & 31) / 10, (k >> 10 & 31) / 10], e = (k >> 15 & 3) / 3; m.mat(L[0], L[1], lin(L[2], col, e * .34, k >> 17 & 1), { seed: k * 7 & 255, ...L[3] });
      for (const i of V) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 4] / 32767, ny = N[i * 4 + 1] / 32767, nz = N[i * 4 + 2] / 32767, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); let u = z, v = y; if (wrap && Math.hypot(x, y) > 9 && az < .8) v = Math.atan2(y, Math.abs(x)) * 42; else if (az > ax && az > ay) u = x; else if (ay > ax) v = x; map[i] = m.v(z, y, -x, nz, ny, -nx, u, v, Math.max(.35, 1 - c.aux[i * 4 + 1] / 255 * .5) * (ny < -.5 ? .86 : 1)); } }
    for (const i of keep) m.tri(map[c.idx[i]], map[c.idx[i + 1]], map[c.idx[i + 2]]);
  }
}
/** 飞艇的各块。艇身在一块里；会动的、会断的单独成块：引擎短舱和桨的转轴在原点 */
export const SHIP = ['hull', 'bay', 'burnt', 'left', 'right', 'stump', 'nacelle', 'prop', 'tprop', 'radar', 'name', 'union'] as const;
export type ShipPart = typeof SHIP[number];
/** 每台引擎的转轴 [艇首方向, 高, 离中线]，桨在转轴前 PROP 米；尾部两台推进桨；雷达桅顶 */
export const AXIS = (i: number): [number, number, number] => { const t = 52 + i * 17.6; return [46 - (t - 44) * .345, 10.5 + (t - 44) * .068, t]; }, PROP = 11.6, TAIL: [number, number, number] = [-226, -6, 20], RADAR: [number, number, number] = [-76.4, 76.4, 24.6];
/** 四根烟道口 */ export const STACK: [number, number, number][] = [[-103, 69, 25.6], [-87.4, 62, 25.2], [-103, 69, -25.6], [-87.4, 62, -25.2]];
/** 某处艇身侧面离中线多远 */
const beam = (z: number, y: number): number => { let lo = -.02, hi = .2; for (let i = 0; i < 18; i++) { const v = (lo + hi) / 2; if (S(U(z), v)[1] < y) lo = v; else hi = v; } return Math.abs(S(U(z), lo)[0]); };
/** 两舷的艇名，字跟着艇身的弧度走 */
function title(m: Mesh, q: Q) {
  if (!q) return; const h = 8.6, step = 9.3; m.mat('plain', 'concrete', mx(MC.ceramic, MC.concrete, .3, .95), { wear: .5, soot: .2 });
  for (const e of [-1, 1]) [...'钢铁之心'].forEach((c, i) => { const s = 112 + e * (i - 1.5) * step, a = beam(s - 4, 12), b = beam(s + 4, 12), L = Math.hypot(8, b - a), back = m.sub(s, 12 - h / 2, e * ((a + b) / 2 + 1.05), 8 / L, e * (b - a) / L); hanzi(m, c, -h / 2 * e, 0, 0, h, { w: .02, flat: true, back: e < 0 }); back(); });
}
/** 垂尾上的联盟徽章，第 405 章起才有。位置是推测 */
function badge(m: Mesh, q: Q) {
  if (!q) return; const k = 17 / 24, O = (CR as Record<string, string[]>).union[0].split('M').filter(Boolean).map(c => c.replace('Z', '').split('L').map((p): [number, number] => { const [x, y] = p.trim().split(/[ ,]+/).map(Number); return [(x - 12) * k, (12 - y) * k]; }));
  /* 轮廓一圈套一圈：单数层是洞，双数层又是实的 */ const hit = ([x, y]: number[], p: number[][]) => p.reduce((c, a, i) => { const b = p[(i + 1) % p.length]; return a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false), over = O.map((p, i) => O.flatMap((o, j) => j !== i && hit(p[0], o) ? [j] : []));
  for (const e of [1, -1]) { const b = new B('heartbadge' + e); b.tol = TOL[q]; b.at([e * 2.2, 47, -209], [0, e * Math.PI / 2, 0], () => O.forEach((p, i) => { if (over[i].length % 2 === 0) b.m('union').prism(p, 0, .55, { b: 0, holes: O.filter((_, j) => over[j].length === over[i].length + 1 && over[j].includes(i)) }); })); pour(m, b.out(1e9).chunks, false); }
}
/** 画一块。q 是精度 0–3，见 ironheart.ts 的 Q */
export function hulk(m: Mesh, k: ShipPart, q: Q) {
  const run = (name: string, hull: boolean, f: (b: B) => void) => { const b = new B('heart' + name); b.tol = TOL[q]; f(b); pour(m, b.out(1e9).chunks, hull); }, flip = (b: B, f: () => void) => b.at([0, 0, 0], 0, f, [-1, 1, 1]);
  if (k === 'name') title(m, q); else if (k === 'union') badge(m, q);
  else if (k === 'hull') { const Z = [-250, -168, -84, 0, 84, 164, 248]; for (let i = 0; i < 6; i++) run('h' + i, true, b => hullSec(b, q, Z[i], Z[i + 1])); run('prow', true, b => prow(b, q)); run('rest', false, b => { keel(b, q); bridge(b, q); deckTop(b, q, true); mainGun(b, q); island(b, q, 1, false); island(b, q, -1, false); tail(b, q, false); }); }
  else run(k, false, b => { if (k === 'bay' || k === 'burnt') bay(b, q, k === 'burnt'); else if (k === 'left') wingL(b, q); else if (k === 'right') flip(b, () => wingL(b, q)); else if (k === 'stump') flip(b, () => stumpL(b, q)); else if (k === 'nacelle') nacelle(b, q); else if (k === 'prop') prop5(b, q); else if (k === 'tprop') b.at([0, 0, 0], [0, Math.PI, 0], () => prop5(b, q, 10)); else radar(b, q); });
}
