// 海涯城外：种植园、铁路哨站、塌死的隧道口、910 章停在半路的客车
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from '../../src/scenes/land/build.ts';
import { back, farm, phase, turns } from '../../src/scenes/land/estate.ts';
import { links } from '../../src/scenes/land/links.ts';
import { apron, bits, part, spots, things } from '../../src/scenes/land/plan.ts';
import { patches } from '../../src/scenes/land/terrain.ts';

const L = links(), HY = L.filter(l => l.land === 'haiya'), all = HY.flatMap(l => things(l).stops.map(t => ({ l, t }))); /* 南下铁路从河谷一直铺到海涯，一省一省地画，所以在全图里找 */ const ALL = bits();
const piece = (l: typeof HY[number], s: number, lod: 0 | 1 | 3, ch: number) => { const b = ALL.find(e => e.l === l && s >= e.a && s < e.b)!, q = part(l, b.c), g = Float32Array.from(spots(q, b.a, b.b, lod), h => h.y + (h.kind === 'pier' ? -15 : Math.sin(h.u / 30) * .8)); const { m } = build({ k: L.indexOf(l), c: b.c, a: b.a, b: b.b, lod, g, ch }), n = m.ni / 3, o = m.ni ? m.done() : undefined; m.free(); return { n, o }; };
test('河谷的服务区和村落照旧，海涯不用那套荒村', () => {
  assert.ok(L.filter(l => l.land === 'hegu').flatMap(l => things(l).stops).every(t => t.kind === 'service' || t.kind === 'village')); assert.ok(all.every(({ t }) => t.kind !== 'village'));
});
test('哨站、种植园够多，隔得开，种植园都在直路边', () => {
  const n = (k: string) => all.filter(e => e.t.kind === k).length; assert.ok(n('post') >= 7, `哨站 ${n('post')}`); assert.ok(n('estate') >= 80, `种植园 ${n('estate')}`); assert.equal(n('halt'), 1);
  for (const l of HY) { const s = things(l).stops; for (let i = 1; i < s.length; i++) assert.ok(s[i].s - s[i - 1].s > 650, `${l.id} ${s[i].s}`); }
});
test('种植园的房子互不相碰，都在院子和地里，分三个时期', () => {
  for (const { l, t } of all.filter(e => e.t.kind === 'estate')) { const f = farm(l, t); assert.ok(f.pieces.length >= 14); f.pieces.forEach((a, i) => { assert.ok(Math.abs(a.s) < 122 && a.t > 28 && a.t < 122); f.pieces.forEach((b, j) => { if (j > i) assert.ok(Math.abs(a.s - b.s) > a.w + b.w - .2 || Math.abs(a.t - b.t) > a.d + b.d - .2, `${l.id}${t.k} ${a.kind} ${b.kind}`); }); for (const e of f.fields) assert.ok(a.kind === 'base' || a.s + a.w < e.r[0] || a.s - a.w > e.r[1] || a.t + a.d < e.r[2] || a.t - a.d > e.r[3], `${a.kind} 在地里`); }); assert.equal(phase(l, t, 500), 0); assert.equal(phase(l, t, 700), 1); assert.equal(phase(l, t, 950), 2); assert.deepEqual(turns(l, t), [598, back(l, t)]); }
});
test('面数：种植园三个时期、哨站、塌死的洞口、停着的客车', () => {
  for (const { l, t } of all.filter((_, i) => i % 9 === 0 || _.t.kind !== 'estate')) for (const ch of t.kind === 'estate' ? [500, 700, 950] : t.kind === 'halt' ? [905, 910] : [900]) for (const [lod, cap] of [[1, 12000], [3, 24000]] as const) { const { n, o } = piece(l, t.s, lod, ch); assert.ok(n > 60 && n < cap, `${l.id} ${t.kind} ${ch} 级别 ${lod}：${n}`); assert.ok(Number.isFinite(o!.sx) && Number.isFinite(o!.sy)); }
  const shut = HY.flatMap(l => things(l).mouths.filter(m => m.shut).map(m => ({ l, m }))); assert.ok(shut.length >= 2 && shut.length % 2 === 0, `堵死的洞口 ${shut.length}`); assert.ok(shut.every(e => e.l.id === 'hy_exp_b')); for (const { l, m } of shut) assert.ok(piece(l, m.s, 3, 796).n < 24000);
});
test('地面：种着的地没有树，荒了以后长回来；哨站的院子推平', () => {
  const { l, t } = all.find(e => e.t.kind === 'estate' && e.l.from === 0)!, f = farm(l, t), e = f.fields[0], P = patches.filter(p => p.id.startsWith(`land:${l.id}:`)); assert.ok(P.some(p => p.changesAt?.includes(598)));
  const b = bits('haiya').find(x => x.l === l && t.s >= x.a && t.s < x.b)!, q = part(l, b.c), h = spots(q, b.a, b.b, 3).filter(x => x.kind === 'hut'), s = (e.r[0] + e.r[1]) / 2, v = (e.r[2] + e.r[3]) / 2, k = h.reduce((a, x) => { const sx = (x.k % 25 - 12) * 10; return Math.hypot(sx - s, x.u - v) < Math.hypot((a.k % 25 - 12) * 10 - s, a.u - v) ? x : a; }), p = P.find(x => x.id === `land:${l.id}:${b.c}`)!;
  const veg = (ch: number) => { const g = { h: k.y, water: -Infinity, veg: 1, surf: 0, surfW: 0 }; p.apply(k.x, k.z, ch, g); return g.veg; }; assert.ok(veg(500) < .15, `${veg(500)}`); assert.ok(veg(700) > .4, `${veg(700)}`); assert.ok(veg(950) < .15);
  const o = all.find(x => x.t.kind === 'post')!; assert.ok(apron(o.l, o.t.s, o.t.side * 20) > 20); assert.equal(apron(o.l, o.t.s, -o.t.side * 20), 0);
});
