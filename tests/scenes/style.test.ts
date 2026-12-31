import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { M, type Bld } from '../../src/scenes/city/city.ts';
import { SIZE, chunk } from '../../src/scenes/city/chunk.ts';
import { FRAG } from '../../src/scenes/city/glsl.ts';
import { KIND, kindOf } from '../../src/scenes/city/mega.ts';
import { STYN } from '../../src/scenes/city/styles.ts';
import { town, type Cell } from '../../src/scenes/city/town.ts';

// 画风标准（docs/style.md）里能用数据检查的几条
const zone = { x0: -7000, z0: 8000, x1: 5000, z1: 20000 }, T = town('qingquan'), cs = T.cellsIn(zone), buildings = (c: Cell) => T.buildings(c), links = (c: Cell) => T.links(c);
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]);

test('战前巨楼至少有六种轮廓，每种都不少于 5%', () => {
  const n = new Map<string, number>(); let all = 0; for (const c of cs) for (const b of buildings(c)) if (b.m === M.Mega) { all++; const k = KIND[kindOf(b)]; n.set(k, (n.get(k) ?? 0) + 1); }
  assert.ok(n.size >= 6, [...n.keys()].join()); for (const [k, v] of n) assert.ok(v / all > .05, `${k} 只有 ${v}/${all}`);
});
test('两成以上的巨楼有空中连廊，其中一部分断裂', () => {
  const on = new Set<Bld>(); let all = 0, ln = 0, torn = 0, big = 0, ends = 0; for (const c of cs) { for (const b of buildings(c)) { if (b.m === M.Mega) all++; /* 四环以内的大街区：楼是 d_ 开头的五种，连廊是 d_span，dir 不为零就是断了 */ if (/^d_(flow|frame|twist|ring|mount)$/.test(b.tag ?? '')) big++; if (b.tag === 'd_span') { ln++; ends += 2; if (b.dir) torn++; } } for (const l of links(c)) { ln++; if (l.torn) torn++; on.add(l.a); on.add(l.b); } }
  const k = ([...on].filter(b => b.m === M.Mega).length + Math.min(big, ends)) / (all + big); assert.ok(k > .2, `有连廊的巨楼 ${k}`); assert.ok(torn / ln > .1 && torn / ln < .5, `断裂 ${torn}/${ln}`);
});
test('源码里没有十六进制颜色', () => { for (const f of files('src/scenes')) { const m = readFileSync(f, 'utf8').match(/['"`]#[0-9a-fA-F]{3,8}['"`]/); assert.equal(m, null, `${f} ${m}`); } });
test('发光构件只有闪烁的障碍灯，菌毯不发光', () => {
  const glow = STYN.indexOf('glow'); for (const [x, z] of [[-1500, 13500], [-9120, 9920], [-3000, 9000]]) for (const lv of [3, 5]) { const g = chunk({ lv, i: Math.floor(x / SIZE[lv]), j: Math.floor(z / SIZE[lv]), ch: 630 }).geo; if (g) for (let k = 0; k < g.a0.length / 4; k++) if (g.a0[k * 4 + 1] === glow) { const c = [...g.a1.slice(k * 4, k * 4 + 3)].join(); assert.ok(g.a2[k * 4] > 200 || c === '71,184,255' || c === '219,240,255', `有不闪烁的灯带 ${c}`); } } // 后两种颜色是企业运输机机身上的标识灯
  assert.doesNotMatch(FRAG, /\bBIO\b/);
});
test('中距离区块带简化的阴影网格', () => { for (const lv of [3, 4]) { const r = chunk({ lv, i: Math.floor(-3000 / SIZE[lv]), j: Math.floor(9000 / SIZE[lv]), ch: 630 }); assert.ok(r.sh && r.geo, `第 ${lv} 级`); assert.ok(r.sh.idx.length < r.geo.idx.length); } });
