// 清泉市战前版的空中街：摆得出来、七种功能齐全、招牌的字都有、别的桥和停车平台不撞上来。
import test from 'node:test';
import assert from 'node:assert/strict';
import { town } from '../../src/scenes/city/town.ts';
import { ALL } from '../../src/scenes/city/mass.ts';
import { hanzi } from '../../src/scenes/city/hanzi.ts';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import type { P } from '../../src/scenes/city/poly.ts';
import { quarter } from '../../src/scenes/city/sites/qingquan/new/fit.ts';
import { levelY } from '../../src/scenes/city/sites/qingquan/new/lane.ts';
import { DECK, DIR, SPOT, here } from '../../src/scenes/city/sites/qingquan/new/street.ts';
import { GOODS } from '../../src/scenes/city/sites/qingquan/new/wares.ts';

const T = town('qingquan', -2).at(-2), c = T.cells().find(c => here(c.poly.p as P[]))!, all = quarter(c.poly.p as P[], [], c.c as P, c.i, (x, z) => T.y(x, z), true), S = all.filter(b => b.tag?.startsWith('s_')), n = (t: string) => S.filter(b => b.tag === t).length;
test('空中街：四段桥、十个楼口、七种功能都在', () => { assert.deepEqual(['s_deck', 's_gate', 's_market', 's_cargo', 's_make', 's_dine', 's_school', 's_clinic', 's_metro'].map(n), [4, 10, 1, 1, 1, 1, 1, 1, 1]); });
test('空中街：和第六层车道一样高，货梯从地面起', () => { const h = T.y(c.c[0], c.c[1]) + levelY(DECK); for (const b of S) if (b.tag === 's_cargo') assert.ok(Math.abs(b.y! - T.y(b.x, b.z)) < 1 && Math.abs(b.y! + b.dir - h) < 1); else assert.ok(Math.abs(b.y! - h) < 1, b.tag); });
test('空中街：别的桥和停车平台让开', () => { const h = S[0].y!, box = (b: { x: number; z: number }) => [(b.x - SPOT[0]) * DIR[0] + (b.z - SPOT[1]) * DIR[1], -(b.x - SPOT[0]) * DIR[1] + (b.z - SPOT[1]) * DIR[0]], s = S.filter(b => b.tag === 's_gate').map(b => box(b)[0]), a = Math.min(...s), e = Math.max(...s); for (const b of all) if (b.tag === 'n_span' || b.tag === 'n_dock') { const [u, v] = box(b); assert.ok(!(u > a && u < e && Math.abs(v) < 40 && Math.abs(b.y! - h) < 30), `${b.tag} ${Math.round(b.x)},${Math.round(b.z)}`); } });
test('空中街：各级细节都画得出来，远处从简', () => { for (const b of S) for (const L of [0, 1, 2, 3]) { const m = new Mesh(b.x, b.y!, b.z); ALL[b.tag!](m, b, b.y!, L, false); const t = m.ni / 3; assert.ok(L < 2 ? t < 3000 : t > 100 && t < 90000, `${b.tag} ${L} ${t}`); if (m.n) { const r = m.reach(); assert.ok(Number.isFinite(r.r) && Number.isFinite(r.top), `${b.tag} 坐标`); } } });
test('空中街：招牌上的字都有笔画', () => { let k = 0; const m = { bar: () => k++, quad: () => k++, n: [0, 0, 0], mat() { return m; }, type: () => () => {} } as unknown as Mesh; for (const w of new Set(['菜场货梯加工台裁衣家具咖啡修理餐馆面馆火锅烧烤早点学校诊所药房急救磁悬浮站观景台住宅电梯上车往市区书店停车平台图书馆小吃市场无人机巢水果空中超市花店茶馆', ...GOODS.map(g => g.txt)].join(''))) { k = 0; hanzi(m, w, 0, 0, 0, 1); assert.ok(k > 0, w); } });
test('停车平台：互不重叠，上面不压露台', () => { let n = 0; for (const c of T.cells()) if (T.mono(c) && c.i % 23 === 4) { const D = quarter(c.poly.p as P[], [], c.c as P, c.i, (x, z) => T.y(x, z), true).filter(b => b.tag === 'n_dock'); n += D.length; D.forEach((a, i) => D.slice(i + 1).forEach(b => assert.ok(Math.abs(a.y! - b.y!) >= 14 || Math.hypot(a.x - b.x, a.z - b.z) >= 52, `街区 ${c.i} ${Math.round(a.x)},${Math.round(a.z)}`))); } assert.ok(n > 60, `${n}`); });
