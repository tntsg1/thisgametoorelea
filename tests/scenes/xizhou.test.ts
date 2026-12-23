import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import { CREEK, DAM, LV, PORT, SIXIN, T, WELL, dawnR } from '../../src/scenes/city/sites/xizhou/plan.ts';
import { lampsAt } from '../../src/engine/lamps.ts';
import { places } from '../../src/scenes/city/sites/xizhou/places.ts';
import { Net } from '../../src/scenes/city/recs.ts';
import { RoadCls } from '../../src/scenes/city/site.ts';
import { street } from '../../src/scenes/city/kit.ts';
import { base, groundInfo, groundY, patches } from '../../src/scenes/city/sites/xizhou/terrain.ts';

test('西洲：四新区竣工前泡在湖里，竣工后露出来（331、618）', () => {
  const c = [SIXIN.reduce((s, p) => s + p[0], 0) / SIXIN.length, SIXIN.reduce((s, p) => s + p[1], 0) / SIXIN.length], a = groundInfo(c[0], c[1], 331), b = groundInfo(c[0], c[1], T.dam1);
  assert.equal(a.water, LV.flood); assert.ok(a.water - a.h > 1, '最浅也过腰'); assert.ok(b.water < b.h + 1.5);
  const v = groundInfo(-5291, 1109, 334); assert.ok(v.h > LV.flood && v.water < v.h, '别墅区入口没被淹（334）'); const w = groundInfo(-5330, 760, 334); assert.ok(w.water > w.h, '别墅区里面淹着');
});
test('西洲：坝建成后湖面比坝后高，铸造井 960 章起开挖、985 章挖到底', () => {
  const lake = groundInfo(-12000, -2000, T.dam1); assert.equal(lake.water, LV.full); assert.ok(LV.crest > LV.full && LV.dike > LV.full); assert.ok(Math.hypot(DAM.a[0] - DAM.b[0], DAM.a[1] - DAM.b[1]) > 1200);
  const y = (ch: number) => groundY(WELL.x, WELL.z, ch); assert.ok(y(950) - y(985) > WELL.depth - 10); assert.ok(y(950) - y(970) > 18 && y(970) > y(985), '开挖期是四级台阶的浅坑'); assert.ok(WELL.r * 2 >= 220 && WELL.r * 2 <= 260);
});
test('西洲：黎明城从 335 章起只增不减', () => { let q = 0; for (let c = 300; c < 1000; c += 5) { const r = dawnR(c); assert.ok(r >= q); q = r; } assert.equal(dawnR(334), 0); assert.ok(patches[0].changesAt!.includes(335)); });
for (const part of [0, 1, 2]) test(`西洲：手工场地的构件都能建出来，顶点有限，半径包得住 ${part + 1}/3`, () => {
  for (const q of places.filter((_, i) => i % 3 === part)) for (const ch of new Set([331, 335, 618, 630, 985, ...q.changesAt])) {
    const e = q.era(ch), step = Math.max(1, Math.floor(e.items.length / 70)); e.items.forEach((it, i) => {
      if (i % step) return; for (const lod of [1, 3]) { if (lod < it.min) continue; const m = new Mesh(it.x, it.z, groundY(it.x, it.z, ch)), lf = new Mesh(it.x, it.z); it.build(m, groundY(it.x, it.z, ch), lod, (x, z) => groundY(x, z, ch), lf); if (m.n) { const g = m.done(); assert.ok(Number.isFinite(g.sx + g.sy), `${q.id}@${ch} 第 ${i} 件有坏顶点`); assert.ok(g.sx < it.r * 1.6 + 8, `${q.id}@${ch} 第 ${i} 件半径写成 ${it.r}，实际 ${g.sx.toFixed(0)}`); } m.free(); lf.free(); }
    });
  }
});
test('西洲夜里有灯：建城前黎明城全黑，618 章街灯成片；每盏灯都在场地里、高出地面', () => {
  const at = (ch: number) => lampsAt(ch, 'xizhou'), n = (ch: number, id: string) => (at(ch).find(q => q.id === id)?.data.length ?? 0) / 5;
  assert.equal(n(334, 'xz:dawn'), 0); assert.ok(n(618, 'xz:dawn') > 1500, '黎明城灯数 ' + n(618, 'xz:dawn')); assert.ok(n(618, 'xz:airbase') > 10); const air = at(618).find(q => q.id === 'xz:airbase')!; let cool = 0; for (let i = 4; i < air.data.length; i += 5) if (air.data[i] < 0) cool++; assert.ok(cool >= 36, '冷白灯 ' + cool); assert.ok(at(618).reduce((s, q) => s + q.data.length / 5, 0) < 40000);
  for (const q of at(618)) for (let i = 0; i < q.data.length; i += 5) { const [x, y, z, I, R] = q.data.subarray(i, i + 5); assert.ok([x, y, z, I, R].every(Number.isFinite) && Math.abs(I) <= 200 && Math.abs(R) > 2 && Math.abs(R) < 90, q.id); assert.ok(R > 0 || I < 0, q.id + ' 窗光不能记成冷白灯'); const h = q.y + y + (x * x + z * z) / 12742000 - groundY(q.x + x, q.z + z, 630); assert.ok(h > .1 && h < (I < 0 ? 60 : 250), `${q.id} 灯离地 ${h.toFixed(1)}`); }
});
test('西洲：四新区淹水时墙边有浮萍、水草和漂来的杂物，都贴着水面；618 章退水后没有', () => {
  const p = places.find(q => q.id === 'xz:yashi')!, tile = (ch: number) => p.era(ch).items.filter(q => q.r === 90 && q.min === 2 && Math.hypot(q.x + 4040, q.z + 740) < 130); assert.equal(tile(618).length, 0); const it = tile(335); assert.ok(it.length > 0);
  let n = 0; for (const q of it) { const m = new Mesh(q.x, q.z, LV.flood); q.build(m, 0, 3, (x, z) => groundY(x, z, 335)); const g = m.done()!; n += g.pos.length / 4; for (let i = 1; i < g.pos.length; i += 4) { const y = g.pos[i] / 32767 * g.sy; assert.ok(y > -.8 && y < 1.6, '离水面 ' + y.toFixed(2)); } } assert.ok(n > 5000, '顶点 ' + n);
});
test('便道的标记进出紧凑存储不丢，也不和路灯标记混在一起', () => {
  const p: [number, number][] = [[0, 0], [10, 0]], q = [...new Net([], [street(p, 3, RoadCls.Dirt, { flat: true }), street(p, 3, RoadCls.Lane, { lamps: true }), street(p, 3, RoadCls.Dirt)]).streets()];
  assert.deepEqual(q.map(s => [!!s.flat, !!s.lamps]), [[true, false], [false, true], [false, false]]);
});
test('西洲：竣工的铸造井，井口里的地面全部挖到底，不留凸出来的土', () => {
  for (let i = 0; i < 72; i++) for (const r of [0, .5, .9, 1]) { const w = i / 72 * 6.283185, h = groundY(WELL.x + Math.cos(w) * WELL.r * r, WELL.z + Math.sin(w) * WELL.r * r, T.well); assert.ok(h < 507.5 - WELL.depth + 1, `${i} ${r} ${h}`); }
});
test('西洲：有人住的新楼磨损都压在 .08 以下，不会出现破窗（618、985）', () => {
  for (const id of ['dam', 'xz:dawn', 'xz:industry', 'xz:industry2', 'xz:airbase', 'xz:101camp']) for (const ch of [618, 985]) { let n = 0; for (const b of places.find(q => q.id === id)!.era(ch).blds) if (b.lit > .2 && b.keep >= 1 && !b.pre) { n++; assert.ok(b.wear < .08, `${id} ${ch} ${b.sty} 磨损 ${b.wear}`); } if (id === 'xz:dawn') assert.ok(n > 2000); }
});
test('西洲：小河一路贴着谷底往低处流，不悬空；河港的码头前沿在水里，堆场是干的', () => {
  let last = 1e9; for (const [x, z] of CREEK) { const g = groundInfo(x, z, 335), b = base(x, z); assert.ok(g.water > g.h && g.water <= last + 1e-6 && (g.water < b + .2 || g.water < 510), `${x | 0},${z | 0} 水 ${g.water} 岸 ${b}`); last = g.water; }
  for (const ch of [618, 985]) { for (const s of [-50, 0, 50]) { const q = groundInfo(PORT[0] + s, PORT[1] - 12, ch), y = groundInfo(PORT[0] + s, PORT[1] + 60, ch); assert.ok(q.water - q.h > 1.5, `码头前沿水深 ${q.water - q.h}`); assert.ok(y.h > y.water + 1, '堆场是干的'); } }
});
test('西洲：黎明城和工业区的楼不压在路上，公路和铁路把地块切开（630、985）', () => {
  for (const id of ['xz:dawn', 'xz:industry']) for (const ch of [630, 985]) { const e = places.find(p => p.id === id)!.era(ch), G = 60, at = new Map<string, number[][]>();
    for (const s of e.streets) { if (s.cls === RoadCls.Rail) continue; for (let i = 0; i + 1 < s.p.length; i++) { const [a, b] = [s.p[i], s.p[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, q = `${Math.floor(x / G)},${Math.floor(z / G)}`; let l = at.get(q); if (!l) at.set(q, l = []); l.push([x, z, s.hw]); } } }
    const bad: string[] = []; for (const b of e.blds) for (let I = -1; I < 2; I++) for (let J = -1; J < 2; J++) for (const [x, z, hw] of at.get(`${Math.floor(b.x / G) + I},${Math.floor(b.z / G) + J}`) ?? []) { const u = (x - b.x) * b.ux + (z - b.z) * b.uz, v = (z - b.z) * b.ux - (x - b.x) * b.uz; if (Math.hypot(Math.max(0, Math.abs(u) - b.a), Math.max(0, Math.abs(v) - b.b)) < hw - 1) bad.push(`${b.x | 0},${b.z | 0}`); }
    assert.equal(new Set(bad).size, 0, `${id} ${ch} 压路 ${[...new Set(bad)].slice(0, 5).join(' ')}`); }
});
test('西洲：黎明城的街接得上路口，不漏土缝（630）', () => {
  const R = places.find(p => p.id === 'xz:dawn')!.era(630).streets.filter(s => s.cls !== RoadCls.Rail), d = (p: number[][], x: number, z: number) => { let m = 1e9; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], s = b[0] - a[0], t = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * s + (z - a[1]) * t) / (s * s + t * t || 1))); m = Math.min(m, Math.hypot(x - a[0] - s * k, z - a[1] - t * k)); } return m; };
  let bad = 0; for (const s of R) for (const q of [s.p[0], s.p[s.p.length - 1]]) { const g = Math.min(...R.filter(o => o !== s).map(o => d(o.p, q[0], q[1]) - o.hw)); if (g > .2 && g < 10) bad++; } assert.ok(bad < R.length * .03, `${bad} 处没接上，共 ${R.length} 条街`);
});
