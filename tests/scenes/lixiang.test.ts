import assert from 'node:assert/strict';
import test from 'node:test';
import { site } from '../../src/shared/geo.ts';
import type { Bld } from '../../src/scenes/city/city.ts';
import { build } from '../../src/scenes/city/mass.ts';
import { Mesh, unpack } from '../../src/scenes/city/mesh.ts';
import { ROADS } from '../../src/scenes/city/sites/lixiang/marks/ring.ts';
import { DECK, LOT, RAIL_Y, SKY_Y, STELES, edge, skyD } from '../../src/scenes/city/sites/lixiang/plan.ts';
import { half, stele } from '../../src/scenes/city/sites/lixiang/marks/stele.ts';
import { bbox, distLine, sdPoly } from '../../src/scenes/city/poly.ts';
import { town } from '../../src/scenes/city/town.ts';
import { F, KEY, STRIDE, holo, spot, upTo } from '../../src/scenes/lixiang/holo.ts';

const T = town('lixiang'), H = holo(), at = (k: number) => Array.from(H.d.subarray(k * STRIDE, (k + 1) * STRIDE));
/** 屏上一点：u 从左 -1 到右 1，v 从底 0 到顶 1，o 往外多少米。和着色器同一算法 */
function on(q: number[], u: number, v: number, o = 0): [number, number, number] { const l = Math.hypot(q[0], 6371000, q[2]), U = [q[0] / l, 6371000 / l, q[2] / l], ry = -(q[3] * U[0] + q[4] * U[2]), w = u * (q[5] + (q[6] - q[5]) * v) + q[9] * v, n = q[8] * v + o, y = q[7] * v; return [q[0] + U[0] * y + q[3] * w - q[4] * n, q[1] + U[1] * y + ry * w, q[2] + U[2] * y + q[4] * w + q[3] * n]; }

test('约一成大楼有大屏，每块都大，露台上另有少量小屏', () => {
  assert.ok(H.big / H.spires > .07 && H.big / H.spires < .14, `大屏 ${H.big} / ${H.spires} 栋`); const n = Array(5).fill(0); for (let k = 0; k < H.n; k++) n[at(k)[10]]++; for (const v of n.slice(0, 4)) assert.ok(v > 100, n.join()); assert.ok(n[4] <= 1); for (let k = 0; k < H.n; k++) { const q = at(k); if (q[10] !== F.Shop) assert.ok(Math.sqrt((q[5] + q[6]) * q[7]) > 28, q.map(v => v.toFixed(1)).join()); }
  for (let k = 0; k < H.n * STRIDE; k++) assert.ok(Number.isFinite(H.d[k])); for (let k = 0; k < H.n; k++) { const q = at(k); assert.ok(q[7] > 2 && q[5] > .5 && q[6] > .5 && q[14] > -DECK, q.map(v => v.toFixed(1)).join()); }
});
test('按大小排序，离得远时只取前一段', () => { let p = 1e9; for (let k = 0; k < H.n; k += 97) { const q = at(k), s = Math.sqrt((q[5] + q[6]) * q[7]); assert.ok(s <= p + .01); p = s; } const n = upTo(H.d, 30); assert.ok(n > 1000 && n < H.n / 2, String(n)); });
test('屏不插进墙里，也不悬空：和城市引擎画出来的楼比对', () => {
  const [x0, z0, x1, z1] = T.def.bounds, box = { x0, z0, x1, z1 }, f = site(KEY), grid = new Map<string, Bld[]>(), gk = (x: number, z: number) => `${Math.floor(x / 100)},${Math.floor(z / 100)}`, blds: Bld[] = [];
  for (const c of T.cells()) if (edge(...c.c) < 0) for (const b of T.scan(c, box, false)) blds.push(b); for (const p of T.s.places) for (const b of p.era(500).blds) blds.push(b); for (const b of blds) { const k = gk(b.x, b.z), L = grid.get(k); if (L) L.push(b); else grid.set(k, [b]); }
  /** 线段 a→b 碰不碰得到三角形，返回碰到的位置 0–1 */
  const cast = (P: Float32Array, I: ArrayLike<number>, o: number[], a: number[], b: number[]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = [a[0] - o[0], a[1] - o[1], a[2] - o[2]]; let best = 9; for (let t = 0; t < I.length; t += 3) { const i = I[t] * 3, j = I[t + 1] * 3, k = I[t + 2] * 3, e1x = P[j] - P[i], e1y = P[j + 1] - P[i + 1], e1z = P[j + 2] - P[i + 2], e2x = P[k] - P[i], e2y = P[k + 1] - P[i + 1], e2z = P[k + 2] - P[i + 2], hx = d[1] * e2z - d[2] * e2y, hy = d[2] * e2x - d[0] * e2z, hz = d[0] * e2y - d[1] * e2x, det = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(det) < 1e-9) continue; const sx = s[0] - P[i], sy = s[1] - P[i + 1], sz = s[2] - P[i + 2], u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue; const w = (e2x * qx + e2y * qy + e2z * qz) / det; if (w >= 0 && w <= 1 && w < best) best = w; } return best; };
  const W = f.toWorld(0, DECK, 0), B = f.basis(0, 0), loc = (c: number[]) => f.toLocal([0, 1, 2].map(i => W[i] + c[0] * B[i] + c[1] * B[i + 3] + c[2] * B[i + 6])); let seen = 0, rays = 0, bad = 0, loose = 0, worst = 0; const why: string[] = [];
  for (let k = 0; k < H.n; k += 19) {
    const q = at(k), g = loc(on(q, 0, .5)), gx = Math.floor(g[0] / 100), gz = Math.floor(g[2] / 100), R = Math.max(q[5], q[6]) + 8, near: { P: Float32Array; I: ArrayLike<number>; o: number[] }[] = [];
    for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const b of grid.get(`${gx + i},${gz + j}`) ?? []) { if (Math.hypot(b.x - g[0], b.z - g[2]) > Math.hypot(b.a, b.b) + R) continue; const y0 = b.y ?? T.y(b.x, b.z); if (y0 + b.h < g[1] - q[7]) continue; const m = new Mesh(b.x, b.z, y0); build(m, b, y0, 3); const s = m.outline(); m.free(); near.push({ P: unpack(s).pos, I: s.idx, o: spot(b.x, y0, b.z) }); }
    let hit = 0, off = 0, n = 0; for (const u of [-.9, -.45, 0, .45, .9]) for (const v of [.06, .35, .65, .94]) {
      n++; /* 绕楼、转角的屏两头伸出墙角三米，只看墙面以内 */ const e = q[13] > 0 ? 1 - 3.3 / Math.min(q[5], q[6]) : 1, a = on(q, u * e, v), b = on(q, u * e, v, 4), c = on(q, u * e, v, -9); if (near.some(m => cast(m.P, m.I, m.o, a, b) < 1)) hit++; if (!near.some(m => cast(m.P, m.I, m.o, a, c) < 1)) off++; }
    seen++; rays += n; worst = Math.max(worst, hit / n); if (hit > 1) { bad++; if (why.length < 8) why.push(`第${k}块 版式${q[10]} 高${q[7].toFixed(0)} 宽${(q[5] * 2).toFixed(0)} 离地${q[14].toFixed(0)} 挡住${hit}/${n}`); } if (off > n * .3) { loose++; if (why.length < 8) why.push(`第${k}块 版式${q[10]} 高${q[7].toFixed(0)} 离地${q[14].toFixed(0)} 悬空${off}/${n}`); }
  }
  console.log(`看了 ${seen} 块、${rays} 个点：碰到楼的 ${bad}，悬空的 ${loose}`, why); assert.ok(bad / seen < .03, `${bad}/${seen} 插墙 ${why.join('；')}`); assert.ok(loose / seen < .02, `${loose}/${seen} 悬空 ${why.join('；')}`);
});
test('地标四周的街道都接上了环广场路，没有断头', () => {
  // 失败说明路网或地块变了：重新跑 node tools/loops.mjs，把表贴进 marks/ring.ts
  const U = T.at(630), loose: string[] = []; for (const [id, roads] of Object.entries(ROADS)) {
    const q = LOT[id], b = bbox(q), v = { x0: b.x0 - 90, z0: b.z0 - 90, x1: b.x1 + 90, z1: b.z1 + 90 }, all = [...U.cellsIn(v).flatMap(c => U.streets(c, v)), ...U.mainRoads(v)];
    for (const s of all) { const n = s.p.length - 1; for (const [e, f] of [[0, 1], [n, n - 1]]) { const [x, z] = s.p[e], d = sdPoly(q, x, z), l = Math.hypot(x - s.p[f][0], z - s.p[f][1]) || 1; if (d < 0 || d > 30) continue; const u = [x + (x - s.p[f][0]) / l * 2, z + (z - s.p[f][1]) / l * 2]; if (![...all.filter(o => o !== s), ...roads].some(o => distLine(o.p, u[0], u[1]) < o.hw + 1.5)) loose.push(`${id} ${x.toFixed(0)},${z.toFixed(0)}`); } }
  }
  assert.ok(loose.length <= 1, loose.join('；'));
});
test('巨碑：24 座，越往中间越高；连廊和普通楼不碰天街、轨道和碑身', () => {
  const mean = (k: string) => { const q = STELES.filter(v => k.includes(v[0][0])).map(v => v[3]); return q.reduce((a, b) => a + b, 0) / q.length; }; assert.equal(STELES.length, 24); assert.ok(mean('i') > mean('ew') + 300 && mean('ew') > mean('o') + 300);
  const S = STELES.map(([id]) => { const p = LOT['m' + id], c = [0, 1].map(k => p.reduce((v, q) => v + q[k], 0) / p.length), L = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); return { q: stele(id), c, u: [(p[1][0] - p[0][0]) / L, (p[1][1] - p[0][1]) / L] }; });
  const box = { x0: -6500, z0: -6500, x1: 10500, z1: 8000 }; for (const c of T.cellsIn(box)) {
    for (const l of T.links(c)) for (let k = 0; k <= 24; k++) { const f = k / 24, x = l.p[0] + (l.q[0] - l.p[0]) * f, z = l.p[1] + (l.q[1] - l.p[1]) * f, y = l.ya + (l.yb - l.ya) * f, d = skyD(x, z), n = `${x.toFixed()},${z.toFixed()} 高 ${y.toFixed()}`; assert.ok(!(d < 44 && y > SKY_Y - 40 && y < SKY_Y + 28), '连廊碰天街 ' + n); assert.ok(!(d < 18 && y > RAIL_Y - 10 && y < RAIL_Y + 14), '连廊碰轨道 ' + n);
      for (const m of S) { const X = x - m.c[0], Z = z - m.c[1]; if (Math.abs(X) + Math.abs(Z) > 400) continue; const [a, b] = half(m.q, y); assert.ok(Math.abs(X * m.u[0] + Z * m.u[1]) > a || Math.abs(-X * m.u[1] + Z * m.u[0]) > b, `连廊插进巨碑 ${m.q.id} ${n}`); } }
    for (const b of T.scan(c, box, false)) if (b.h > RAIL_Y - 12) assert.ok(skyD(b.x, b.z) > 18 + Math.min(b.a, b.b), `高楼挡住轨道 ${b.x.toFixed()},${b.z.toFixed()} 高 ${b.h.toFixed()}`); }
});
