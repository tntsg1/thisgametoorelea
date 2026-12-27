import test from 'node:test';
import assert from 'node:assert/strict';
import { site } from '../../src/shared/geo.ts';
import { LINES, RAIL } from '../../src/scenes/city/plan.ts';
import { drawn, type Line } from '../../src/scenes/city/site.ts';
import { bugela } from '../../src/scenes/city/sites/bugela/index.ts';
import { RAILS } from '../../src/scenes/city/sites/xizhou/plan.ts';
import { build } from '../../src/scenes/land/build.ts';
import { WAGONS, carLights, shuttle, vehicle } from '../../src/scenes/land/cars.ts';
import { buried, link, links, open, seg, since } from '../../src/scenes/land/links.ts';
import { railY as xiongshi } from '../../src/scenes/city/sites/xiongshi/north.ts';
import { RAIL as YINYUE, SITE as YINYUE_AT } from '../../src/scenes/city/sites/yinyue/plan.ts';
import { plain as yinyue } from '../../src/scenes/city/sites/yinyue/land.ts';
import { HWY as HWY7, hwyY } from '../../src/scenes/city/sites/shiluo/plan.ts';
import { RAIL as CHENAI, SITE as CHENAI_AT, plain as chenai } from '../../src/scenes/city/sites/chenai/plan.ts';
import { RAIL as QIDIAN, SITE as QIDIAN_AT, plain as qidian } from '../../src/scenes/city/sites/qidian/plan.ts';
import { RAIL as MAFU, SITE as MAFU_AT, plain as mafu } from '../../src/scenes/city/sites/mafu/plan.ts';
import { ARCH } from '../../src/scenes/land/steel.ts';
import { SLANT } from '../../src/scenes/land/oldbridge.ts';
import { YARD, yardPatch, yardTop } from '../../src/scenes/land/yard.ts';
import { apron, bits, huts, part, parts, spots, things } from '../../src/scenes/land/plan.ts';
import { overlays, patches } from '../../src/scenes/land/terrain.ts';

const off = (id: string, end: 0 | 1, key: string, p: readonly [number, number]) => { const l = link(id), i = end ? l.n - 1 : 0, q = site(key).fromLL(l.lon[i], l.lat[i]); return Math.hypot(q[0] - p[0], q[1] - p[1]); };
test('城际线路和城里的干线接得上', () => {
  const ends = (a: readonly Line[]) => a.filter(l => l.end).map(l => drawn(l).at(-1)!), q = ends([...LINES, ...RAIL]); assert.ok(q.length >= 10);
  for (const id of ['rail_n', 'exp_e', 'exp_w', 'exp_s', 'exp_c', 'exp_nw', 'exp_w2', 'exp_sw']) assert.ok(Math.min(...q.map(e => off(id, 0, 'qingquan:', e))) < 40, id);
  assert.ok(Math.min(...ends(RAILS).map(e => off('rail_n', 1, 'xizhou:', e))) < 40);
});
test('布格拉四个方向的道路接口都接着城际公路', () => {
  const L = bugela.open().lines, e = (id: string, k: 0 | -1) => drawn(L.find(l => l.id === id)!).at(k)!;
  for (const [id, end, p] of [['exp_hn', 0, e('northB', -1)], ['exp_h', 1, e('southOutB', -1)], ['exp_hw', 0, e('skywayA', 0)], ['exp_he', 0, e('skywayB', -1)], ['road_g', 0, e('midB', -1)]] as const) assert.ok(off(id, end, 'bugela:', p) < 40, `${id} ${off(id, end, 'bugela:', p)}`);
});
test('接口处路面和城里一样高，没有坎', () => { let n = 0; for (const l of links()) if (l.ends[0] && !l.t[0]) { n++; assert.ok(Math.abs(l.dg[0]) < .6, `${l.id} ${l.dg[0]}`); } assert.ok(n > 8); });
test('线路的里程、坡度、类型说得通', () => {
  for (const l of links()) { let far = 0, up = 0; for (let i = 0; i + 1 < l.n; i++) { const d = l.s[i + 1] - l.s[i]; assert.ok(d >= 0, l.id); far = Math.max(far, d); if (d > 5) up = Math.max(up, Math.abs(l.y[i + 1] - l.y[i]) / d); assert.ok(l.t[i] <= 2); } assert.ok(far < 460, `${l.id} 点太稀 ${far}`); if (l.kind !== 'power') assert.ok(up < (l.kind === 'rail' ? .035 : .16), `${l.id} 坡度 ${up}`); }
});
test('洞门埋深、桥跨、村落的房子', () => {
  let deep = 0, n = 0; for (const l of links()) { const t = things(l); for (const m of t.mouths) { n++; if (m.dep > 14 || m.dep < 5) deep++; } for (const r of t.runs) assert.ok(r.steel || r.old !== undefined || r.n >= 1 && (r.b - r.a) / r.n < 190, `${l.id} 跨距 ${(r.b - r.a) / r.n}`); for (const s of t.stops) if (s.kind === 'village') assert.ok(huts(l, s).length > 8); } assert.ok(deep / n < .12, `洞门埋得不对的有 ${deep}/${n}`);
});
test('线路小段的面数和数值', () => {
  const L = links(), B = bits(); for (const [lod, cap, step] of [[0, 1500, 23], [1, 9000, 53], [3, 20000, 53]] as const) for (let i = 0; i < B.length; i += step) { const b = B[i]; if (!lod && !b.big) continue; const q = part(b.l, b.c), g = Float32Array.from(spots(q, b.a, b.b, lod), h => h.y - (h.kind === 'pier' ? 15 : 0)), { m } = build({ k: L.indexOf(b.l), c: b.c, a: b.a, b: b.b, lod, g, ch: 900 }); assert.ok(m.ni / 3 <= cap, `${b.l.id}@${b.a | 0} 级别 ${lod} 面数 ${m.ni / 3}`); if (m.ni) { const o = m.done(); assert.ok(Number.isFinite(o.sx) && Number.isFinite(o.sy)); } m.free(); }
  for (const k of WAGONS) { const m = vehicle(k, 3); assert.ok(m.ni / 3 < 4000, k); m.free(); }
});
test('黎明城过来的输电线落在变电站：最后一座塔在线路尽头，场地平整、没有树', () => {
  const l = link('power_n'), q = part(l, parts(l).length - 1), b = bits().filter(e => e.l === l).at(-1)!, h = spots(q, b.a, b.b, 3).at(-1)!; assert.ok(Math.abs(h.s - l.len) < 1); assert.ok(off('power_n', 1, YARD.key, [YARD.x, YARD.z]) < 110);
  for (const [x, z] of [[0, 0], [30, 20], [-30, -20]]) { const g = { h: yardTop() + 2, water: -Infinity, veg: 1, surf: 0, surfW: 0 }; yardPatch.apply(YARD.x + x, YARD.z + z, 700, g); assert.ok(Math.abs(g.h - yardTop()) < .1 && g.veg < .01 && g.surf === 12); }
  const m = build({ k: links().indexOf(l), c: b.c, a: b.a, b: b.b, lod: 3, g: Float32Array.from(spots(q, b.a, b.b, 3), e => e.y), ch: 700 }).m; assert.ok(m.ni / 3 > 6000 && m.ni / 3 < 40000, String(m.ni / 3)); m.free();
});
test('地面改动和贴图的编号不重复', () => { const s = new Set(patches.map(p => p.id)); assert.equal(s.size, patches.length); /* 输电线下没有大树：走廊中间是草，外面照旧 */ { const p = patches.find(q => q.id === 'land:power_n:1')!, q = part(link('power_n'), 1), i = q.x.length >> 1, dx = q.x[i + 1] - q.x[i], dz = q.z[i + 1] - q.z[i], n = Math.hypot(dx, dz), at = (u: number) => { const g: any = { h: 900, water: -Infinity, surf: 0, surfW: 0, veg: 1, ridge: 0, detail: 4 }; p.apply(q.x[i] - dz / n * u, q.z[i] + dx / n * u, 700, g); return g; }; assert.ok(at(0).veg < .35); assert.equal(at(55).veg, 1); }
  /* 输电线、管道的走廊只改地面，没有路面贴图；荒原上的混凝土堆只有贴图 */ assert.equal(overlays.filter(o => !/^land:jc_heap/.test(o.id)).length, patches.filter(p => !/^land:(power|by_pipe|jc_ring)/.test(p.id)).length); });
test('单线铁路上的列车不会迎面碰上，往返都有车', () => {
  const L = 128000, n = 4; let out = 0, back = 0; for (let w = 0; w < 7 * L; w += 370) { const a = Array.from({ length: n }, (_, i) => shuttle(i, n, L, w)).filter(e => !!e); for (const e of a) { assert.ok(e[0] >= 0 && e[0] <= L); if (e[1] > 0) out++; else back++; } assert.ok(new Set(a.map(e => e[1])).size <= 1, `走到 ${w} 时有对开的车`); const s = a.map(e => e[0]).sort((x, y) => x - y); for (let k = 1; k < s.length; k++) assert.ok(s[k] - s[k - 1] > 5000); }
  assert.ok(out > 100 && Math.abs(out - back) < out * .05);
});
test('机车大灯只照前方', () => { const q = carLights('loco')!, d = (k: number) => q.o[k >> 2] >>> (k & 3) * 8 & 255; assert.ok(d(0) > 200 && d(1) > 200 && d(31) > 200); for (let k = 6; k < 27; k++) assert.equal(d(k), 0); assert.equal(carLights('coal'), undefined); });
test('南下铁路从清泉市经三座镇子到卫府是一条线，过镇子时压在画好的铁轨上，和站台一样高', () => {
  const l = link('hy_rail'); assert.ok(l.lat[0] > 32.8 && l.lat[l.n - 1] < 22.7); let was = 0;
  for (const [R, key, plain, z0] of [[CHENAI, CHENAI_AT, chenai, 2200], [QIDIAN, QIDIAN_AT, qidian, 3000], [MAFU, MAFU_AT, mafu, 2600]] as const) { const f = site(key); let n = 0, first = 0; for (let i = 0; i < l.n; i++) { if (Math.abs(l.lat[i] - +key.split(',')[1]) > .06) continue; const [x, z] = f.fromLL(l.lon[i], l.lat[i]); if (Math.abs(z) > z0 || Math.abs(x) > 3000 || key === CHENAI_AT && x > 2000) continue; let d = 1e9; for (let k = 0; k + 1 < R.length; k++) { const [ax, az] = R[k], [bx, bz] = R[k + 1], ex = bx - ax, ez = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); d = Math.min(d, Math.hypot(ax + ex * u - x, az + ez * u - z)); } assert.ok(d < 1.5, `${key} 偏了 ${d}`); if (Math.abs(z) < 700) assert.ok(Math.abs(l.y[i] - plain(x, z)) < .5, `${key} 高差 ${l.y[i] - plain(x, z)}`); first ||= l.s[i]; n++; } assert.ok(n > 8, key); assert.ok(first > was); was = first; }
  assert.equal(open(l, 615), 0); assert.equal(open(l, 999), l.len); const run = [616, 720, 728, 740].map(c => open(l, c)); for (let i = 1; i < run.length; i++) assert.ok(run[i] > run[i - 1]); assert.equal(open(l, 911), run[2]); let c = 0; for (let s = 0; s < l.len; s += 5000) { const e = since(l, s); assert.ok(e >= c); c = e; }
});
test('省界上的钢铁桥：一拱跨过江面，两头是塔墩，江面在桥下六十多米', () => {
  const l = link('hy_rail'), T = things(l), r = T.runs.find(q => q.steel)!, a = T.runs.find(q => q.jb)!, b = T.runs.find(q => q.ja)!; assert.ok(Math.abs(r.b - r.a - 2 * ARCH.tower) < .1 && r.top > 60 && Math.abs(a.b - r.a) < .01 && Math.abs(b.a - r.b) < .01); const i = seg(l, r.a), j = seg(l, r.b), c = Math.cos(l.lat[i] / 57.2958), v = (k: number) => Math.atan2(l.lat[k + 1] - l.lat[k], (l.lon[k + 1] - l.lon[k]) * c); assert.ok(Math.abs(v(i) - v(j)) < .02, '桥要直');
  let n = 0; for (const q of bits('hegu')) if (q.l === l && q.b > r.a && q.a < r.b) for (const lod of [0, 1, 3] as const) { const p = part(l, q.c), m = build({ k: links().indexOf(l), c: q.c, a: q.a, b: q.b, lod, g: Float32Array.from(spots(p, q.a, q.b, lod), h => h.y - 45), ch: 728 }).m; assert.ok(m.ni / 3 < [3000, 12000, 0, 36000][lod], `级别 ${lod} 面数 ${m.ni / 3}`); m.free(); n++; } assert.ok(n >= 3);
});
test('省界上的旧公路桥：一跨过江，桥身是直的，两头有营地和哨位，568 章以前没有', () => {
  const l = link('jc_old'), T = things(l), r = T.runs.find(q => q.old !== undefined)!; assert.ok(r && r.b - r.a > 2 * SLANT.foot + 8 && r.b - r.a < 200 && r.old! - r.a > SLANT.foot + 4 && r.b - r.old! > SLANT.foot + 4 && r.top > 100, '桥两头要搭在崖顶上');
  const i = seg(l, r.old! - SLANT.foot), j = seg(l, r.old! + SLANT.foot), c = Math.cos(l.lat[i] / 57.2958), v = (k: number) => Math.atan2(l.lat[k + 1] - l.lat[k], (l.lon[k + 1] - l.lon[k]) * c); assert.ok(Math.abs(v(i) - v(j)) < .02, '桥要直');
  const heads = T.stops.filter(s => s.kind === 'head'), nests = T.stops.filter(s => s.kind === 'nest'); assert.equal(heads.length, 1); assert.equal(nests.length, 4); assert.ok(heads[0].s < r.a && nests.filter(s => s.s > r.b).length === 2, '营地在北头，南头两侧各一处哨位');
  const s = heads[0].s, u = heads[0].side * (l.hw + 20); assert.equal(apron(l, s, u, 560), 0); assert.ok(apron(l, s, u, 580) > .9, '568 章把空地拓宽');
});

test('隧道头顶都有山，平地上没有孤零零的洞口', () => { for (const l of links()) for (let k = 0; k < l.n; k++) if (l.t[k] === 2) { let e = k, m = -99; while (e < l.n && l.t[e] === 2) m = Math.max(m, l.dg[e++]); assert.ok(m >= 4 || l.cave, `${l.id} ${l.lat[k].toFixed(3)},${l.lon[k].toFixed(3)} 头顶只有 ${m.toFixed(1)} 米`); k = e; } });

test('落霞行省的铁路和 7 号公路接得上城里画好的线头，高低也对得上', () => {
  for (const [id, end, key, p, y] of [['rail_x', 1, 'oasis:xiongshi', [17300, -11300], xiongshi(17300)], ['lx_rail_w', 0, 'oasis:xiongshi', [-17300, -11300], xiongshi(-17300)], ['lx_rail_s', 1, YINYUE_AT, YINYUE.at(-1)!, yinyue(2200, 2220) + .25], ['lx_hwy7_w', 0, 'oasis:shiluo', HWY7[0], hwyY(HWY7[0][0])], ['lx_hwy7_e', 0, 'oasis:shiluo', HWY7.at(-1)!, hwyY(HWY7.at(-1)![0])]] as const) { const l = link(id); assert.ok(off(id, end, key, p) < 4, `${id} 差 ${off(id, end, key, p)}`); assert.ok(Math.abs(l.y[end ? l.n - 1 : 0] - y) < .6, `${id} 高差 ${l.y[end ? l.n - 1 : 0] - y}`); }
  const far = (a: string, i: 0 | 1, l: ReturnType<typeof link>) => { const m = link(a), k = i ? m.n - 1 : 0; let d = 1e9; for (let j = 0; j < l.n; j++) d = Math.min(d, Math.hypot((l.lon[j] - m.lon[k]) * .8, l.lat[j] - m.lat[k]) * 111200); return d; }; assert.ok(far('lx_rail_b', 0, link('lx_rail_w')) < 30 && far('lx_rail_s', 0, link('rail_x')) < 330);
  /* 公路接着东门外的大道 */ assert.ok(off('hwy_x', 1, 'oasis:xiongshi', [16800, 0]) < 15);
  /* 落叶城到雄狮城是一条线，中间没有断口 */ for (const id of ['rail_x', 'hwy_x']) { const l = link(id); assert.ok(l.lon[0] > 107.5 && l.lon[l.n - 1] < 102.4, id); } assert.ok(!links().some(l => l.id === 'lx_rail_e' || l.id === 'lx_hwy_e'));
});
test('落霞行省的线不进河堤圈和厂区；铁路按章节一段段通', () => {
  for (const l of links()) if (l.land === 'luoxia' || l.id === 'hwy_x') for (const [key, R] of [['oasis:xiongshi', 17500], ['oasis:fengrao', 17500], ['oasis:mihuan', 17500], ['oasis:lieying', 17500], ['oasis:shiluo', 10900]] as const) { const f = site(key); for (let i = 0; i < l.n; i++) { if (Math.abs(l.lat[i] - f.lat) > .3 || Math.abs(l.lon[i] - f.lon) > .4) continue; const [x, z] = f.fromLL(l.lon[i], l.lat[i]); assert.ok(Math.hypot(x, z) > (l.id === 'hwy_x' && key === 'oasis:xiongshi' ? 16780 : l.id === 'lx_hwy_b' && key === 'oasis:mihuan' ? 16480 /* 接在城西大道的头上 */ : R), `${l.id} 离 ${key} 只有 ${Math.hypot(x, z) | 0} 米`); } }
  const e = link('rail_x'), s = link('lx_rail_s'); assert.equal(open(e, 516), 0); assert.ok(open(e, 518) > 1e5 && open(e, 518) < 2e5); assert.equal(open(e, 520), e.len); assert.equal(open(s, 711), 0); assert.ok(Math.abs(s.lat[seg(s, open(s, 715))] - 30.5) < .02); assert.equal(open(s, 727), s.len); assert.equal(since(s, 1e5), 712); assert.equal(since(s, s.len - 1e4), 713); assert.equal(open(link('lx_rail_b'), 615), 0);
});
test('7 号公路：沙丘压着的地方不挖开，积沙盖住一部分、露出一部分', () => {
  const l = link('lx_hwy7_w'); let on = 0, n = 0; for (let s = 3000; s < l.len; s += 90) { n++; if (buried(l, s, 0) > .6) on++; } assert.ok(on / n > .25 && on / n < .65, `盖住 ${on / n}`);
  const q = part(l, 1), p = patches.find(e => e.id === 'land:lx_hwy7_w:1')!; let dug = 0, up = 0; for (let i = 5; i + 1 < q.x.length - 5; i++) { if (l.t[q.i0 + i] || l.t[q.i0 + i + 1]) continue; for (const h of [l.y[q.i0 + i] + 6, l.y[q.i0 + i] - 3]) { const g: any = { h, water: -Infinity, surf: 0, surfW: 0, veg: 1, ridge: 0, detail: 3 }; p.apply(q.x[i], q.z[i], 900, g); if (h > l.y[q.i0 + i]) { if (g.h < h - .01) dug++; } else if (g.h > h + 2) up++; } } assert.equal(dug, 0); assert.ok(up > 20);
});
