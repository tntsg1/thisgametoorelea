// 理想城的航线。全部 56 层算完要四十多秒，平时只查六分之一（主轴、环线、干道都有）；FULL=1 查全部。
import assert from 'node:assert/strict';
import test from 'node:test';
import { DECK, edge } from '../../src/scenes/city/sites/lixiang/plan.ts';
import { DT, Kind, LAYERS, PARTS, SEATS, blocks, clocks, fleet, rail, routes, where, type Route } from '../../src/scenes/lixiang/routes.ts';

const FULL = !!process.env.FULL, B = blocks(), pick = FULL ? LAYERS.map((_, k) => k) : LAYERS.map((_, k) => k).filter(k => k % PARTS === 0), R: Route[] = FULL ? Array.from({ length: PARTS }, (_, p) => routes(B, p)).reduce<Route[]>((a, g, p) => { g.forEach((r, i) => { a[i * PARTS + p] = r; }); return a; }, []) : routes(B, 0), K = rail(B);
test('航线不穿楼：逐点和周围的楼、连廊、地标比，四周再留 4 米', t => {
  let n = 0; const bad: string[] = []; R.forEach((r, i) => { const l = LAYERS[pick[i]]; assert.equal(r.id, l.way); assert.ok(r.L > 3000, `${r.id} 只有 ${r.L} 米`); for (let k = 0; k < r.n; k++) { const x = r.p[k * 3], y = r.p[k * 3 + 1], z = r.p[k * 3 + 2]; n++; assert.ok(edge(x, z) < -100, `${r.id} 出城了`); assert.ok(Math.abs(y - DECK - l.h) < 36, `${r.id} 高度 ${y - DECK}`); if (B.hit(x, z, y, 4, 2.5)) bad.push(`${r.id} ${l.h} 米 (${x | 0},${z | 0})`); } });
  t.diagnostic(`${R.length} 条、${n} 个点`); assert.deepEqual(bad.slice(0, 9), []);
});
test('路线首尾相接、没有急转：相邻两点间的速度和加速度都有限', () => {
  for (const [i, r] of R.entries()) for (let k = 0; k < r.n; k++) { const q = (j: number, c: number) => r.p[(k + j) % r.n * 3 + c], v = Math.hypot(q(1, 0) - q(0, 0), q(1, 2) - q(0, 2)) / DT, a = Math.hypot(q(0, 0) - 2 * q(1, 0) + q(2, 0), q(0, 2) - 2 * q(1, 2) + q(2, 2)) / DT ** 2; assert.ok(v < LAYERS[pick[i]].v + 1, `${r.id} 第 ${k} 点 ${v.toFixed(0)} 米/秒`); assert.ok(a < 28 /* 半径约 30 米的弯，看不出抖动 */, `${r.id} 第 ${k} 点 加速度 ${a.toFixed(0)}`); }
});
test('同一条路线上不会追尾；两个方向的车道都有；位置和路线点对得上', () => {
  // 没算的层用已经算好的顶替，只为把车排满
  const F = fleet(LAYERS.map((_, k) => R[pick.indexOf(k)] ?? R[k % R.length]), K), T0 = clocks(F, 0), by = new Map<string, number[]>(), way = [0, 0]; let low = 0; for (let i = 0; i < F.n; i++) if (F.seats[i * SEATS + 6] === Kind.Glide) low++; assert.ok(F.n - low > 5000 && F.n - low < 40000, `天上 ${F.n - low} 辆`); assert.ok(low > 5000 && low < 15000, `地面 ${low} 辆`);
  for (let i = 0; i < F.n; i++) { const q = F.seats.subarray(i * SEATS, (i + 1) * SEATS); if (q[6] === Kind.Train) continue; const id = [q[0], q[1], q[6]].join(), L = by.get(id); if (L) L.push(q[2]); else by.set(id, [q[2]]); way[F.path[(q[0] + Math.floor(q[2])) * 4 + 3]]++; const p = where(F, i, T0), o = (q[0] + Math.floor(q[2])) * 4; assert.ok(Math.hypot(p[0] - F.path[o], p[2] - F.path[o + 2]) < 40, '离路线点太远'); }
  for (const [id, L] of by) { L.sort((a, b) => a - b); for (let i = 1; i < L.length; i++) assert.ok(L[i] - L[i - 1] > .1, `${id} 只隔 ${L[i] - L[i - 1]}`); } assert.ok(way[0] > F.n * .3 && way[1] > F.n * .3, way.join());
});
test('列车：轨道不穿楼；每节车厢隔得一样远，走多久都不会拉开或挤到一起', () => {
  for (let i = 0; i < K.n; i++) assert.ok(!B.hit(K.p[i * 3], K.p[i * 3 + 2], K.p[i * 3 + 1] + 1, 3, 3), `第 ${i} 点碰到楼`); assert.ok(K.stuck === 0);
  const F = fleet(LAYERS.map((_, k) => R[k % R.length]), K), T: number[] = []; for (let i = 0; i < F.n; i++) if (F.seats[i * SEATS + 6] === Kind.Train) T.push(i); assert.ok(T.length > 200, String(T.length));
  for (const t of [0, 777.7, 54321]) { const at = clocks(F, t); for (const i of T) { if (F.seats[i * SEATS + 7] === 0) continue; const a = where(F, i, at), b = where(F, i - 1, at), d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); assert.ok(d > 16 && d < 19.2, `${t} 秒 ${i} 相距 ${d.toFixed(1)}`); } }
  // 相邻两列之间留得开
  for (const t of [0, 3000]) { const at = clocks(F, t), S = Array.from(at).slice(F.laps.length).sort((a, b) => a - b); for (let i = 1; i < S.length; i++) assert.ok((S[i] - S[i - 1]) * 8 > 400, `${t} 秒两列相距 ${((S[i] - S[i - 1]) * 8).toFixed(0)} 米`); }
});
