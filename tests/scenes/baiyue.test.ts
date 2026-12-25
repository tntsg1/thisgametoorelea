// 百越城外：战前路基、拦网、淡水管道、沿海公路和果园农场
import test from 'node:test';
import assert from 'node:assert/strict';
import { AX, EDGE } from '../../src/scenes/land/by.plan.ts';
import { LANE, blocks, farmGround } from '../../src/scenes/land/by.farm.ts';
import { build } from '../../src/scenes/land/build.ts';
import { link, links, loose, lost } from '../../src/scenes/land/links.ts';
import { bits, part, spots, things } from '../../src/scenes/land/plan.ts';
import { overlays, patches } from '../../src/scenes/land/terrain.ts';

const L = links(), BY = L.filter(l => l.land === 'baiyue'), B = bits('baiyue');
/** 地面：拦网在六米深的水里，管道从五米高的岸上下到水里 */
const piece = (i: number, lod: 0 | 1 | 3, ch: number) => { const b = B[i], q = part(b.l, b.c), g = Float32Array.from(spots(q, b.a, b.b, lod), h => b.l.kind === 'net' ? h.s < 60 || h.s > b.l.len - 60 ? 1 : -6 : b.l.kind === 'pipe' ? 5 - h.s / 260 : h.y + Math.sin(h.s / 40) * .5); const { m } = build({ k: L.indexOf(b.l), c: b.c, a: b.a, b: b.b, lod, g, ch }), n = m.ni / 3, lf = (m.leaves?.ni ?? 0) / 3, o = m.ni ? m.done() : undefined; m.free(); m.leaves?.free(); return { n, lf, o }; };
test('630 章只有战前的路基，新修的东西各有自己的章号', () => {
  for (const l of BY) assert.ok(lost(l) ? l.from === 0 : l.from >= 684, `${l.id} ${l.from}`); assert.deepEqual(['by_net_st', 'by_net_yt', 'by_net_mt', 'by_pipe', 'by_rd_yh', 'by_farm'].map(id => link(id).from), [684, 733, 922, 691, 717, 717]);
  for (const l of BY.filter(lost)) { const t = things(l); assert.equal(t.stops.length, 0); assert.ok(part(l, 0).box.every(Number.isFinite)); } assert.ok(new Set(L.map(l => l.seed)).size === L.length);
});
test('农场的地块互不相碰，都在栅栏里，不压中间的土路；1026 起种上棉花', () => {
  const l = link('by_farm'); for (const ch of [717, 1026]) { const o = blocks(l, ch); assert.ok(o.length > 30); o.forEach((a, i) => { assert.ok(a.s0 > 4 && a.s1 < l.len - 4 && a.t0 > 12 && a.t1 < EDGE - 4 && a.s1 - a.s0 > 40 && (a.t1 < LANE - 2 || a.t0 > LANE + 2), `${i}`); o.forEach((b, j) => { if (j > i) assert.ok(a.s1 < b.s0 || b.s1 < a.s0 || a.t1 < b.t0 || b.t1 < a.t0); }); }); assert.equal(o.some(b => b.crop === 7), ch === 1026); assert.ok(o.some(b => b.crop === 4) && o.some(b => b.crop === 8)); }
  const at = (ch: number, s: number, t: number) => { const g = { h: 5, water: -Infinity, veg: 1, surf: 0, surfW: 0 }; farmGround(l, ch, s, t, g); return g; }, b = blocks(l, 717).find(b => b.crop === 4)!; assert.ok(at(717, (b.s0 + b.s1) / 2, (b.t0 + b.t1) / 2).veg < .05); assert.ok(at(717, 300, EDGE + 60).veg > .95);
  const p = patches.filter(e => e.id.startsWith('land:by_farm')); assert.ok(p.length === 1 && p[0].changesAt!.includes(717) && p[0].changesAt!.includes(1026)); assert.ok(p[0].bounds[2] - p[0].bounds[0] > 2 * AX); const g = { h: 5, water: -Infinity, veg: 1, surf: 0, surfW: 0 }; p[0].apply(0, 0, 630, g); assert.equal(g.veg, 1); assert.ok(overlays.some(e => e.id.startsWith('land:by_farm')));
});
test('面数和数值：拦网、管道、农场、长满树的路基', () => {
  const top: Record<string, number[]> = {}; B.forEach((b, i) => { if (!loose(b.l) && i % 37) return; for (const ch of b.l.turn ? [b.l.from, b.l.turn[0]] : [Math.max(630, b.l.from)]) for (const [k, lod] of ([0, 1, 3] as const).entries()) { if (!lod && !b.big) continue; const { n, lf, o } = piece(i, lod, ch), t = top[b.l.kind] ??= [0, 0, 0, 0]; t[k] = Math.max(t[k], n); t[3] = Math.max(t[3], lf); if (o) assert.ok(Number.isFinite(o.sx) && Number.isFinite(o.sy), `${b.l.id} ${b.a}`); } });
  console.log(JSON.stringify(top)); for (const [k, c] of Object.entries({ net: [900, 5000, 16000, 0], pipe: [1500, 9000, 26000, 0], farm: [3500, 16000, 60000, 30000], exp: [1500, 9000, 20000, 0], road: [1500, 9000, 20000, 0] })) top[k]?.forEach((v, i) => assert.ok(v <= c[i], `${k} 级别 ${i} 面数 ${v}`)); assert.ok(top.net[2] > 1000 && top.farm[2] > 10000 && top.farm[3] > 2000);
});
