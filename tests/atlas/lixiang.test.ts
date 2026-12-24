// 理想城内部剖面：楼层表是否自洽，和城市里的外观尺寸是否一致，每层是否都有画法
import assert from 'node:assert/strict';
import test from 'node:test';
import { DP, HANG, Y1 } from '../../src/scenes/city/sites/lixiang/marks/duandian.ts';
import { BAY, ID, PUSH } from '../../src/scenes/city/sites/lixiang/marks/ideal.ts';
import { form } from '../../src/scenes/city/mega.ts';
import { town } from '../../src/scenes/city/town.ts';
import { SKY, WING } from '../../src/scenes/city/sites/lixiang/marks/yinyi.ts';
import { TBUILD } from '../../src/vaults/btowers.ts';
import { MISSING } from '../../src/vaults/kit.ts';
import { cells, homes } from '../../src/vaults/lx/cells.ts';
import { CELLS, CX, CZ, POD, Q, STAR, pod, sec as shaft, tow } from '../../src/vaults/lx/cells.spec.ts';
import { chicken } from '../../src/vaults/lx/chicken.ts';
import { CHICKEN, D as KD, H as KH, K, STAIR, VOID, W as KW, Y0 as KY } from '../../src/vaults/lx/chicken.spec.ts';
import { duandian } from '../../src/vaults/lx/duandian.ts';
import { D, DUANDIAN } from '../../src/vaults/lx/duandian.spec.ts';
import { I, IDEAL, Z0, base, cutOf, lid } from '../../src/vaults/lx/ideal.spec.ts';
import { ideal } from '../../src/vaults/lx/ideal.ts';
import { CA, CB, MANSIONS, V, sec } from '../../src/vaults/lx/mansions.spec.ts';
import { mansions } from '../../src/vaults/lx/mansions.ts';
import { YINYI, Y, cutAt, foil } from '../../src/vaults/lx/yinyi.spec.ts';
import { yinyi } from '../../src/vaults/lx/yinyi.ts';
import { TOWERS } from '../../src/vaults/stowers.ts';

const PARTS: Record<string, Record<string, unknown>> = { duandian, yinyi, ideal, mansions, cells, chicken };

/** 通高的大厅、整片的场地：别的房间本来就在它们里面。端点集团的塔芯和外环同高并排，不查 */
const NEST: Record<string, string[]> = { fusion: ['堆厅', '厂区'], intake: ['厂区'], uni: ['大厅'], ruyue: ['大厅'], airport: ['机位'] }; const nest = (id: string, a: string, b: string) => id === 'duandian' || !!NEST[id]?.some(t => t === a || t === b);
test('每座楼的楼层表自洽：同一处的楼层不重叠，房间标注落在自己那一层里', () => {
  for (const s of TOWERS) {
    assert.ok(TBUILD[s.id], `${s.id} 没有登记画法`); const R = s.levels.map(l => s.regions.find(r => r.level === l.k)!);
    s.levels.forEach((l, i) => { const a = R[i]; assert.ok(l.tag.length <= 5, `${s.id} 的按钮字太长：${l.tag}`); assert.ok(l.y + l.h <= s.tower!.top, `${s.id} ${l.tag} 高过切口`);
      for (const [n, x, z] of s.rooms[l.k]) assert.ok(x >= a.x0 && x <= a.x0 + a.w && z >= a.z0 && z <= a.z0 + a.d, `${s.id} ${l.tag} 的“${n}”在楼外`);
      s.levels.forEach((m, j) => { if (j <= i) return; const b = R[j], over = (p: number, q: number, u: number, v: number) => Math.min(p + q, u + v) - Math.max(p, u); if (l.y < m.y + m.h - .11 && m.y < l.y + l.h - .11 && !nest(s.id, l.tag, m.tag)) assert.ok(Math.min(over(a.x0, a.w, b.x0, b.w), over(a.z0, a.d, b.z0, b.d)) <= 2.01, `${s.id}：${l.tag} 和 ${m.tag} 重叠`); });
    });
    assert.equal(new Set(s.levels.map(l => l.tag)).size, s.levels.length, `${s.id} 有重名的楼层`);
    const p = PARTS[s.id]; if (p) assert.deepEqual(Object.keys(p).sort(), s.levels.map(l => l.tag).sort(), `${s.id} 的画法和楼层表对不上`);
  }
});

test('端点集团：环、核心和花园楼板的尺寸和外观一致', () => {
  assert.deepEqual([D.H, D.c, D.w, D.b, D.y0, D.y1, D.Y], [DP.H, DP.c, DP.w, DP.b, DP.y0, DP.y1, Y1]); assert.deepEqual([...D.hang], HANG);
  const at = (t: string) => DUANDIAN.levels.find(l => l.tag === t)!; for (const [t, i] of [['花园一', 0], ['花园二', 1], ['花园三', 2]] as const) assert.equal(at(t).y, HANG[i]);
  assert.ok(at('网关层').y + at('网关层').h <= DP.y1 + .5, '机房高过了核心'); assert.ok(at('智脑').y >= DP.y0, '智脑低过了核心');
});

test('端点集团：智脑、体验厅、大厅能生成，字都在字库里，三角数在预算内', () => {
  for (const t of ['智脑', '体验厅', '大厅']) { const { chunks, baked } = TBUILD.duandian(DUANDIAN.levels.find(l => l.tag === t)!.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${t} 有坏点`); } assert.ok(baked.length && n > 3e4 && n < 34e5, `${t} ${n | 0} 三角`); }
  assert.deepEqual([...MISSING], []);
});

test('银翼集团：两片翼、空中花园的尺寸和外观一致，电梯井在每一层都落在翼里', () => {
  assert.deepEqual([Y.H, Y.h, Y.a, Y.b, [...Y.sky]], [WING.H, WING.h, WING.a, WING.b, SKY]);
  for (const t of ['空中大堂', '行走试验', '试验舱', '指挥中心', '地图厅']) assert.ok(SKY.includes(YINYI.levels.find(l => l.tag === t)!.y + 12), `${t} 上面的花园对不上`);
  for (const l of YINYI.levels) for (const e of [-1, 1] as const) { const y = l.y + l.h; if (y > (e < 0 ? Y.H : Y.h)) continue; const g = foil(e, y), c = cutAt(y); assert.ok(g.f - c > 9 && c - g.b > 9, `${l.tag} 的电梯井出了翼`); }
});

test('银翼集团：大厅、总装厅、指挥中心、飞行甲板能生成，三角数在预算内；相同的实例网格只记一份', () => {
  const seen = new Map<string, number>(); let all = 0, own = 0;
  for (const t of ['大厅', '总装厅', '指挥中心', '飞行甲板']) { const { chunks, baked } = TBUILD.yinyi(YINYI.levels.find(l => l.tag === t)!.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${t} 有坏点`); if (!c.same) continue; const v = c.pos.length; if (v) { all += v; if (!seen.has(c.same)) own += v; else assert.equal(seen.get(c.same), v); seen.set(c.same, v); } else assert.ok(seen.has(c.same), `${t} 的 ${c.key} 找不到共用的网格`); } assert.ok(baked.length && n > 1e4 && n < 34e5, `${t} ${n | 0} 三角`); }
  assert.ok(own < all * .9, '几层之间没有共用网格'); assert.deepEqual([...MISSING], []);
});

test('理想集团总部：柱网、十格模块、错开的距离和外观一致，剖面都落在核心筒里', () => {
  assert.deepEqual([I.a, I.b, I.n, I.bay, I.gap], [ID.a, ID.b, ID.n, BAY, ID.gap]); assert.deepEqual([...I.push], PUSH);
  for (let i = 0; i < I.n; i++) assert.ok(Math.abs(cutOf(i)) < I.cb - 1, `第 ${i + 1} 格的剖面出了核心筒`);
  // 每一格的楼层从下到上接得上，不重叠也不漏；空着的那一格只有吊装层
  for (let i = 0; i < I.n; i++) { if (i === I.gap) continue; const ls = IDEAL.levels.filter(l => l.y >= base(i) - .1 && l.y < lid(i)).sort((a, b) => a.y - b.y); let y = base(i); for (const l of ls) { assert.ok(Math.abs(l.y - y) < .06, `${l.tag} 离地 ${l.y}，应该是 ${y}`); y = l.y + l.h; } assert.ok(y > lid(i) - 8 && y <= lid(i) + .1, `第 ${i + 1} 格到 ${y}`); }
  for (const l of IDEAL.levels) for (const [n, x, z] of IDEAL.rooms[l.k] ?? []) assert.ok(Math.abs(x) < 142 && Math.abs(z - Z0) < 140, `${l.tag} 的“${n}”标在楼外`);
});

test('理想集团总部：几层挑出来生成一遍，没有坏点，三角数在预算里', () => {
  for (const t of ['吊装层', '连廊站', '结构大厅', '公寓层']) { const { chunks, baked } = TBUILD.ideal(IDEAL.levels.find(l => l.tag === t)!.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${t} 有坏点`); } assert.ok(baked.length && n > 1e4 && n < 34e5, `${t} ${n | 0} 三角`); }
  assert.deepEqual([...MISSING], []);
});

test('云海豪宅：两座塔、连桥、尖顶和城里那栋楼一致，楼层从地面到塔顶接得上，电梯井落在塔里', () => {
  const T = town('lixiang')!, all = T.cells().flatMap(c => T.buildings(c)), b = all.filter(q => Math.hypot(q.x - V.x, q.z - V.z) < 1).sort((p, q) => q.h - p.h)[0]; assert.ok(b, '城里找不到这栋楼'); const f = form(b), near = (p: number, q: number, n: string) => assert.ok(Math.abs(p - q) < .06, `${n}：${p} 对 ${q}`);
  near(Math.atan2(b.uz, b.ux), V.turn, '朝向'); near(b.a, V.a, '底座半宽'); near(b.b, V.b, '底座半深');
  for (const e of [-1, 1]) { const g = f.segs.find(q => q.p[0] * e > 1)!, lo = sec(e, V.base), hi = sec(e, e > 0 ? V.high : V.low); assert.ok(g, '少一座塔'); near(g.y0, V.base, '塔脚'); near(g.y1, e > 0 ? V.high : V.low, '塔高'); [lo.x, 0, lo.a, lo.b].forEach((v, i) => near(g.p[i], v, `塔脚 ${i}`)); [hi.x, 0, hi.a, hi.b].forEach((v, i) => near(g.q[i], v, `塔顶 ${i}`)); }
  const br = f.segs.filter(q => q.p[0] === 0 && q.y0 > V.base); assert.equal(br.length, V.bridge.length); br.sort((p, q) => p.y0 - q.y0).forEach((q, i) => { near(q.y0, V.bridge[i], '连桥'); near(q.y1 - q.y0, V.bh, '连桥高'); near(q.p[3], V.bb, '连桥半宽'); });
  const ls = MANSIONS.levels.filter(l => l.tag !== '矮塔花园').sort((p, q) => p.y - q.y); let y = .3; for (const l of ls) { const g = MANSIONS.regions.find(r => r.level === l.k)!; near(l.y, y, l.tag); y = l.y + l.h; assert.ok(g, l.tag); } near(y, V.high + V.tip, '顶');
  for (const e of [-1, 1]) { const q = sec(e, e > 0 ? V.high : V.low); assert.ok(q.a - CA > 8 && q.b - CB > 8, '电梯井太靠外'); }
});

test('云海豪宅：几层挑出来生成一遍，没有坏点，三角数在预算里，字都在字库里', () => {
  for (const t of ['起居厅', '豪宅层', '客房层', '空中泳池', '大堂']) { const { chunks, baked } = TBUILD.mansions(MANSIONS.levels.find(l => l.tag === t)!.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${t} 有坏点`); } assert.ok(baked.length && n > 1e4 && n < 34e5, `${t} ${n | 0} 三角`); }
  assert.deepEqual([...MISSING], []);
});

test('没有窗户的小公寓：裙房一层层往后退、塔楼收分和城里那栋楼一致，二十平米的房间都在外墙里面', () => {
  const T = town('lixiang')!, all = T.cells().flatMap(c => T.buildings(c)).filter(q => Math.hypot(q.x - Q.x, q.z - Q.z) < 4), near = (p: number, q: number, n: string, e = .06) => assert.ok(Math.abs(p - q) < e, `${n}：${p} 对 ${q}`);
  const base = all.find(q => q.tag === 'neat')!, spire = all.find(q => q.tag === 'spire')!; assert.ok(base && spire, '城里找不到这栋楼'); near(base.a, Q.a, '裙房半宽'); near(base.b, Q.b, '裙房半深'); near(base.h, Q.pod, '裙房高'); near(spire.h, Q.high, '塔高'); near(Math.atan2(base.uz, base.ux), Q.turn, '朝向', .001);
  const dx = spire.x - base.x, dz = spire.z - base.z; near(dx * base.ux + dz * base.uz, Q.tx, '塔楼左右'); near(-dx * base.uz + dz * base.ux, Q.tz, '塔楼前后');
  const f = form(base).segs; for (const [y, x, z, a, b] of POD) { const g = f.find(q => q.y0 <= y + .1 && q.y1 > y + .1 && Math.abs(q.p[2] - a) < .1)!; assert.ok(g, `裙房 ${y} 米处对不上`); [x, z, a, b].forEach((v, i) => near(g.p[i], v, `裙房 ${y} 米 ${i}`)); }
  for (const g of form(spire).segs.filter(q => q.y1 <= Q.high + .1 && q.y1 - q.y0 > 5)) { const lo = shaft(g.y0 + .001), hi = shaft(g.y1 - .001); [lo.a, lo.b].forEach((v, i) => near(g.p[i + 2], v, `塔脚 ${i}`)); [hi.a, hi.b].forEach((v, i) => near(g.q[i + 2], v, `塔顶 ${i}`)); }
  let y = .3; for (const l of [...CELLS.levels].sort((p, q) => p.y - q.y)) { near(l.y, y, l.tag); y = l.y + l.h; } near(y, Q.high + Q.tip, '顶');
  for (const y of [18.4, 23, 27.6]) { const l = homes(y), W = [pod(y)!, tow(y)], inside = (x: number, z: number) => W.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]); assert.ok(l.length > 90, `${y} 米只有 ${l.length} 间`); for (const q of l) { for (const [u, t] of [[-2, -2.5], [2, -2.5], [2, 2.5], [-2, 2.5]]) assert.ok(inside(q.x + u, q.z + t), `(${q.x}, ${q.z}) 出了外墙`); assert.ok(Math.abs(q.x - Q.tx) > CX + 2 || Math.abs(q.z - Q.tz) > CZ + 2.5, '房间压在电梯筒上'); } }
  assert.ok(homes(27.6).some(q => q.x === STAR[0] && q.z === STAR[1] && q.v === 0), '903 章那一间不见了');
});

test('没有窗户的小公寓：每一层生成一遍，没有坏点，三角数在预算里，字都在字库里', () => {
  for (const l of CELLS.levels) { const { chunks, baked } = TBUILD.cells(l.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${l.tag} 有坏点`); } assert.ok(baked.length && n > 1e4 && n < 34e5, `${l.tag} ${n | 0} 三角`); }
  assert.deepEqual([...MISSING], []);
});

test('肯打鸡：店在中央广场边那排矮楼的街角里，正面和侧面贴着楼的外墙，第 514 章才开业', () => {
  const T = town('lixiang') as unknown as { s: { places: { id: string; blds(ch: number): { x: number; z: number; ux: number; uz: number; a: number; b: number; h: number }[] }[] } };
  const o = T.s.places.flatMap(q => q.blds(630)).sort((p, q) => Math.hypot(p.x - K.x, p.z - K.z) - Math.hypot(q.x - K.x, q.z - K.z))[0], near = (p: number, q: number, w: string, e = .02) => assert.ok(Math.abs(p - q) < e, `${w} ${p} / ${q}`);
  near(o.x, K.x, '中心 x'); near(o.z, K.z, '中心 z'); near(Math.atan2(o.uz, o.ux), K.turn, '朝向', .001); near(o.a, K.a, '半长'); near(o.b, K.b, '半宽'); near(o.h, K.h, '高');
  near(K.sx + KW, o.a, '侧面', .02); near(K.sz + KD, o.b, '正面', .02); const at = CHICKEN.at!; near((at.x - o.x) * o.ux + (at.z - o.z) * o.uz, K.sx, '店面中心沿长边'); near(-(at.x - o.x) * o.uz + (at.z - o.z) * o.ux, K.sz, '店面中心沿短边');
  assert.equal(CHICKEN.since, 514); let y = KY; for (const l of [...CHICKEN.levels].sort((p, q) => p.y - q.y)) { near(l.y, y, l.tag); y = l.y + l.h; } assert.ok(y <= 24.01 && KH * 2 < o.h);
  for (const [x0, z0, x1, z1] of [VOID, STAIR]) assert.ok(x0 > -KW && x1 < KW && z0 > -KD && z1 < KD && x0 < x1 && z0 < z1); assert.ok(VOID[1] > STAIR[3], '通高和楼梯洞不重叠');
});

test('肯打鸡：每一层生成一遍，没有坏点，三角数在预算里，字都在字库里', () => {
  let sum = 0; for (const l of CHICKEN.levels) { const { chunks, baked } = TBUILD.chicken(l.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${l.tag} 有坏点`); } assert.ok(baked.length && n > 1e4, `${l.tag} ${n | 0} 三角`); sum += n; }
  assert.ok(sum < 34e5, `共 ${sum | 0} 三角`); assert.equal([...MISSING].join(''), '');
});
