// 百越城外：战前路基、拦网、淡水管道
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from '../../src/scenes/land/build.ts';
import { link, links, loose, lost } from '../../src/scenes/land/links.ts';
import { bits, part, spots, things } from '../../src/scenes/land/plan.ts';
import { overlays, patches } from '../../src/scenes/land/terrain.ts';

const L = links(), BY = L.filter(l => l.land === 'baiyue'), B = bits('baiyue');
/** 地面：拦网在六米深的水里，管道从五米高的岸上下到水里 */
const piece = (i: number, lod: 0 | 1 | 3, ch: number) => { const b = B[i], q = part(b.l, b.c), g = Float32Array.from(spots(q, b.a, b.b, lod), h => b.l.kind === 'net' ? h.s < 60 || h.s > b.l.len - 60 ? 1 : -6 : b.l.kind === 'pipe' ? 5 - h.s / 260 : h.y + Math.sin(h.s / 40) * .5); const { m } = build({ k: L.indexOf(b.l), c: b.c, a: b.a, b: b.b, lod, g, ch }), n = m.ni / 3, lf = (m.leaves?.ni ?? 0) / 3, o = m.ni ? m.done() : undefined; m.free(); m.leaves?.free(); return { n, lf, o }; };
test('630 章只有战前的路基，新修的东西各有自己的章号', () => {
  for (const l of BY) assert.ok(lost(l) ? l.from === 0 : l.from >= 684, `${l.id} ${l.from}`); assert.deepEqual(['by_net_st', 'by_net_yt', 'by_net_mt', 'by_pipe'].map(id => link(id).from), [684, 733, 922, 691]);
  for (const l of BY.filter(lost)) { const t = things(l); assert.equal(t.stops.length, 0); assert.ok(part(l, 0).box.every(Number.isFinite)); } assert.ok(new Set(L.map(l => l.seed)).size === L.length);
});
test('面数和数值：拦网、管道、长满树的路基', () => {
  const top: Record<string, number[]> = {}; B.forEach((b, i) => { if (!loose(b.l) && i % 37) return; for (const ch of b.l.turn ? [b.l.from, b.l.turn[0]] : [Math.max(630, b.l.from)]) for (const [k, lod] of ([0, 1, 3] as const).entries()) { if (!lod && !b.big) continue; const { n, lf, o } = piece(i, lod, ch), t = top[b.l.kind] ??= [0, 0, 0, 0]; t[k] = Math.max(t[k], n); t[3] = Math.max(t[3], lf); if (o) assert.ok(Number.isFinite(o.sx) && Number.isFinite(o.sy), `${b.l.id} ${b.a}`); } });
  console.log(JSON.stringify(top)); for (const [k, c] of Object.entries({ net: [900, 5000, 16000, 0], pipe: [1500, 9000, 26000, 0], exp: [1500, 9000, 20000, 0], road: [1500, 9000, 20000, 0] })) top[k]?.forEach((v, i) => assert.ok(v <= c[i], `${k} 级别 ${i} 面数 ${v}`)); assert.ok(top.net[2] > 1000);
});
