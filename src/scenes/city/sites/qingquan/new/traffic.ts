// 新城里来往的车：每个街区外圈九层车道、绿谷上空的主干、空中城带上的磁悬浮列车和穿行的无人机。按三公里见方分片，远处的片少画几辆。密度和车速是推测。
import { rng } from '../../../../../shared/noise.ts';
import { DT, PW, SEATS, type Fleet } from '../../../../lixiang/routes.ts';
import type { P } from '../../../poly.ts';
import { town } from '../../../town.ts';
import { CENTER } from '../../../plan.ts';
import { LEVELS, lanePt, levelY, loop } from './lane.ts';
import { ARMS, HUB, SKY } from './plan.ts';
import { belt, timed, vein, type V3 } from './route.ts';
import { inside } from '../../../poly.ts';

/** 分片边长 */ const TILE = 3000;
/** 楼间车道的车距（米）；下面四层慢，上面五层快 */ export const GAP = 190, PACE = [27, 46], CUT = 4;
export function skyfleet(ch: number): Fleet {
  const T = town('qingquan', ch).at(ch), path: number[] = [], laps: number[] = [], lapOf = new Map<number, number>(), tiles = new Map<string, number[][]>(), r = rng(4417), paint = () => 7 * Math.floor(r() * 500) + (r() < .84 ? Math.floor(r() * 4) : 4 + Math.floor(r() * 3));
  const lap = (n: number) => { let k = lapOf.get(n); if (k === undefined) { k = laps.push(n) - 1; lapOf.set(n, k); } return k; }, line = (p: V3[], way?: number) => { const a = path.length / 4, n = p.length; p.forEach((q, i) => { const o = p[(i + 1) % n], x = o[0] - q[0], z = o[2] - q[2]; path.push(q[0], q[1], q[2], way ?? (Math.abs(x) > Math.abs(z) ? x > 0 ? 1 : 0 : z > 0 ? 1 : 0)); }); return [a, n, lap(n)]; }, put = (id: string, q: number[]) => { let o = tiles.get(id); if (!o) tiles.set(id, o = []); o.push(q); };
  // 街区外圈
  for (const c of T.cells()) { if (!T.mono(c) || Math.hypot(c.c[0] - CENTER[0], c.c[1] - CENTER[1]) < HUB) continue; const poly = c.poly.p as P[], q = loop(poly, c.i), n = q.length / 2, base = T.y(c.c[0], c.c[1]) + .1, p: V3[] = Array.from({ length: n }, (_, i) => [q[i * 2], base, q[i * 2 + 1]]), id = `${Math.floor(c.c[0] / TILE)},${Math.floor(c.c[1] / TILE)}`, len = p.reduce((s, a, i) => s + Math.hypot(p[(i + 1) % n][0] - a[0], p[(i + 1) % n][2] - a[2]), 0), e = lanePt(q, 0), inn = inside(poly, e[0] - e[3] * 9, e[1] + e[2] * 9) ? 1 : -1;
    const L = PACE.map(v => line(timed(p, v, DT, 7, 8))); for (let k = 0; k < LEVELS; k++) { const [a, m, l] = L[k < CUT ? 0 : 1]; for (const s of [-2.6, 2.6]) { const K = Math.round(len / GAP); for (let i = 0; i < K; i++) put(id, [a, m, (i + r() * .8) / K * m, l, levelY(k), s, r() < .03 ? 1 : 4, paint()]); } }
    for (let i = 0; i < 12; i++) { const [a, m, l] = L[0]; put(id, [a, m, r() * m, l, levelY(Math.floor(r() * 7)) + 30 + r() * 16, inn * (9 + r() * 6), 2, Math.floor(r() * 4096)]); } }
  const g0 = T.y(CENTER[0], CENTER[1]);
  // 绿谷主干：每股两条车道
  for (let i = 0; i < ARMS; i++) for (let j = 0; j < 3; j++) { const p = vein(i, j).map(q => [q[0], q[1] + g0 + .1, q[2]] as V3), t = timed(p, 62, DT, 8), [a, n, l] = line(t); for (const s of [-5.5, 5.5]) { const K = Math.round(n * DT * 58 / 95); for (let k = 0; k < K; k++) put('v' + i, [a, n, (k + r() * .8) / K * n, l, 0, s, r() < .06 ? 1 : 4, paint()]); } }
  // 空中城带：两个方向各十几列磁悬浮列车
  { const B = belt(), V = 105, n = Math.round(B.len / (V * DT)); for (const e of [1, -1]) { const [a, m, l] = line(Array.from({ length: n }, (_, k): V3 => { const q = B.at(e * k / n * B.len); return [q[0], g0 + SKY + 1.1, q[1]]; }), 1), K = 14; for (let k = 0; k < K; k++) { const s = (k + r() * .4) / K * m; for (let c = 0; c < 6; c++) put('belt', [a, m, (s - c * 18.4 / (B.len / m) + m) % m, l, 0, 6.5, 3, c]); } } }
  while (path.length / 4 % PW) path.push(0, 0, 0, 0);
  // 一片一片排好；片里打乱次序，只画前面一部分时疏密还是匀的。列车不能拆开
  const seats: number[] = [], groups: NonNullable<Fleet['groups']> = []; for (const [id, o] of tiles) { if (id !== 'belt') for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } const a = seats.length / SEATS; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const seen = new Set<number>(); for (const q of o) { seats.push(...q); if (seen.has(q[0])) continue; seen.add(q[0]); for (let k = q[0]; k < q[0] + q[1]; k++) { x0 = Math.min(x0, path[k * 4]); x1 = Math.max(x1, path[k * 4]); z0 = Math.min(z0, path[k * 4 + 2]); z1 = Math.max(z1, path[k * 4 + 2]); } } groups.push({ a, n: o.length, x: (x0 + x1) / 2, y: g0 + 300, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 + 400, whole: id === 'belt' }); }
  return { path: new Float32Array(path), seats: new Float32Array(seats), n: seats.length / SEATS, laps, groups, rail: { a: 0, n: 0, clock: new Float32Array(1), feet: new Uint8Array(0), late: [] } };
}
