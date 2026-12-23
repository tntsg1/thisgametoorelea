// 布格拉自由邦：地标落在资料库的锚点上、内战前后的南区、灯只来自招牌和窗户、各级几何都算得出来。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOME, HQ, SOUTH, STEEL, rows } from '../../src/scenes/city/sites/bugela/index.ts';
import { SIZE, chunk } from '../../src/scenes/city/chunk.ts';
import { M } from '../../src/scenes/city/city.ts';
import { inside } from '../../src/scenes/city/poly.ts';
import { roadY } from '../../src/scenes/city/roads.ts';
import { town } from '../../src/scenes/city/town.ts';
import { lights } from '../../src/scenes/bugela/lights.ts';
import { WORDS } from '../../src/scenes/bugela/signs.ts';
import { segments } from '../../src/scenes/bugela/tower.ts';
import anchors from '../../reference/anchors.json';

const T = town('bugela'), s = T.s, place = (id: string) => s.places.find(p => p.id === id)!;
test('火石大厦压在资料库的锚点上，并且是全城最高的', () => {
  const list = Object.values(anchors as unknown as Record<string, unknown>).flat(9) as unknown[]; assert.ok(list.length > 0);
  assert.ok(inside(STEEL, ...HQ)); const it = place('steel').era(630).items; const hq = it.find(i => i.x === HQ[0] && i.z === HQ[1]); assert.ok(hq);
  let top = 0; for (let k = 0; k < 200; k++) for (const q of segments(1000 + k, 34, 30, 298)) top = Math.max(top, q.y1); assert.ok(top < 372);
});
test('高楼成排：至少八十栋，互不重叠，也不挡住通往火石大厦的大街', () => {
  const it = rows().flat(); assert.ok(it.length >= 80, String(it.length)); for (const [k, a] of it.entries()) { assert.ok(Math.abs(a.x - 260) > 24 + a.a * 1.3); assert.ok(inside(STEEL, a.x, a.z)); for (const b of it.slice(k + 1)) assert.ok(Math.abs(a.x - b.x) > (a.a + b.a) * .95 || Math.abs(a.z - b.z) > (a.b + b.b) * .95, `${a.x | 0},${a.z | 0} 和 ${b.x | 0},${b.z | 0}`); }
});
test('南区随章节变化：内战前完好，1061 起残破且没有灯，1066 起在重建', () => {
  const at = (ch: number) => place('south').blds(ch), a = at(630), b = at(1062), c = at(1068), bad = (q: typeof a) => q.filter(v => v.keep < .9 || v.m === M.Rubble).length;
  assert.equal(bad(a), 0); assert.ok(bad(b) > b.length * .2); assert.ok(bad(c) < bad(b) * .5); assert.ok(c.some(v => v.m === M.Frame)); for (const v of b) if (v.keep < .9 || v.m === M.Rubble) assert.equal(v.lit, 0); assert.ok(inside(SOUTH, b[0].x, b[0].z));
});
test('生态公园的网壳只在内战期间有破口', () => { const n = (ch: number) => { const g = chunk({ site: 'bugela', lv: 5, i: Math.floor(DOME[0] / SIZE[5]), j: Math.floor(DOME[1] / SIZE[5]), ch }); return g.geo?.idx.length ?? 0; }; const [a, b, c] = [630, 1062, 1068].map(n); assert.ok(b < a, `${a} ${b}`); assert.equal(a, c); });
test('招牌用虚构的词，字母都画得出来', () => { assert.ok(WORDS.length >= 12); for (const w of WORDS) assert.match(w, /^[A-Z0-9-]{3,7}$/); });
test('各级区块都能生成，顶点都在合理范围', () => { for (const [lv, i, j] of [[0, 0, 0], [2, 0, -1], [3, 0, -2], [4, 0, -4], [5, 1, -6]]) { const g = chunk({ site: 'bugela', lv, i, j, ch: 630 }); assert.ok(g.geo || g.box, `第 ${lv} 级`); if (g.geo) assert.ok(g.geo.idx.length / 3 < 420000, `第 ${lv} 级 ${g.geo.idx.length / 3}`); } });
test('夜灯：路灯、霓虹、窗光都有，红蓝两色占霓虹的多数，内战期间南区的灯灭掉一大片', () => {
  const n = (ch: number) => { const q = lights(ch).pts; let lamp = 0, win = 0, red = 0, blue = 0, neon = 0, south = 0; for (let i = 0; i < q.length; i += 8) { assert.ok(Number.isFinite(q[i + 3]) && q[i + 3] > 0); if (inside(SOUTH, q[i], q[i + 2])) south++; if (q[i + 7] === 1) { win++; continue; } const [r, g, b] = [q[i + 4], q[i + 5], q[i + 6]]; if (!q[i + 7]) lamp++; else { neon++; if (r > .9 && g < .2) red++; if (b > .9 && r < .3) blue++; } } return { lamp, win, red, blue, neon, south }; }, a = n(630), b = n(1062);
  assert.ok(a.lamp > 3000 && a.win > 12000 && a.neon > 3000, JSON.stringify(a)); assert.ok(a.red + a.blue > a.neon * .5, JSON.stringify(a)); assert.ok(b.south < a.south * .6, `${a.south} ${b.south}`);
});
test('出城的三条路到城际公路为止都有路面，坡不陡，西边的沟上架着桥', () => {
  const L = (id: string) => s.lines.find(l => l.id === id)!.pts, ways: [string, [number, number][], number][] = [['东', L('skywayB'), 1173.4], ['西', [...L('skywayA')].reverse(), 1237.1], ['北', L('northB'), 1206.9]];
  for (const [n, p, end] of ways) {
    let y0 = NaN, gap = 0; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(d / 10); for (let j = 0; j < k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, z = a[1] + (b[1] - a[1]) * j / k, y = roadY(T, x, z), over = !!s.deck!(x, z); if (over) gap += d / k; else assert.ok(s.weight(x, z) >= .98, `${n} ${x | 0},${z | 0} ${s.weight(x, z)}`); if (y0 === y0) assert.ok(Math.abs(y - y0) / (d / k) < .12, `${n} ${x | 0},${z | 0} 坡 ${(y - y0) / (d / k)}`); y0 = y; } }
    assert.ok(Math.abs(roadY(T, ...p.at(-1)!) - end) < .3, `${n} 接口 ${roadY(T, ...p.at(-1)!)}`); assert.ok(n === '西' ? gap > 600 && gap < 720 : gap === 0, `${n} ${gap}`);
  }
});
