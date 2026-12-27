// 理想城内部剖面：楼层表是否自洽，和城市里的外观尺寸是否一致，每层是否都有画法
import assert from 'node:assert/strict';
import test from 'node:test';
import { DP, HANG, Y1 } from '../../src/scenes/city/sites/lixiang/marks/duandian.ts';
import { BAY, ID, PUSH } from '../../src/scenes/city/sites/lixiang/marks/ideal.ts';
import { PETALS, petal } from '../../src/scenes/city/sites/lixiang/marks/shape.ts';
import { LOT } from '../../src/scenes/city/sites/lixiang/plan.ts';
import { form } from '../../src/scenes/city/mega.ts';
import { town } from '../../src/scenes/city/town.ts';
import { SKY, WING } from '../../src/scenes/city/sites/lixiang/marks/yinyi.ts';
import { TBUILD } from '../../src/vaults/btowers.ts';
import { MISSING } from '../../src/vaults/kit.ts';
import * as CELL from '../../src/scenes/city/sites/lixiang/marks/cells.ts';
import * as CHICK from '../../src/scenes/city/sites/lixiang/marks/chicken.ts';
import * as COFFEE from '../../src/scenes/city/sites/lixiang/marks/cafe.ts';
import { cells, homes, inside } from '../../src/vaults/lx/cells.ts';
import { B as HUT, CELLS, CX, CZ, POD, SC, STAR, SX, TIP, TOW } from '../../src/vaults/lx/cells.spec.ts';
import { chicken } from '../../src/vaults/lx/chicken.ts';
import { cafe } from '../../src/vaults/lx/cafe.ts';
import * as CF from '../../src/vaults/lx/cafe.spec.ts';
import { CHICKEN, E as KE, F1, F2, G as KG, S as KS, STAIRS, TOP, UP, ZC } from '../../src/vaults/lx/chicken.spec.ts';
import { duandian } from '../../src/vaults/lx/duandian.ts';
import { D, DUANDIAN } from '../../src/vaults/lx/duandian.spec.ts';
import { I, IDEAL, Z0, base, cutOf, lid } from '../../src/vaults/lx/ideal.spec.ts';
import { ideal } from '../../src/vaults/lx/ideal.ts';
import { CA, CB, MANSIONS, V, sec } from '../../src/vaults/lx/mansions.spec.ts';
import { mansions } from '../../src/vaults/lx/mansions.ts';
import { YINYI, Y, cutAt, foil } from '../../src/vaults/lx/yinyi.spec.ts';
import { yinyi } from '../../src/vaults/lx/yinyi.ts';
import { COLS, HALLS, HANGAR, HANGAR_AT, OFFICE, industry as PLANT } from '../../src/scenes/city/sites/lixiang/marks/industry.ts';
import * as FAC from '../../src/vaults/lx/industry.spec.ts';
import { works } from '../../src/vaults/lx/industry.ts';
import { Skin } from '../../src/vaults/lx/shell.ts';
import { DECK } from '../../src/scenes/city/sites/lixiang/plan.ts';
import { RIMS } from '../../src/scenes/city/sites/lixiang/rim.ts';
import * as CLF from '../../src/vaults/lx/cliff.spec.ts';
import { cliff } from '../../src/vaults/lx/cliff.ts';
import { skin as cliffSkin } from '../../src/vaults/lx/cliffkit.ts';
import { HOIST } from '../../src/vaults/lx/cliffdeep.ts';
import { TOWERS } from '../../src/vaults/stowers.ts';

const centre = (p: [number, number][]) => [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2];
const PARTS: Record<string, Record<string, unknown>> = { duandian, yinyi, ideal, mansions, cells, chicken, cafe, industry: works, cliff };

/** 通高的大厅、整片的场地：别的房间本来就在它们里面。端点集团的塔芯和外环同高并排，不查 */
const NEST: Record<string, string[]> = { fusion: ['堆厅', '厂区'], intake: ['厂区'], uni: ['大厅'], ruyue: ['大厅'], airport: ['机位'], industry: ['厂区', '管廊'], /* 东边大厅高 16 米，住处和主塔叠在旁边 */ ptchengbao: ['宴会厅'] }; const nest = (id: string, a: string, b: string) => id === 'duandian' || !!NEST[id]?.some(t => t === a || t === b);
test('每座楼的楼层表自洽：同一处的楼层不重叠，房间标注落在自己那一层里', () => {
  for (const s of TOWERS) {
    assert.ok(TBUILD[s.id], `${s.id} 没有登记画法`); const R = s.levels.map(l => { const q = s.regions.filter(r => r.level === l.k), x0 = Math.min(...q.map(r => r.x0)), z0 = Math.min(...q.map(r => r.z0)); return { x0, z0, w: Math.max(...q.map(r => r.x0 + r.w)) - x0, d: Math.max(...q.map(r => r.z0 + r.d)) - z0 }; });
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

test('云海豪宅：站在自己的地块上，露台接在对的楼层，楼层从地面到塔顶接得上，电梯井落在塔里', () => {
  const near = (p: number, q: number, n: string) => assert.ok(Math.abs(p - q) < .06, `${n}：${p} 对 ${q}`), c = centre(LOT.mansions); assert.ok(Math.hypot(V.x - c[0], V.z - c[1]) < 20, '楼不在地块中间');
  for (const q of PETALS) { const l = MANSIONS.levels.find(l => Math.abs(l.y - q.y) < .06)!, g = MANSIONS.regions.find(r => r.level === l?.k)!; assert.ok(l, `${q.y} 米的露台没有接在楼面上`); const x = sec(1, q.y).x; for (const [u, v] of petal(q, 12)) { const X = x + Math.cos(q.w) * u - Math.sin(q.w) * v, Z = Math.sin(q.w) * u + Math.cos(q.w) * v; assert.ok(X > g.x0 && X < g.x0 + g.w && Z > g.z0 && Z < g.z0 + g.d, `${l.tag} 的露台伸出了光照范围`); } }
  const ls = MANSIONS.levels.filter(l => l.tag !== '矮塔花园').sort((p, q) => p.y - q.y); let y = .3; for (const l of ls) { const g = MANSIONS.regions.find(r => r.level === l.k)!; near(l.y, y, l.tag); y = l.y + l.h; assert.ok(g, l.tag); } near(y, V.high + V.tip, '顶');
  for (const e of [-1, 1]) { const q = sec(e, e > 0 ? V.high : V.low); assert.ok(q.a - CA > 8 && q.b - CB > 8, '电梯井太靠外'); }
});

test('云海豪宅：几层挑出来生成一遍，没有坏点，三角数在预算里，字都在字库里', () => {
  for (const t of ['起居厅', '豪宅层', '客房层', '空中泳池', '大堂']) { const { chunks, baked } = TBUILD.mansions(MANSIONS.levels.find(l => l.tag === t)!.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${t} 有坏点`); } assert.ok(baked.length && n > 1e4 && n < 34e5, `${t} ${n | 0} 三角`); }
  assert.deepEqual([...MISSING], []);
});

test('没有窗户的小公寓：楼身和城里手工做的外观一致，位置和朝向取自地块，二十平米的房间都在外墙里面', () => {
  const near = (p: number, q: number, n: string, e = .01) => assert.ok(Math.abs(p - q) < e, `${n}：${p} 对 ${q}`), m = CELL.MAIN, p = LOT.cells, r = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), c = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2];
  near(CELLS.at!.x, c[0] + Math.cos(r) * m.s - Math.sin(r) * m.t, '中心 x', .05); near(CELLS.at!.z, c[1] + Math.sin(r) * m.s + Math.cos(r) * m.t, '中心 z', .05); near(CELLS.turn!, r, '朝向', .0005);
  near(POD.a, m.a, '无窗段半长'); near(POD.b, m.b, '无窗段半宽'); near(POD.R, m.R, '圆角'); near(TOW.a, m.ta, '有窗段半长'); near(TOW.b, m.tb, '有窗段半宽'); near(TIP.a, m.ta - CELL.IN, '收进去的半长'); near(TIP.b, m.tb - CELL.IN, '收进去的半宽');
  near(HUT.y0, CELL.Y0, '门厅高'); near(HUT.fh, CELL.FH, '小间层高'); near(HUT.fl, m.fl, '无窗层数'); near(HUT.yT, CELL.TOPY(m), '有窗段底'); near(HUT.step, CELL.STEP, '每段高'); near(HUT.segs, CELL.segs(m), '段数'); near(HUT.top, CELL.TOPY(m) + CELL.segs(m) * CELL.STEP, '屋面'); near(HUT.tip, CELL.TOPY(m) + (Math.floor(CELL.segs(m) * CELL.NECK) + 1) * CELL.STEP, '往里收的高度');
  let y = .3; for (const l of [...CELLS.levels].sort((a, b) => a.y - b.y)) { near(l.y, y, l.tag, .65); y = l.y + l.h; } near(y, HUT.top, '顶'); const f = CELLS.levels.filter(l => l.y >= CELL.Y0 && l.y + l.h <= CELL.TOPY(m) + .01).reduce((a, l) => a + l.h, 0); near(f, m.fl * CELL.FH, '无窗段总高');
  const H = homes(); assert.ok(H.length > 370, `只有 ${H.length} 间`); near(CELL.W * CELL.DP, 20, '一间的面积');
  for (const q of H) { const w = Math.abs(Math.sin(q.r)) > .5 ? [2.5, 2] : [2, 2.5]; for (const [u, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.ok(inside(POD, q.x + u * w[0], q.z + t * w[1]), `(${q.x}, ${q.z}) 出了外墙`); for (const [x, b] of [[0, CX], [-SX, SC], [SX, SC]]) assert.ok(Math.abs(q.x - x) > b + 2 || Math.abs(q.z) > CZ + 2.5, '房间压在电梯筒上'); }
  for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) { const a = H[i], b = H[j], A = Math.abs(Math.sin(a.r)) > .5, B = Math.abs(Math.sin(b.r)) > .5; assert.ok(Math.abs(a.x - b.x) > (A ? 2.5 : 2) + (B ? 2.5 : 2) - .01 || Math.abs(a.z - b.z) > (A ? 2 : 2.5) + (B ? 2 : 2.5) - .01, `两间叠在一起 (${a.x}, ${a.z})`); }
  assert.ok(H.some(q => q.x === STAR[0] && q.z === STAR[1] && q.v === 0), '903 章那一间不见了');
});

test('没有窗户的小公寓：每一层生成一遍，没有坏点，三角数在预算里，字都在字库里', () => {
  for (const l of CELLS.levels) { const { chunks, baked } = TBUILD.cells(l.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${l.tag} 有坏点`); } assert.ok(baked.length && n > 1e4 && n < 34e5, `${l.tag} ${n | 0} 三角`); }
  assert.deepEqual([...MISSING], []);
});

test('肯打鸡：外墙、楼面和屋檐与城里手工做的外观一致，位置和朝向取自地块，第 514 章才开业', () => {
  const near = (p: number, q: number, w: string, e = .01) => assert.ok(Math.abs(p - q) < e, `${w} ${p} / ${q}`), Q = CHICK.Q, p = LOT.chicken, r = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), c = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], t = Q.t + ZC, at = CHICKEN.at!;
  near(at.x, c[0] + Math.cos(r) * Q.s - Math.sin(r) * t, '中心 x', .05); near(at.z, c[1] + Math.sin(r) * Q.s + Math.cos(r) * t, '中心 z', .05); near(CHICKEN.turn!, r, '朝向', .0005); near(KS.a, Q.a, '半长'); near(KS.b, Q.b, '半宽'); near(KS.R, Q.R, '圆角'); near(F1, CHICK.F1, '一楼'); near(F2, CHICK.F2, '二楼'); near(TOP, CHICK.TOP, '屋面'); near(KG.a, Q.a - 1.1, '玻璃'); near(KE.a, Q.a + 1.6, '屋檐');
  assert.equal(CHICKEN.since, 514); let y = F1 + UP; for (const l of [...CHICKEN.levels].sort((p, q) => p.y - q.y)) { near(l.y, y, l.tag); y = l.y + l.h; } assert.ok(y <= 22);
  for (const [x0, z0, x1, z1] of STAIRS) assert.ok(x0 > -KG.a && x1 < KG.a && z0 > -KG.b && z1 < KG.b && x0 < x1 && z0 < z1);
});

test('肯打鸡：每一层生成一遍，没有坏点，三角数在预算里，字都在字库里', () => {
  let sum = 0; for (const l of CHICKEN.levels) { const { chunks, baked } = TBUILD.chicken(l.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${l.tag} 有坏点`); } assert.ok(baked.length && n > 1e4, `${l.tag} ${n | 0} 三角`); sum += n; }
  assert.ok(sum < 34e5, `共 ${sum | 0} 三角`); assert.equal([...MISSING].join(''), '');
});

test('赛博朋克咖啡厅：屋子的尺寸、楼面和平台与城里手工做的外观一致，位置和朝向取自地块', () => {
  const near = (p: number, q: number, w: string, e = .01) => assert.ok(Math.abs(p - q) < e, `${w} ${p} / ${q}`), p = LOT.cafe, r = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), c = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], { CAFE } = CF, at = CAFE.at!;
  near(at.x, c[0] - Math.sin(r) * CF.TC, '中心 x', .05); near(at.z, c[1] + Math.cos(r) * CF.TC, '中心 z', .05); near(CAFE.turn!, r, '朝向', .0005); near(CF.A, COFFEE.A, '半长'); near(CF.T0, COFFEE.T0, '后墙'); near(CF.T1, COFFEE.T1, '窗'); near(CF.F, COFFEE.F, '地板'); near(CF.F + CF.H, COFFEE.Y1, '顶棚');
  let y = CF.G0 + CF.UP; for (const l of [...CAFE.levels].sort((p, q) => p.y - q.y)) { near(l.y, y, l.tag); y = l.y + l.h; }
  // 店堂的光照分四块：不重叠，合起来盖住整个平台，屋里的那块刚好是屋子
  const R = CAFE.regions.filter(r => r.level === 2), z = (t: number) => t - CF.TC; assert.equal(R.length, 4); for (const [i, a] of R.entries()) for (const b of R.slice(i + 1)) assert.ok(a.x0 + a.w <= b.x0 + .01 || b.x0 + b.w <= a.x0 + .01 || a.z0 + a.d <= b.z0 + .01 || b.z0 + b.d <= a.z0 + .01, '光照区重叠');
  for (const [s, t] of [[0, 17], [-19, 9], [19, 23], [0, 26], [-43, 27], [43, 27], [0, 45.5], [-30, 12], [30, 12]]) assert.ok(R.some(r => s > r.x0 && s < r.x0 + r.w && z(t) > r.z0 && z(t) < r.z0 + r.d), `(${s}, ${t}) 没有光照`);
});

test('赛博朋克咖啡厅：每一层生成一遍，没有坏点，三角数在预算里，字都在字库里', () => {
  let sum = 0; for (const l of CF.CAFE.levels) { const { chunks, baked } = TBUILD.cafe(l.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${l.tag} 有坏点`); } assert.ok(baked.length === (l.tag === '店堂' ? 4 : 1) && n > 1e4, `${l.tag} ${n | 0} 三角`); sum += n; }
  assert.ok(sum < 34e5, `共 ${sum | 0} 三角`); assert.equal([...MISSING].join(''), '');
});
test('工业区：厂房、材料塔、办公楼、装配大厅的位置和尺寸就是城里那片厂区', () => {
  assert.deepEqual([FAC.F.cai, FAC.F.dian, FAC.F.ji], HALLS.map(h => h.slice(0, 5))); assert.deepEqual(FAC.T, COLS); assert.deepEqual([...FAC.O], OFFICE.slice(0, 2)); assert.deepEqual([FAC.H.x, FAC.H.z], HANGAR_AT); for (const q of ['a', 'b', 'H', 'dw', 'dh'] as const) assert.equal(FAC.H[q], HANGAR[q], q);
  const S = FAC.INDUSTRY, g = S.at!, q = LOT.industry, mid = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; assert.ok(Math.hypot(g.x - mid[0], g.z - mid[1]) < .01, '中心不在地块正中');
  /* 直接量城里的网格：厂房外壳、塔和装配大厅的范围要和剖面里的数对得上 */ const k = new Skin(PLANT, 1100, [g.x, g.z], S.turn!), box = (i: number) => { const b = [1e9, -1e9, 1e9, -1e9, -1e9]; for (const t of k.tris(i)) for (const [x, y, z] of t.p) { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); b[4] = Math.max(b[4], y); } return b; };
  for (const f of [FAC.F.cai, FAC.F.dian, FAC.F.ji]) { const b = box(k.find(f[0], f[1], Math.hypot(f[2], f[3]))); assert.ok(Math.abs((b[0] + b[1]) / 2 - f[0]) < 1.5 && Math.abs(b[1] - b[0] - f[2] * 2) < 5 && b[4] > f[4] && b[4] < f[4] + 10 /* 屋顶的滤风罩 */, `厂房 ${f}：${b.map(v => v.toFixed(1))}`); }
  for (const t of FAC.T) { const b = box(k.find(t[0], t[1], 20)); assert.ok(Math.abs((b[0] + b[1]) / 2 - t[0]) < 1.5 && b[4] > t[3] - 1 && b[4] < t[3] + 12, `塔 ${t}：${b.map(v => v.toFixed(1))}`); }
  for (const l of S.levels) { const r = S.regions[l.k - 1]; assert.ok(r.x0 >= -422 && r.x0 + r.w <= 422 && r.z0 >= -292 && r.z0 + r.d <= 292, `${l.tag} 出了地块`); }
});
test('工业区：每层都能生成，没有坏点，没有缺字', () => {
  MISSING.clear(); for (const l of FAC.INDUSTRY.levels) { const { chunks, baked } = TBUILD.industry(l.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${l.tag} 有坏点`); } assert.ok(baked.length && n > 6e3 && n < 1.2e6, `${l.tag} ${n | 0} 三角`); } assert.deepEqual([...MISSING], []);
});

test('外围连体大厦：四栋楼、尖碑、层高和楼顶的炮、停机坪、闸门，就是城里那一段城缘', () => {
  const S = CLF.CLIFF, g = S.at!, t = S.turn!, c = Math.cos(t), d = Math.sin(t), near = (p: number, q: number, n: string, e = .02) => assert.ok(Math.abs(p - q) <= e, `${n}：剖面 ${p}，城里 ${q}`);
  const all = RIMS[CLF.EDGE].era(630).blds.map(b => { const X = b.x - g.x, Z = b.z - g.z; return { x: X * c + Z * d, z: -X * d + Z * c, a: b.a, b: b.b, top: b.h + (b.y ?? 0) - DECK, sty: b.sty }; }).filter(b => Math.abs(b.x) < 200); assert.equal(all.length, 5, '这一段城里是四栋楼加一座尖碑');
  for (const id of ['s', 'g', 'f', 'p'] as const) { const q = CLF.B[id], b = all.find(e => e.sty === 'clear' && Math.abs(e.x - q.x) < 1)!; assert.ok(b, `城里找不到 ${id}`); for (const e of ['x', 'z', 'a', 'b'] as const) near(q[e], b[e], `${id}.${e}`); near(q.top, b.top, `${id} 的楼顶`, CLF.FOOT + .02); }
  const sp = all.find(e => e.sty === 'brace')!; near(CLF.SP.x, sp.x, '尖碑 x'); near(CLF.SP.z, sp.z, '尖碑 z'); near(CLF.SP.top, sp.top, '尖碑顶', CLF.FOOT + .02);
  /* 尖碑的粗细直接量城里的网格 */ const k = cliffSkin(), tris = k.s.tris(k.spire), wide = (y: number) => { let x = 0, z = 0; for (const { p } of tris) for (let i = 0; i < 3; i++) { const u = p[i], v = p[(i + 1) % 3], f = (y - u[1]) / (v[1] - u[1]); if (!(f >= 0 && f <= 1)) continue; x = Math.max(x, Math.abs(u[0] + (v[0] - u[0]) * f - CLF.SP.x)); z = Math.max(z, Math.abs(u[2] + (v[2] - u[2]) * f - CLF.SP.z)); } return [x, z]; };
  for (const y of [0, 150, 300]) { const [x, z] = wide(y + DECK), s = CLF.sec(y); assert.ok(x > s.a - .5 && x < s.a + 2.5 && z > s.b - .5 && z < s.b + 2.5, `尖碑 ${y} 米高处：剖面 ${s.a.toFixed(1)}×${s.b.toFixed(1)}，城里（连外面的斜撑）${x.toFixed(1)}×${z.toFixed(1)}`); }
  const box = (i: number) => { const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (const e of k.s.tris(i)) for (const p of e.p) for (let a = 0; a < 3; a++) { b[a * 2] = Math.min(b[a * 2], p[a]); b[a * 2 + 1] = Math.max(b[a * 2 + 1], p[a]); } return b; };
  const gun = box(k.gun), pad = box(k.pad); near((gun[0] + gun[1]) / 2, CLF.GUN[0], '炮的左右', 1.5); assert.ok(gun[2] - DECK > CLF.B.g.top - 1 && gun[4] < CLF.GUN[1] && gun[5] > CLF.GUN[1] + 40, '炮不在闸门楼顶上、或者没有朝着平原'); near((pad[0] + pad[1]) / 2, CLF.PAD[0], '停机坪左右', .5); near((pad[4] + pad[5]) / 2, CLF.PAD[1], '停机坪前后', .5);
  /* 楼面落在外墙的层线上：城里 4.8 米一层；楼层不穿过楼顶 */ for (const l of S.levels) { const r = S.regions[l.k - 1], n = (l.y + DECK - CLF.FOOT) / CLF.STEP, roof = ['停机坪', '炮台', '花园', '空中厅', '塔尖', '阻尼球', '尖碑住宅', '隔震层', '闸门', '水厂', '检疫仓'].includes(l.tag); assert.ok(roof || Math.abs(n - Math.round(n)) < .001, `${l.tag} 的楼面不在层线上：${n}`); if (roof || r.w > 300) continue; const q = Object.values(CLF.B).find(b => r.x0 >= b.x - b.a - .01 && r.x0 + r.w <= b.x + b.a + .01 && r.z0 >= b.z - b.b - .01 && r.z0 + r.d <= b.z + b.b + .01); assert.ok(q, `${l.tag} 出了外墙`); assert.ok(l.y + l.h <= q!.top + .5, `${l.tag} 高过了楼顶`); }
  /* 升货台从闸门层直上街面，两层用的是同一对井 */ for (const [x, z] of HOIST) { const a = S.regions[S.levels.find(l => l.tag === '闸门')!.k - 1]; assert.ok(x - 7 > a.x0 && x + 7 < a.x0 + a.w && z + 7 < a.z0 + a.d && Math.abs(x - CLF.B.g.x) + 7 < CLF.B.g.a, '升货台出了闸门楼'); }
});
test('外围连体大厦：每层都能生成，没有坏点，没有缺字', () => {
  MISSING.clear(); for (const l of CLF.CLIFF.levels) { const { chunks, baked } = TBUILD.cliff(l.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${l.tag} 有坏点`); } assert.ok(baked.length && n > 6e3 && n < 34e5, `${l.tag} ${n | 0} 三角`); } assert.deepEqual([...MISSING], []);
});
