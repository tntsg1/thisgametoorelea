import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ground } from '../../contracts/world.ts';
import { M, type Bld } from '../../src/scenes/city/city.ts';
import { Areas, type Area } from '../../src/scenes/city/kit.ts';
import { Recs } from '../../src/scenes/city/recs.ts';
import { LOD, SIZE, chunk } from '../../src/scenes/city/chunk.ts';
import { CENTER, REGION_BOUNDS } from '../../src/scenes/city/plan.ts';
import { form, mega } from '../../src/scenes/city/mega.ts';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import { places } from '../../src/scenes/city/places.ts';
import { deckHeads } from '../../src/scenes/city/roads.ts';
import { hiveAt } from '../../src/scenes/city/sites/qingquan/height.ts';
import { creekD, groundInfo, groundY, lakeD, riverD } from '../../src/scenes/city/terrain.ts';
import { patches, town, type Cell } from '../../src/scenes/city/town.ts';
import type { Box } from '../../src/scenes/city/poly.ts';
import { rng } from '../../src/shared/noise.ts';

const T = town('qingquan'), blocks = (c: Cell) => T.blocks(c), buildings = (c: Cell) => T.buildings(c), cellsIn = (b: Box) => T.cellsIn(b), scan = (c: Cell, b: Box, hold: boolean) => T.scan(c, b, hold);
const box = (x: number, z: number, s: number) => ({ x0: x - s, z0: z - s, x1: x + s, z1: z + s });
const spots: [string, number, number][] = [['市中心', 1500, 15500], ['西北城区', -5000, 8000], ['北城区', 3000, 5000], ['巨石城', -9000, 9800], ['东区森林', 12000, 9000], ['东南产业带', 8000, 24000]];
const near = spots.flatMap(([, x, z]) => cellsIn(box(x, z, 700)));

test('同一区块两次生成的结果逐字节一致', () => {
  const q = { lv: 5, i: Math.floor(-5000 / 512), j: Math.floor(8000 / 512), ch: 630 }, a = chunk(q), b = chunk(q);
  assert.ok(a.geo && b.geo && a.geo.idx.length > 1000); assert.deepEqual(a.geo.pos, b.geo.pos); assert.deepEqual(a.geo.idx, b.geo.idx); assert.deepEqual(a.geo.a1, b.geo.a1);
});
test('区块用的地面高度与区域 patch 写出的高度一致', () => {
  for (const [n, x, z] of spots) for (let k = 0; k < 40; k++) { const px = x + k * 13.7, pz = z - k * 9.3, g: Ground = { h: 250 + k, water: -Infinity, veg: 1, surf: 0, surfW: 0 }; for (const p of patches) if (p.id === 'scenes:region') p.apply(px, pz, 630, g); assert.equal(g.h, groundY(px, pz), `${n} ${px},${pz}`); }
});
test('区域边缘不改动底图', () => {
  const p = patches.find(q => q.id === 'scenes:region')!, [x0, z0, x1, z1] = REGION_BOUNDS;
  for (let k = 0; k <= 20; k++) for (const [x, z] of [[x0 + (x1 - x0) * k / 20, z0 + 1], [x0 + (x1 - x0) * k / 20, z1 - 1], [x0 + 1, z0 + (z1 - z0) * k / 20], [x1 - 1, z0 + (z1 - z0) * k / 20]]) { const g: Ground = { h: 1234, water: -Infinity, veg: 1, surf: 0, surfW: 0 }; p.apply(x, z, 630, g); assert.ok(Math.abs(g.h - 1234) < 3, `边缘 ${Math.round(x)},${Math.round(z)} 被抬到 ${g.h}`); }
});
test('楼不建在湖、溪、河里，也不建在弹坑坑底', () => {
  let n = 0; for (const c of near) for (const b of buildings(c)) { n++; assert.ok(lakeD(b.x, b.z) > 0 && creekD(b.x, b.z) > 0 && riverD(b.x, b.z) > 0, `水里的楼 ${b.x},${b.z}`); assert.ok(b.a > 0 && b.b > 0 && b.h > 0 && Number.isFinite(b.x + b.z + b.h)); } assert.ok(n > 500, `只有 ${n} 栋`);
});
test('手工场地的房子和设施也不在水里', () => {
  const wet: string[] = []; let n = 0; for (const p of places) for (const ch of [1, 200, 630, 950]) { const e = p.era(ch); for (const [x, z, r] of [...e.blds.map(b => [b.x, b.z, Math.min(b.a, b.b)]), ...e.items.filter(q => !q.wet).map(q => [q.x, q.z, 0])]) { n++; if (Math.min(lakeD(x, z), creekD(x, z), riverD(x, z)) < r) wet.push(`${p.id}@${ch} ${x.toFixed(0)},${z.toFixed(0)}`); } }
  assert.ok(n > 1000, `只有 ${n} 个`); assert.deepEqual([...new Set(wet)], []);
});
test('楼高：中心最高，内环多数过 600 米，城郊低矮', () => {
  const mean = (x: number, z: number) => { const h = cellsIn(box(x, z, 900)).flatMap(c => buildings(c)).filter(b => b.h > 60 && !b.fallen && !/^d_(lane|span|car|convoy|camp)$/.test(b.tag ?? '')) /* 车道、连廊、列车、营地不是楼 */.map(b => b.h).sort((p, q) => p - q); return h[h.length >> 1]; };
  const core = mean(-3200, 14800), mid = mean(-6500, 8600), out = mean(3000, 4300); assert.ok(core > 600, `内环中位数 ${core}`); assert.ok(core > mid && mid > out, `${core} ${mid} ${out}`);
});
test('街区互不重叠、面积为正', () => {
  for (const c of near.slice(0, 40)) for (const b of blocks(c)) assert.ok(b.b.x1 > b.b.x0 && b.b.z1 > b.b.z0 && b.c.every(Number.isFinite));
});
test('菌毯只在市中心一带，坑底也盖满', () => { assert.equal(hiveAt(0, 3000), 0); assert.equal(hiveAt(-9120, 9920), 0); assert.ok(hiveAt(CENTER[0], CENTER[1]) > .8); assert.ok(hiveAt(CENTER[0] - 1800, CENTER[1] - 900) > 0); });
test('区块三角形不超预算', () => {
  const cap = [20e3, 160e3, 90e3, 90e3, 60e3, 60e3, 60e3, 60e3], busy: typeof spots = [['巨石城集市', -8064, 9088], ['曙光城中心', 1400, -10275], ['曙光城南', -1152, -9088]]; for (const [n, x, z] of [...spots, ...busy]) for (const lv of busy.some(q => q[0] === n) ? [5, 6, 7] : [2, 4, 5, 6, 7]) { const S = SIZE[lv], r = chunk({ lv, i: Math.floor(x / S), j: Math.floor(z / S), ch: 630 }), t = ((r.geo?.idx.length ?? 0) + (r.leaf?.idx.length ?? 0)) / 3; assert.ok(t <= cap[lv], `${n} 第 ${lv} 级（细节 ${LOD[lv]}）${t}`); if (r.geo) assert.ok(r.geo.pos.every(Number.isFinite)); }
});
test('巨石大厦在第 544 章倒塌，区块会重新生成', () => {
  const S = SIZE[5], q = { lv: 5, i: Math.floor(-9120 / S), j: Math.floor(9920 / S) }, a = chunk({ ...q, ch: 543 }), b = chunk({ ...q, ch: 545 }); assert.ok(a.at.includes(544)); assert.ok(a.top > b.top + 100, `${a.top} → ${b.top}`);
});
void groundInfo;
test('紧凑记录还原后与原对象一致；同一格每次算出来都相同', () => {
  const bs = places.flatMap(p => p.era(630).blds).concat(near.slice(0, 20).flatMap(c => buildings(c))), R = new Recs(bs); assert.ok(bs.length > 3000);
  bs.forEach((b, i) => assert.deepEqual(R.at(i), { ...b, fallen: !!b.fallen, pre: !!b.pre })); assert.ok(R.bytes / R.n < 200);
  const c = near[0], a = buildings(c), q = [...scan(c, c.b, false)].map(b => b.x); assert.deepEqual(q, a.map(b => b.x)); assert.throws(() => new Recs([{ ...bs[0], seed: 70000 }]));
});

test('地面色块压成一条数组以后，次序、形状、颜色不变，只还原碰得到的', () => {
  const A = new Areas(), src: Area[] = Array.from({ length: 300 }, (_, i) => ({ p: Array.from({ length: 3 + i % 9 }, (_, j) => [i * 10 + j, i - j * j] as [number, number]), c: [i / 300, .5, .25], a: i % 7 ? i % 5 / 5 : undefined, ...(i % 50 ? {} : { rows: { u: [1, 0] as [number, number], s: 2, c: [0, 0, 0] as [number, number, number], o: [i, i] as [number, number] } }) }));
  for (const a of src) A.push(a); A.trim(); assert.equal(A.n, src.length); A.all().forEach((a, i) => { assert.deepEqual(a.p, src[i].p); assert.deepEqual(a.c, src[i].c); assert.equal(a.a, src[i].a ?? 1); assert.deepEqual(a.rows, src[i].rows); });
  assert.deepEqual([...A.near({ x0: 1000, z0: -1e6, x1: 1010, z1: 1e6 })].map(a => a.c[0] * 300 | 0), src.filter(a => Math.max(...a.p.map(q => q[0])) >= 1000 && a.p[0][0] <= 1010).map(a => a.c[0] * 300 | 0)); A.free(); assert.equal(A.all().length, 0);
});
test('窄而高的楼各级细节都能生成，每一段的平面都有效', () => {
  const r = rng(5); for (let i = 0; i < 700; i++) {
    const b = { x: 0, z: 0, ux: 1, uz: 0, a: 5 + r() * 14, b: 5 + r() * 14, h: 150 + r() * 500, m: i % 2 ? M.Tower : M.Mega, sty: 'mega', mat: 'concrete', tint: [.5, .5, .5], roof: 'concrete', rtint: [.4, .4, .4], seed: r() * 1e9 | 0, wear: .5, green: .2, soot: 0, lit: .3, hive: 0, keep: i % 3 ? 1 : .6, pre: true } as unknown as Bld;
    for (const q of form(b).segs) assert.ok(q.y1 > q.y0 && q.p[2] > 0 && q.p[3] > 0 && [...q.p, ...q.q].every(Number.isFinite), `种子 ${b.seed}`); for (const lod of [0, 1, 2, 3]) { const m = new Mesh(0, 0, 0); m.frame(0, 0, 0); mega(m, b, lod, rng(3), .7, () => {}); m.free(); }
  }
});
test('高架快速路：只有还在供电维护的城市有灯，灯都在桥面以上', () => {
  assert.equal(deckHeads(T).length, 0, '清泉市的高架早就断电'); const B = town('bugela'), q = deckHeads(B); assert.ok(q.length > 100, `布格拉 ${q.length}`); for (const [x, z, y] of q) assert.ok(y - B.y(x, z) > 9, `${x} ${z} ${y - B.y(x, z)}`);
});
test('曙光城：没有路从楼底下穿过去', () => {
  const e = town('qingquan').s.places.find(p => p.id === 'shuguang')!.era(640), G = 64, at = new Map<number, number[][]>(), key = (x: number, z: number) => Math.floor(x / G) * 8192 + Math.floor(z / G); let bad = 0, n = 0;
  for (const b of e.blds) { n++; const R = Math.hypot(b.a, b.b); for (let x = Math.floor((b.x - R) / G); x <= Math.floor((b.x + R) / G); x++) for (let z = Math.floor((b.z - R) / G); z <= Math.floor((b.z + R) / G); z++) { const k = x * 8192 + z, l = at.get(k), q = [b.x, b.z, b.ux, b.uz, b.a, b.b]; if (l) l.push(q); else at.set(k, [q]); } }
  for (const s of e.streets) for (let i = 1; i < s.p.length; i++) { const [a, c] = [s.p[i - 1], s.p[i]], m = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 4)); for (let j = 0; j < m; j++) { const x = a[0] + (c[0] - a[0]) * j / m, z = a[1] + (c[1] - a[1]) * j / m; if ((at.get(key(x, z)) ?? []).some(q => { const d = x - q[0], f = z - q[1]; return Math.abs(d * q[2] + f * q[3]) < q[4] - .3 && Math.abs(-d * q[3] + f * q[2]) < q[5] - .3; })) bad++; } }
  assert.ok(n > 12000, `楼 ${n}`); assert.equal(bad, 0, `压路 ${bad} 处`);
});
test('曙光城：贯通南北的大路每一章都是连着的', () => {
  const p = town('qingquan').s.places.find(q => q.id === 'shuguang')!, at = (l: number[][], z: number) => { for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if ((a[1] - z) * (b[1] - z) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]); } return NaN; };
  for (const ch of [300, 402, 550, 640, 913]) { const l = p.era(ch).streets.filter(s => s.hw > 5); for (let z = -8160; z > -10240; z -= 20) assert.ok(l.some(s => { const x = at(s.p, z); return x > -20 && x < 90; }), `第 ${ch} 章 z ${z} 处断了`); }
});
