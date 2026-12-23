import test from 'node:test';
import assert from 'node:assert/strict';
import { site } from '../../src/shared/geo.ts';
import { LINES, RAIL } from '../../src/scenes/city/plan.ts';
import { drawn, type Line } from '../../src/scenes/city/site.ts';
import { RAILS } from '../../src/scenes/city/sites/xizhou/plan.ts';
import { build } from '../../src/scenes/land/build.ts';
import { WAGONS, carLights, shuttle, vehicle } from '../../src/scenes/land/cars.ts';
import { link, links } from '../../src/scenes/land/links.ts';
import { bits, huts, part, spots, things } from '../../src/scenes/land/plan.ts';
import { overlays, patches } from '../../src/scenes/land/terrain.ts';

const off = (id: string, end: 0 | 1, key: string, p: readonly [number, number]) => { const l = link(id), i = end ? l.n - 1 : 0, q = site(key).fromLL(l.lon[i], l.lat[i]); return Math.hypot(q[0] - p[0], q[1] - p[1]); };
test('城际线路和城里的干线接得上', () => {
  const ends = (a: readonly Line[]) => a.filter(l => l.end).map(l => drawn(l).at(-1)!), q = ends([...LINES, ...RAIL]); assert.ok(q.length >= 10);
  for (const id of ['rail_n', 'exp_e', 'exp_w', 'exp_s', 'exp_c', 'exp_nw', 'exp_w2', 'exp_sw']) assert.ok(Math.min(...q.map(e => off(id, 0, 'qingquan:', e))) < 40, id);
  assert.ok(Math.min(...ends(RAILS).map(e => off('rail_n', 1, 'xizhou:', e))) < 40);
});
test('线路的里程、坡度、类型说得通', () => {
  for (const l of links()) { let far = 0, up = 0; for (let i = 0; i + 1 < l.n; i++) { const d = l.s[i + 1] - l.s[i]; assert.ok(d >= 0, l.id); far = Math.max(far, d); if (d > 5) up = Math.max(up, Math.abs(l.y[i + 1] - l.y[i]) / d); assert.ok(l.t[i] <= 2); } assert.ok(far < 460, `${l.id} 点太稀 ${far}`); if (l.kind !== 'power') assert.ok(up < (l.kind === 'rail' ? .035 : .16), `${l.id} 坡度 ${up}`); }
});
test('洞门埋深、桥跨、村落的房子', () => {
  let deep = 0, n = 0; for (const l of links()) { const t = things(l); for (const m of t.mouths) { n++; if (m.dep > 14 || m.dep < 5) deep++; } for (const r of t.runs) assert.ok(r.n >= 1 && (r.b - r.a) / r.n < 190, `${l.id} 跨距 ${(r.b - r.a) / r.n}`); for (const s of t.stops) if (s.kind === 'village') assert.ok(huts(l, s).length > 8); } assert.ok(deep / n < .12, `洞门埋得不对的有 ${deep}/${n}`);
});
test('线路小段的面数和数值', () => {
  const L = links(), B = bits(); for (const [lod, cap, step] of [[0, 1500, 23], [1, 9000, 53], [3, 20000, 53]] as const) for (let i = 0; i < B.length; i += step) { const b = B[i]; if (!lod && !b.big) continue; const q = part(b.l, b.c), g = Float32Array.from(spots(q, b.a, b.b, lod), h => h.y - (h.kind === 'pier' ? 15 : 0)), { m } = build({ k: L.indexOf(b.l), c: b.c, a: b.a, b: b.b, lod, g, ch: 900 }); assert.ok(m.ni / 3 <= cap, `${b.l.id}@${b.a | 0} 级别 ${lod} 面数 ${m.ni / 3}`); if (m.ni) { const o = m.done(); assert.ok(Number.isFinite(o.sx) && Number.isFinite(o.sy)); } m.free(); }
  for (const k of WAGONS) { const m = vehicle(k, 3); assert.ok(m.ni / 3 < 4000, k); m.free(); }
});
test('地面改动和贴图的编号不重复', () => { const s = new Set(patches.map(p => p.id)); assert.equal(s.size, patches.length); assert.equal(overlays.length + 1, patches.length); });
test('单线铁路上的列车不会迎面碰上，往返都有车', () => {
  const L = 128000, n = 4; let out = 0, back = 0; for (let w = 0; w < 7 * L; w += 370) { const a = Array.from({ length: n }, (_, i) => shuttle(i, n, L, w)).filter(e => !!e); for (const e of a) { assert.ok(e[0] >= 0 && e[0] <= L); if (e[1] > 0) out++; else back++; } assert.ok(new Set(a.map(e => e[1])).size <= 1, `走到 ${w} 时有对开的车`); const s = a.map(e => e[0]).sort((x, y) => x - y); for (let k = 1; k < s.length; k++) assert.ok(s[k] - s[k - 1] > 5000); }
  assert.ok(out > 100 && Math.abs(out - back) < out * .05);
});
test('机车大灯只照前方', () => { const q = carLights('loco')!, d = (k: number) => q.o[k >> 2] >>> (k & 3) * 8 & 255; assert.ok(d(0) > 200 && d(1) > 200 && d(31) > 200); for (let k = 6; k < 27; k++) assert.equal(d(k), 0); assert.equal(carLights('coal'), undefined); });
