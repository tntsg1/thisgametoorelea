import { measure } from '../../src/scenes/city/reach.ts';
import reach from '../../src/scenes/city/reach.json' with { type: 'json' };
import assert from 'node:assert/strict';
import test from 'node:test';
import { Surf, type Ground } from '../../contracts/world.ts';
import { chunk, SIZE } from '../../src/scenes/city/chunk.ts';
import { missing } from '../../src/scenes/city/hanzi.ts';
import { unpack } from '../../src/scenes/city/mesh.ts';
import { SITES } from '../../src/scenes/city/sites/index.ts';
import { patches, region, town } from '../../src/scenes/city/town.ts';
import { demo } from './demo/index.ts';

// 每个场地都要过的检查。新增城市不用改这里
SITES.push(demo); const blank = (h: number): Ground => ({ h, water: -Infinity, veg: 1, surf: 0, surfW: 0 }), rnd = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
test('场地编号不重复，范围不重叠', () => {
  assert.equal(new Set(SITES.map(s => s.id)).size, SITES.length); for (const s of SITES) { const [a, b, c, d] = s.bounds; assert.ok(c > a && d > b && /^[a-z0-9_]+$/.test(s.id), s.id); }
});
/** 场地很多，一个进程装不下，tools/test.mjs 分几份依次跑：SITES_PART=第几份/共几份 */ const [PART, PARTS] = (process.env.SITES_PART ?? '0/1').split('/').map(Number);
for (const d of SITES.filter((_, i) => i % PARTS === PART)) {
  const [x0, z0, x1, z1] = d.bounds, p = region(d), S = () => town(d.id).s, pts = Array.from({ length: 400 }, (_, i) => [x0 + (x1 - x0) * rnd(i + 1), z0 + (z1 - z0) * rnd(i + 5001)]);
  test(`${d.id}：范围边上不改动真实地形`, () => { for (let k = 0; k <= 40; k++) for (const [x, z] of [[x0 + (x1 - x0) * k / 40, z0], [x0 + (x1 - x0) * k / 40, z1], [x0, z0 + (z1 - z0) * k / 40], [x1, z0 + (z1 - z0) * k / 40]]) { const g = blank(1234); p.apply(x, z, 630, g); assert.ok(Math.abs(g.h - 1234) < 3, `${Math.round(x)},${Math.round(z)} 变成 ${g.h}`); } });
  test(`${d.id}：地面五项都有值，楼脚用的高度就是画出来的高度`, () => { let n = 0; for (const [x, z] of pts) { const g: Ground = { h: NaN, water: NaN, veg: NaN, surf: 99 as never, surfW: NaN }; S().ground(x, z, g); assert.ok(Number.isFinite(g.h + g.veg + g.surfW) && !Number.isNaN(g.water) && g.surf <= Surf.Reef, `${x},${z} ${JSON.stringify(g)}`); assert.ok(Number.isFinite(S().plain(x, z))); if (S().weight(x, z) >= 1) { n++; const q = blank(0); p.apply(x, z, 630, q); assert.equal(q.h, town(d.id).y(x, z)); } } assert.ok(n > 20, `只有 ${n} 点完全归规划管`); });
  test(`${d.id}：region 包住 weight 等于 1 的地方`, () => { const T = town(d.id); for (const [x, z] of pts) if (S().weight(x, z) >= 1 && !S().keepOut(x, z, 0)) assert.ok(T.cellsIn({ x0: x - 1, z0: z - 1, x1: x + 1, z1: z + 1 }).length, `${Math.round(x)},${Math.round(z)} 不在任何大街区里`); });
  test(`${d.id}：楼不在水里，区块两次生成相同`, () => {
    const T = town(d.id), s = T.s; let n = 0; for (const c of T.cells().filter((_, i, a) => i % Math.ceil(a.length / 60) === 0)) for (const b of T.buildings(c)) { n++; assert.ok(b.a > 0 && b.b > 0 && b.h > 0 && Number.isFinite(b.x + b.z + b.h)); assert.ok(Math.min(s.lake(b.x, b.z), s.river(b.x, b.z), s.creek(b.x, b.z)) > 0, `水里的楼 ${b.x},${b.z}`); } if (n <= 50) for (const q of s.places) n += Math.max(...[630, ...d.changesAt].map(c => q.blds(c).length + q.era(c).items.length)); /* 有的场地没有按规划生成的街坊，楼全在手工场地里 */ assert.ok(n > 50, `只有 ${n} 栋`);
    for (const q of s.places) for (const ch of [1, ...q.changesAt]) for (const b of q.blds(ch)) assert.ok(Math.min(s.lake(b.x, b.z), s.river(b.x, b.z), s.creek(b.x, b.z)) > 0, `${q.id}@${ch} 水里的楼 ${b.x},${b.z}`);
    const lv = 5, q = { site: d.id, lv, i: Math.floor(s.center[0] / SIZE[lv]) + 3, j: Math.floor(s.center[1] / SIZE[lv]), ch: 630 }, a = chunk(q), b = chunk(q); /* 数组很大，不一样时只报第几个数，不打印整份 */ for (const k of ['pos', 'idx'] as const) { const x = a.geo?.[k], y = b.geo?.[k]; assert.equal(x?.length, y?.length, `${k} 长度不同`); const i = x ? x.findIndex((v: number, i: number) => v !== y![i]) : -1; assert.equal(i, -1, `${k} 第 ${i} 个数两次不同`); }
  });
  test(`${d.id}：过渡带里没有立体的路和楼（那里是真实地形，会悬空或埋住）`, () => {
    const T = town(d.id), s = T.s, S = SIZE[5], seen = new Set<string>(); for (const r of T.mainRoads({ x0: -1e6, z0: -1e6, x1: 1e6, z1: 1e6 })) for (let k = 0; k < r.p.length; k += 4) { const [x, z] = r.p[k]; if (s.weight(x, z) < 1) seen.add([Math.floor(x / S), Math.floor(z / S)].join()); }
    for (const k of [...seen].filter((_, i, a) => i % Math.ceil(a.length / 24) === 0)) { const [i, j] = k.split(',').map(Number), g = chunk({ site: d.id, lv: 5, i, j, ch: 630 }).geo; if (!g) continue; const { pos } = unpack(g); for (let v = 0; v < pos.length; v += 3) { const x = pos[v] + (i + .5) * S, z = pos[v + 2] + (j + .5) * S; assert.ok(s.weight(x, z) > .9, `${x.toFixed(0)},${z.toFixed(0)} 只有 ${s.weight(x, z).toFixed(2)}`); } }
  });
  test(`${d.id}：越界清单没有过期`, () => { for (const p of S().places) { assert.deepEqual(measure(p), (reach as unknown as Record<string, Record<string, unknown>>)[d.id]?.[p.id] ?? [], `${p.id} 摆到边线外面的东西变了，跑一次 node tools/reach.mjs`); p.free?.(); } assert.deepEqual([...missing], [], '招牌上用了字图里没有的字，加到 src/scenes/city/hanzi.ts 的 CHARS 末尾'); });
  test(`${d.id}：changesAt 列全了`, () => { const s = S(), all = new Set(d.changesAt); for (const c of [...s.places.flatMap(q => q.changesAt), ...[...s.lines, ...s.rail ?? []].flatMap(l => [l.from, l.to])]) if (c !== undefined && c > 1) assert.ok(all.has(c), `缺第 ${c} 章`); });
}
test('手工场地按章变化，城外的格子没有楼', () => {
  const T = town('demo'), w = T.s.places[0]; assert.ok(w.era(1).items.length === 0 && w.era(300).items.length > 0); assert.equal(T.cellsIn({ x0: 9e3, z0: 9e3, x1: 9.1e3, z1: 9.1e3 }).length, 0);
  const r = chunk({ site: 'demo', lv: 0, i: -1, j: -1, ch: 630 }); assert.ok((r.box?.n ?? 0) > 100, '远处没有楼');
});
void patches;
