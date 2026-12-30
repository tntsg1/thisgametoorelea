import assert from 'node:assert/strict';
import test from 'node:test';
import { FILES, LAYERS, SRC } from '../../src/vaults/layers.ts';
import { BED, rockFloor, rockWall, tile } from '../../src/vaults/rock.ts';
import { anchorAt } from '../../src/shared/geo.ts';
import { Kit, MISSING, SMALL } from '../../src/vaults/kit.ts';
import { build, plan } from '../../src/vaults/v404.ts';
import { LEVELS, S404 } from '../../src/vaults/s404.ts';
import * as V101 from '../../src/vaults/v101.ts';
import { S101 } from '../../src/vaults/s101.ts';
import * as V100 from '../../src/vaults/v100.ts';
import { HULL, S100 } from '../../src/vaults/s100.ts';
import * as V117 from '../../src/vaults/v117.ts';
import { S117 } from '../../src/vaults/s117.ts';
import * as V79 from '../../src/vaults/v79.ts';
import { S79, TOWERS, segs } from '../../src/vaults/s79.ts';
import { S401 } from '../../src/vaults/s401.ts';
import * as V401 from '../../src/vaults/v401.ts';
import { SHIVE } from '../../src/vaults/shive.ts';
import * as Vhive from '../../src/vaults/vhive.ts';
import { M1, M2, M3, M4 } from '../../src/vaults/smetro.ts';
import * as Vm from '../../src/vaults/vmetro.ts';
import { CELLARS } from '../../src/vaults/scellar.ts';
import * as Vc from '../../src/vaults/cellar.ts';
import { SWS } from '../../src/vaults/swenshi.ts';
import * as Vws from '../../src/vaults/wenshi.ts';
import { SXW } from '../../src/vaults/sxiwang.ts';
import * as Vxw from '../../src/vaults/xiwang.ts';
import { S6 } from '../../src/vaults/s6.ts';
import * as V6 from '../../src/vaults/v6.ts';
import { HOSPITAL } from '../../src/vaults/lx/hospital.spec.ts';
import { CHANGGE, GLASS, keep } from '../../src/vaults/lx/changge.spec.ts';
import { AIRFIELD } from '../../src/vaults/lx/airport.spec.ts';
import { KANGMAO } from '../../src/vaults/lx/kangmao.spec.ts';
import { INDUSTRY } from '../../src/vaults/lx/industry.spec.ts';
import { PALACE } from '../../src/vaults/lxs/gong.spec.ts';
import { CASTLE } from '../../src/vaults/lxs/ying.spec.ts';
import { CHURCH } from '../../src/vaults/lxs/jiao.spec.ts';
import { HOTEL, JAIL, PETRA } from '../../src/vaults/lxs/pt.spec.ts';
import { QICHUAN } from '../../src/vaults/pl/qichuan.spec.ts';
import { JIUGUAN } from '../../src/vaults/jc/jg.spec.ts';
import { CLIFF } from '../../src/vaults/lx/cliff.spec.ts';
import { POWERSTATION } from '../../src/vaults/lx/fusion.spec.ts';
import { WATERWORKS } from '../../src/vaults/lx/intake.spec.ts';
import { TBUILD } from '../../src/vaults/btowers.ts';
import { YUN } from '../../src/vaults/yun/index.ts';
import { HAIYA } from '../../src/vaults/hy/index.ts';
import { HBUILD } from '../../src/vaults/hy/build.ts';
import { JIN } from '../../src/vaults/jc/index.ts';
import { JBUILD } from '../../src/vaults/jc/build.ts';
import { LUOXIA } from '../../src/vaults/lxs/index.ts';
import { JUNTUAN } from '../../src/vaults/jt/index.ts';
import { JTBUILD } from '../../src/vaults/jt/build.ts';
import { HUANGMO } from '../../src/vaults/ws/index.ts';
import { HMBUILD } from '../../src/vaults/ws/build.ts';
import { LBUILD } from '../../src/vaults/lxs/build.ts';
import { YBUILD } from '../../src/vaults/yun/build.ts';
import { heap, mawAt } from '../../src/shared/maw.ts';
import { spot } from '../../src/atlas/places.ts';
import { aimed, alive, around, clear, sees, lits, type Spec } from '../../src/vaults/spec.ts';
const { about: ABOUT, rooms: ROOMS } = S404;
import { existsSync } from 'node:fs';
test('404 各层设备数量与原文一致', () => {
  const t = (l: number) => plan(l).tally;
  assert.equal(t(1).培养舱, 100, 'B1 一百台培养舱（第 2 章）'); assert.equal(t(2).培养舱, 400, 'B2 的 C、D 区各两百台（第 98 章）'); assert.equal(t(2).床, 200, 'B2 的 B 区两百间（第 97 章）');
  assert.equal(t(3).种植架, 50, 'B3 五十座种植架（第 190 章）'); assert.equal(t(3).黑箱, 2, 'B3 两台黑箱（第 191 章）'); const b4 = t(4); assert.equal(b4.轻型外骨骼, 200); assert.equal(b4.重型外骨骼, 20); assert.equal(b4.黑箱, 4); assert.ok(b4.无人机 >= 300, '三百多架无人机（第 284 章）');
});
/** 各避难所通用：几何有效，材质编号有效，灯光每个状态都烘了一份，整个画面不超预算 */
const check = (s: Spec, make: typeof build, max: { tri: number; n: number; mb: number }, at = 630) => {
  let tri = 0, n = 0, bytes = 0; const now = (w?: [number, number]) => !w || at >= w[0] && at <= w[1];
  for (const l of s.levels) {
    const { chunks, baked } = make(l.k), bases = new Map<string, number>(); assert.equal(baked.length, lits(l).length * s.regions.filter(r => r.level === l.k).length, `第 ${l.k} 层的光照图份数`); assert.ok(baked.length, `第 ${l.k} 层没有光照图`);
    for (const c of chunks) {
      const zone = c.key.split('|')[1], part = zone.split('@')[1] ?? zone; bytes += c.pos.length / 3 * 32 + c.idx.length * 4 + (c.inst?.byteLength ?? 0);
      // 同名设备的几何只在第一块里带着，其余几块借用
      let base = c.base; if (c.inst) { const g = `${c.key.split('|').slice(1, 4)}`; if (base) bases.set(g, base); base = bases.get(g) ?? 0; }
      if (alive(l, at) && !(l.h > 100 && c.lod) && c.lod < 2 && (!c.lod || c.size >= SMALL) && now(c.when) && !s.hidden.includes(part) && !s.apron.includes(part)) { n++; tri += base / 3 * (c.inst ? c.inst.length / 16 : 1); }
      assert.ok(c.base > 0 || c.idx.length === 0, c.key); let bad = 0, top = 0; for (let i = 0; i < c.pos.length; i++) if (c.pos[i] !== c.pos[i]) bad++; for (let i = 0; i < c.idx.length; i++) if (c.idx[i] > top) top = c.idx[i]; assert.equal(bad, 0, c.key); assert.ok(top < c.pos.length / 3 || !c.idx.length, c.key); assert.equal(c.nor.length / 4, c.pos.length / 3); for (let i = 3; i < c.nor.length; i += 4) if (c.nor[i] < 0 || c.nor[i] >= LAYERS) bad++; assert.equal(bad, 0, c.key);
    }
  }
  assert.ok(tri < max.tri, `${s.id} 全貌三角面 ${tri}`); assert.ok(n <= max.n, `${s.id} 全貌绘制次数 ${n}`); assert.ok(bytes < max.mb * 1048576, `${s.id} 几何显存 ${(bytes / 1048576).toFixed(0)}MB`);
};
// 一个区块画一次。整个画面不许超过 600 次绘制、400 万三角，避难所自己留到 480 次、250 万；显存连光照图在内另有 2.5GB 总账，几何先卡在 260MB
test('404 越往下面积越大，几何体有效且不超预算', () => { LEVELS.forEach((l, i) => { if (i) assert.ok(l.r > LEVELS[i - 1].r && l.y < LEVELS[i - 1].y); }); check(S404, build, { tri: 2.5e6, n: 480, mb: 260 }); });
test('101 几何体有效且不超预算', () => check(S101, V101.build, { tri: 1.2e6, n: 200, mb: 110 }));
// 竖井全貌时只画第 0 级；显示端还会剪掉朝镜头的一半
test('100 几何体有效且不超预算，改成铸造井前后都算', () => { check(S100, V100.build, { tri: 3.4e6, n: 180, mb: 190 }, 630); check(S100, V100.build, { tri: 2.2e6, n: 260, mb: 190 }, 1061); });
test('100 的黑箱数量与原文一致；第 985 章整座天井换成铸造井，船体逐段加高', () => {
  const n = V100.plan(4, 0).tally; assert.equal(n.可用黑箱, 22, '能用的二十二台'); assert.equal(n.可用黑箱 + n.停用黑箱, 29, 'B40 二十九台黑箱（第 624 章）'); const on = (c: number) => S100.levels.filter(l => alive(l, c)).map(l => l.k); assert.deepEqual(on(984), [1, 2, 3, 4, 5, 6]); assert.deepEqual(on(985), [1, 7]);
  const ship = V100.build(7).chunks.filter(q => q.key.includes('@hull|') && q.when && q.inst), top = (c: number) => { let y = -1e9; for (const q of ship) if (c >= q.when![0] && c <= q.when![1]) for (let i = 13; i < q.inst!.length; i += 16) y = Math.max(y, q.inst![i]); return y; }; assert.ok(HULL.every(([c], i) => !i || c > HULL[i - 1][0])); assert.ok(top(1061) > top(985) + 200, '船体越来越高');
});
test('101 的营地随章节撤走，门内设备数量够六千人上载后的规模', () => {
  const t = (l: number, c = 630) => V101.plan(l, c).tally; assert.equal(t(1, 340).营房, 12, '两百多人的营房：十二座，每座上下两间'); assert.equal(t(4).聚变堆, 1, '自己的聚变堆（第 620 章）'); assert.ok(t(3).机柜 >= 400);
  const camp = V101.build(1).chunks.filter(c => c.when); assert.ok(camp.some(c => c.when![1] === 364) && camp.some(c => c.when![0] === 365), '第 365 章营地搬回地面'); assert.deepEqual(lits(S101.levels[0]).map(l => l[0]), [-1e9, 365]);
});
test('117 和花园街站几何体有效且不超预算，停电、佣兵、复活点三个时期都算', () => { for (const c of [180, 190, 630]) check(S117, V117.build, { tri: 1.2e6, n: 260, mb: 110 }, c); });
test('401 几何体有效且不超预算，断电、联盟接管、供电、住满四个时期都算', () => { for (const c of [290, 295, 340, 630]) check(S401, V401.build, { tri: 2.5e6, n: 480, mb: 260 }, c); });
test('401 的住户、果园、种子库和反应堆', () => {
  const t = (l: number, c = 630) => V401.plan(l, c).tally, at = (l: number, c: number) => V401.build(l).chunks.filter(q => q.when && c >= q.when[0] && c <= q.when[1]); const b4 = t(5); assert.ok(b4.种子货架 >= 18); assert.equal(b4.同位素电池, 2, '种子库独立供电（第 293 章）'); assert.ok(b4.可可树 && b4.咖啡树, '可可和咖啡（第 293 章）'); assert.ok(b4.档案架 && b4.共鸣线圈); assert.ok(t(3).培养舱 >= 40);
  // 断电时除了种子库，只剩墙上的应急灯；第 300 章换上燃料棒以后全亮
  const lamps = (c: number) => { const k = V401.plan(5, c); return k.lights.filter(q => q.i > 4 && (q.x < -26.5 || q.x > -5.5)).length; }; assert.ok(lamps(290) < 20 && lamps(630) > 90, `${lamps(290)} ${lamps(630)}`);
  assert.ok(at(5, 299).length && at(5, 299).length !== at(5, 300).length, '第 300 章重启前后不一样'); for (const l of S401.levels) { assert.ok(S401.about[l.k]); assert.ok(S401.rooms[l.k].length >= 5); const [x0, z0, x1, z1] = S401.hole(l.k); for (const [n, x, y] of S401.rooms[l.k]) assert.ok(x > x0 && x < x1 && y > z0 && y < z1, n); }
});
test('6 号避难所几何体有效且不超预算；越往下越大，最宽处过一公里，深过五百米', () => { S6.levels.forEach((l, i) => { if (i > 1) assert.ok(l.r > S6.levels[i - 1].r && l.y < S6.levels[i - 1].y); }); const d = S6.levels.at(-1)!; assert.ok(S6.levels.length >= 10 && d.r > 600 && d.y < -500); check(S6, V6.build, { tri: 3.4e6, n: 480, mb: 200 }); });
test('6 号避难所每层都有说明和房间标注', () => { for (const l of S6.levels) { assert.ok(S6.about[l.k]); assert.ok(S6.rooms[l.k].length >= 5); const [x0, z0, x1, z1] = S6.hole(l.k); for (const [n, x, z] of S6.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); } });
test('打开剖面后的取景不会被当成“离开”而自动关掉', () => { for (const s of [S404, S101, S100, S117, S79, S401, S6, SHIVE, SXW, SWS, M1, M2, M3, M4, ...CELLARS, ...HAIYA.filter(q => !q.tower), ...JIN, ...LUOXIA, ...JUNTUAN.filter(q => !q.tower), ...HUANGMO.filter(q => !q.tower)]) for (const k of [0, ...s.levels.map(l => l.k)]) { const v = aimed(s, k, 0, 50 * Math.PI / 180), t = v.tilt * Math.PI / 180, h = v.heading * Math.PI / 180, y = v.y + v.d * Math.cos(t); if (y <= 0) continue; const q = -v.y * Math.tan(t), x = v.x - Math.sin(h) * q, z = v.z + Math.cos(h) * q, [ex, ez] = s.door ? [(s.door.rect[0] + s.door.rect[2]) / 2, (s.door.rect[1] + s.door.rect[3]) / 2] : s.entry; assert.ok(Math.min(Math.hypot(x, z), Math.hypot(x - ex, z - ez)) < 400 * (s.big ?? 1), `${s.id} 第 ${k} 层`); } });
test('康茂集团医院几何体有效且不超预算', () => check(HOSPITAL, TBUILD.hospital, { tri: 3.4e6, n: 600, mb: 190 }));
test('聚变电站、取水口、长戈集团总部和机场几何体有效且不超预算', () => { check(POWERSTATION, TBUILD.fusion, { tri: 3.4e6, n: 480, mb: 190 }); check(WATERWORKS, TBUILD.intake, { tri: 3.4e6, n: 480, mb: 190 }); check(CHANGGE, TBUILD.changge, { tri: 3.4e6, n: 600, mb: 190 }); check(AIRFIELD, TBUILD.airport, { tri: 3.4e6, n: 480, mb: 190 }); });
test('理想城四座楼：每层都有说明和三个左右的房间名，房间名落在那一层的范围里；长戈每层首尾相接，玻璃退层和外观的八道横缝对得上', () => {
  for (const s of [HOSPITAL, POWERSTATION, WATERWORKS, CHANGGE, AIRFIELD]) for (const l of s.levels) { const r = s.regions.find(q => q.level === l.k)!; assert.ok(s.about[l.k].length > 20, l.name); assert.ok(s.rooms[l.k].length >= 1, l.name); for (const [n, x, z] of s.rooms[l.k]) assert.ok(x > r.x0 && x < r.x0 + r.w && z > r.z0 && z < r.z0 + r.d, `${s.id} ${l.tag} ${n}`); }
  const up = [...CHANGGE.levels].sort((a, b) => a.y - b.y); assert.ok(up.length >= 25); up.forEach((l, i) => { const n = up[i + 1]; if (n && l.tag !== '指挥') assert.ok(Math.abs(l.y + l.h - n.y) < 1.5, `${l.tag} 到 ${n.tag} 之间空了 ${(n.y - l.y - l.h).toFixed(1)} 米`); });
  const cut = [146, 292, 420, 560, 700, 840, 980, 1090]; assert.equal(GLASS.size, cut.length); up.filter(l => GLASS.has(l.tag)).forEach((l, i) => assert.ok(Math.abs(l.y - cut[i]) < 1 && l.h <= 9.6, l.tag)); assert.ok(keep(0)[0] > 85 && keep(1160)[0] < 28);
});
test('79 几何体有效且不超预算，异种盘踞和联盟接管两个时期都算', () => { for (const c of [390, 630]) check(S79, V79.build, { tri: 2e6, n: 260, mb: 130 }, c); });
test('79 的大厦、黑箱和各层设备数量', () => {
  assert.equal(TOWERS.length, 28); assert.equal(new Set(TOWERS.map(([i, j]) => segs(i, j))).size, 2); const t = (l: number) => V79.plan(l).tally; assert.equal(t(6).可用黑箱, 12, '底层十二台黑箱（第 397 章）'); assert.equal(t(6).聚变堆, 1); assert.ok(t(4).标本罐 >= 12); assert.ok(t(4).隔离笼 >= 4); assert.ok(t(5).重型外骨骼 >= 20 && t(5).轻型外骨骼 >= 20);
  const z = V79.build(4).chunks.filter(c => c.when); assert.ok(z.some(c => c.when![1] === 395) && z.some(c => c.when![0] === 396), '第 396 章拿到管理权限前后不一样'); for (const l of S79.levels) { assert.ok(S79.about[l.k]); assert.ok(S79.rooms[l.k].length >= 5); const [x0, z0, x1, z1] = S79.hole(l.k); for (const [n, x, y] of S79.rooms[l.k]) assert.ok(x > x0 && x < x1 && y > z0 && y < z1, n); }
});
test('每个避难所每一层的默认镜头都不会被土挡住，让开左侧面板以后也一样', () => {
  for (const s of [S404, S101, S100, S117, S79, S401, S6, SHIVE, SXW, SWS, M1, M2, M3, M4, ...CELLARS, ...YUN.filter(q => !q.tower), ...HAIYA.filter(q => !q.tower), ...JIN, ...LUOXIA, ...JUNTUAN.filter(q => !q.tower), ...HUANGMO.filter(q => !q.tower)]) for (const k of [0, ...s.levels.map(l => l.k)]) for (const side of [0, .36, .55]) { const v = aimed(s, k, side, 50 * Math.PI / 180); assert.ok(clear(s, k, v) && clear(s, k, v, s.view(k)), `${s.id} 第 ${k} 层，面板 ${side}`); }
});
test('避难所在山坡上时，默认镜头换到没有山挡着的角度', () => {
  const F = 50 * Math.PI / 180, flat = () => 0; for (const s of [S404, S101, S100, S117, S79, S401, S6, SHIVE, SXW, SWS, M1, M2, M3, M4, ...CELLARS, ...YUN.filter(q => !q.tower), ...HAIYA.filter(q => !q.tower), ...JIN, ...LUOXIA, ...JUNTUAN.filter(q => !q.tower), ...HUANGMO.filter(q => !q.tower)]) for (const k of [0, ...s.levels.map(l => l.k)]) { assert.deepEqual(around(s, k, .36, F, flat), aimed(s, k, .36, F), `${s.id} 第 ${k} 层，平地上不改`); for (const [a, b] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3]]) { const hill = (x: number, z: number) => Math.min(170, Math.max(-60, x * a + z * b)), v = around(s, k, .36, F, hill); assert.ok(sees(s, k, v, hill), `${s.id} 第 ${k} 层，坡向 ${a},${b}`); } }
});
test('市中心母巢几何体有效且不超预算，收在地下、伸出地面、菌塔、枯死四个时期都算', () => { for (const c of [630, 637, 639, 700]) check(SHIVE, Vhive.build, { tri: 1.3e6, n: 130, mb: 70 }, c); });
test('巨石城到北郊的地铁线：四处剖面各个时期都算；部落、笼子和防淹门都在', () => {
  for (const s of [M1, M2, M3, M4]) for (const c of [400, 550, 620, 637, 1061]) if (c >= (s.since ?? 0)) check(s, Vm.build(s.id), { tri: 1.6e6, n: 460, mb: 110 }, c); const t = (id: string, l: number, c: number) => Vm.plan(id, l, c).tally;
  const a = t('m2', 2, 400); assert.ok(a.窝棚 >= 6 && a.笼子 >= 4 && a.火堆, JSON.stringify(a)); assert.ok(t('m4', 1, 637).防淹门 && t('m4', 1, 637).封锁线);
});
test('温室遗址地下十层：蛾子占着、刚打下来、种上粮食三个时期都算；用途和原文一致', () => {
  for (const c of [150, 217, 630]) check(SWS, Vws.build, { tri: 3e6, n: 480, mb: 200 }, c); assert.equal(SWS.levels.length, 10, '地下十层（第 108 章）'); const t = (l: number) => Vws.plan(l).tally;
  for (let l = 1; l < 9; l++) assert.ok(t(l).栽培架 >= 100, `B${l}`); assert.ok(t(1).玉米架 && t(2).土豆架 && !t(5).玉米架 && !t(5).土豆架, '地下四层以上种粮食（第 251 章）'); assert.equal(t(9).栽培架 ?? 0, 0, 'B9 没有栽培箱（第 218 章）'); assert.equal(t(9).聚变堆, 1); assert.equal(t(10).蛾王, 1);
  for (const l of SWS.levels) { assert.ok(SWS.about[l.k]); assert.ok(SWS.rooms[l.k].length >= 4); const [x0, z0, x1, z1] = SWS.hole(l.k); for (const [n, x, y] of SWS.rooms[l.k]) assert.ok(x > x0 && x < x1 && y > z0 && y < z1, n); }
});
test('希望镇地下聚居地：有人时和搬空后都算；铺位装得下近六千人里的大半（一铺两人轮着睡），过道和铺子里都住满', () => { for (const c of [325, 340]) check(SXW, Vxw.build, { tri: 1.2e6, n: 460, mb: 90 }, c); const t = Vxw.plan(1, 325).tally; assert.ok(t['铺位'] > 5000 && t['隔间'] > 400, JSON.stringify(t)); });
test('地下车库和地下室六处：各个时期都算；车、坦克、枪弹、储气罐、金银锭的数目和原文一致', () => {
  for (const x of CELLARS) for (const c of [110, 119, 223, 304, 317, 318, 331, 333, 630]) check(x, Vc.build(x.id), { tri: 9e5, n: 130, mb: 40 }, c); for (const x of CELLARS) for (const l of x.levels) { assert.ok(x.about[l.k]); assert.ok(x.rooms[l.k].length >= 3); const [x0, z0, x1, z1] = x.hole(l.k); for (const [n, a, b] of x.rooms[l.k]) assert.ok(a > x0 && a < x1 && b > z0 && b < z1, x.id + n); }
  const t = (id: string, l: number, c: number) => Vc.plan(id, l, c).tally; assert.equal(t('baihuo', 1, 119).金锭, 5); assert.equal(t('baihuo', 1, 119).银锭, 10); assert.ok(t('dianyao', 1, 317).步枪 >= 380 && t('dianyao', 1, 317).炮弹 >= 200, JSON.stringify(t('dianyao', 1, 317))); assert.equal(t('dianshi', 1, 317).坦克, 2, '完好的和炸毁的各一份，按章节切换'); assert.equal(t('jinya', 1, 333).储气罐, 1);
});
test('母巢的说明齐全，房间都在开挖范围里，四个时期画的东西不一样', () => {
  for (const l of SHIVE.levels) { assert.ok(SHIVE.about[l.k]); assert.ok(SHIVE.rooms[l.k].length >= 5); const [x0, z0, x1, z1] = SHIVE.hole(l.k); for (const [n, x, y] of SHIVE.rooms[l.k]) assert.ok(x > x0 && x < x1 && y > z0 && y < z1, n); }
  const at = (l: number, c: number) => Vhive.build(l).chunks.filter(q => !q.when || c >= q.when[0] && c <= q.when[1]), zones = (l: number, c: number) => new Set(at(l, c).map(q => { const z = q.key.split('|')[1]; return z.split('@')[1] ?? z; }));
  assert.ok(zones(1, 639).has('vine') && !zones(1, 638).has('vine') && !zones(1, 640).has('vine'), '菌塔只在第 639 章'); assert.ok(zones(1, 637).has('须') && !zones(1, 630).has('须') && !zones(1, 639).has('须'), '触须只在 636–638 章破土'); assert.ok(zones(4, 638).has('机') && !zones(4, 636).has('机'), '战斗机第 637 章被塞进去');
  assert.deepEqual(SHIVE.bio!(630), [0, 0]); assert.equal(SHIVE.bio!(640)[0], 1); assert.deepEqual([635, 636, 638, 639].map(mawAt), ['shut', 'up', 'up', 'sunk']); assert.equal(heap(0, 0), 0); assert.ok(heap(-22, 8) > 3);
});
for (const s of YUN) test(`云间三城内部：${s.id} 几何有效、不超预算，每层有说明，房间在开挖范围里，字都在字库里`, () => {
  check(s, YBUILD[s.id], { tri: 3.4e6, n: 480, mb: 190 }, Math.max(s.since ?? 0, 630)); assert.deepEqual([...MISSING], []);
  for (const l of s.levels) { assert.ok(s.about[l.k], `${l.k}`); assert.ok(s.rooms[l.k].length >= 3, `${l.k}`); const [x0, z0, x1, z1] = s.hole(l.k); for (const [n, x, z] of s.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
for (const s of JIN) test(`锦川行省地下：${s.id} 几何有效、不超预算，教会占着、联盟接手、搬空以后三个时期都算，每层有说明，字都在字库里`, () => {
  for (const c of [600, 625, 800]) check(s, JBUILD[s.id], { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
});
for (const s of LUOXIA) test(`落霞行省地下：${s.id} 几何有效、不超预算，每个时期都算，每层有说明，房间在开挖范围里，字都在字库里`, () => {
  for (const c of [...s.id === 'yangliu' ? [-2] : [], 420, 440, 448, 452, 497, 520]) check(s, LBUILD[s.id], { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of s.levels) { assert.ok(s.about[l.k], `${l.k}`); assert.ok(s.rooms[l.k].length >= 4, `${l.k}`); const H = s.hole(l.k), [x0, z0, x1, z1] = s.span ? [H[0], s.span[0], H[2], s.span[1]] : H; for (const [n, x, z] of s.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
for (const s of JUNTUAN) test(`军团行省剖面：${s.id} 几何有效、不超预算，每个时期都算，每层有说明，房间在开挖范围里，字都在字库里`, () => {
  for (const c of [630, 924, 927, 935]) check(s, JTBUILD[s.id], { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of s.levels) { assert.ok(s.about[l.k], `${l.k}`); assert.ok(s.rooms[l.k].length >= (s.tower ? 3 : 4), `${l.k}`); const [x0, z0, x1, z1] = s.hole(l.k); for (const [n, x, z] of s.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
for (const s of HUANGMO) test(`大荒漠剖面：${s.id} 几何有效、不超预算，各个时期都算，每层有说明，房间在开挖范围里，字都在字库里`, () => {
  for (const c of s.tower ? [-2, 300] : s.id === 'yydi' ? [-2, 700, 880, 930] : s.id === 'v13' ? [990, 1046, 1048, 1055] : [-2, 506, 510, 600]) check(s, HMBUILD[s.id], { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of s.levels) { assert.ok(s.about[l.k], `${l.k}`); assert.ok(s.rooms[l.k].length >= 6, `${l.k}`); const [x0, z0, x1, z1] = s.hole(l.k); for (const [n, x, z] of s.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
for (const s of HAIYA) test(`海涯行省地下：${s.id} 几何有效、不超预算，教会和联盟两个时期都算，每层有说明，房间在开挖范围里，字都在字库里`, () => {
  for (const c of [630, 800]) check(s, HBUILD[s.id], { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of s.levels) { assert.ok(s.about[l.k], `${l.k}`); assert.ok(s.rooms[l.k].length >= (s.tower ? 3 : 5), `${l.k}`); const [x0, z0, x1, z1] = s.hole(l.k); for (const [n, x, z] of s.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
test('雄狮王宫内部：平时、空袭、庆功宴、以后四个时期都不超预算，每层有说明，房间在楼层范围里，字都在字库里', () => {
  for (const c of [400, 440, 452, 600]) check(PALACE, TBUILD.xswanggong, { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of PALACE.levels) { assert.ok(PALACE.about[l.k]); assert.ok(PALACE.rooms[l.k].length >= 3); const [x0, z0, x1, z1] = PALACE.hole(l.k); for (const [n, x, z] of PALACE.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
test('猎鹰城堡内部：平时、备战、攻进来那一夜、投降以后四个时期都不超预算，每层有说明，房间在楼层范围里，字都在字库里', () => {
  for (const c of [470, 490, 492, 500]) check(CASTLE, TBUILD.lychengbao, { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of CASTLE.levels) { assert.ok(CASTLE.about[l.k]); assert.ok(CASTLE.rooms[l.k].length >= 3); const [x0, z0, x1, z1] = CASTLE.hole(l.k); for (const [n, x, z] of CASTLE.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
test('银月大教堂内部：平日、念译书、办报以后三个时期都不超预算，每层有说明，房间在楼层范围里，字都在字库里', () => {
  for (const c of [700, 760, 800]) check(CHURCH, TBUILD.yinyuetang, { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of CHURCH.levels) { assert.ok(CHURCH.about[l.k]); assert.ok(CHURCH.rooms[l.k].length >= 3); const [x0, z0, x1, z1] = CHURCH.hole(l.k); for (const [n, x, z] of CHURCH.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
for (const s of [PETRA, JAIL, HOTEL]) test(`佩特拉要塞内部：${s.title}的几个时期都不超预算，每层有说明，房间在楼层范围里，字都在字库里`, () => {
  for (const c of [430, 438, 440, 449, 520]) check(s, TBUILD[s.id], { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of s.levels) { assert.ok(s.about[l.k]); assert.ok(s.rooms[l.k].length >= 3); const [x0, z0, x1, z1] = s.hole(l.k); for (const [n, x, z] of s.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
test('弃船之乡旅馆内部：帝国的兵喝酒、换老板、生意最好、没人管四个时期都不超预算，每层有说明，房间在楼层范围里，字都在字库里', () => {
  for (const c of [714, 720, 760, 1000]) check(QICHUAN, TBUILD.qichuan, { tri: 3.4e6, n: 600, mb: 190 }, c); assert.deepEqual([...MISSING], []);
  for (const l of QICHUAN.levels) { assert.ok(QICHUAN.about[l.k]); assert.ok(QICHUAN.rooms[l.k].length >= 3); const [x0, z0, x1, z1] = QICHUAN.hole(l.k); for (const [n, x, z] of QICHUAN.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
test('昆镇酒馆内部：打牌那天、满座、空店、重开、有电视五个时期都不超预算，有说明，房间在楼层范围里，字都在字库里', () => {
  for (const c of [736, 740, 750, 800, 915]) check(JIUGUAN, TBUILD.jiuguan, { tri: 1.5e6, n: 400, mb: 90 }, c); assert.deepEqual([...MISSING], []);
  for (const l of JIUGUAN.levels) { assert.ok(JIUGUAN.about[l.k]); assert.ok(JIUGUAN.rooms[l.k].length >= 6); const [x0, z0, x1, z1] = JIUGUAN.hole(l.k); for (const [n, x, z] of JIUGUAN.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); }
});
test('坐标表里的锚点随章节挪动时，避难所的位置不跟着动', () => { for (const s of [S404, S101, S100, S117, S79, S401, S6, SHIVE, SXW, SWS, M1, M2, M3, M4, ...CELLARS, ...YUN, ...HAIYA, ...JIN, ...LUOXIA, ...JUNTUAN]) { const p = [1, 340, 630, 984, 985, 1046, 1070].map(c => anchorAt(s.anchor, s.when ?? c) ?? spot(s.anchor, s.when ?? c)).filter(a => a); assert.ok(p.length); for (const a of p) assert.deepEqual([a!.site.key, a!.x, a!.z], [p[0]!.site.key, p[0]!.x, p[0]!.z], s.id); } });
test('字牌用到的字都在字库里', () => { for (const l of S117.levels) for (const [, c] of lits(l)) V117.plan(l.k, c); for (const l of LEVELS) plan(l.k); for (const l of S101.levels) for (const [, c] of lits(l)) V101.plan(l.k, c); for (const l of S100.levels) V100.plan(l.k, 0); for (const l of S79.levels) V79.plan(l.k); for (const l of S401.levels) V401.plan(l.k); for (const l of S6.levels) V6.plan(l.k); for (const l of SHIVE.levels) Vhive.plan(l.k); for (const l of SWS.levels) Vws.plan(l.k); for (const x of CELLARS) for (const l of x.levels) for (const [, c] of lits(l)) Vc.plan(x.id, l.k, c); for (const s of [M1, M2, M3, M4]) for (const l of s.levels) for (const c of [550, 620, 637, 1061]) Vm.plan(s.id, l.k, c); assert.deepEqual([...MISSING], []); });
test('每层都有说明和房间标注，标注落在楼层范围内', () => { for (const l of LEVELS) { assert.ok(ABOUT[l.k]); assert.ok(ROOMS[l.k].length >= 5); if (l.k !== 1 && l.k !== 3) for (const [n, x, z] of ROOMS[l.k]) assert.ok(Math.hypot(x, z) < l.r + 20, n); } });
test('101 每层都有说明和房间标注', () => { for (const l of S101.levels) { assert.ok(S101.about[l.k]); assert.ok(S101.rooms[l.k].length >= 5); const [x0, z0, x1, z1] = S101.hole(l.k); for (const [n, x, z] of S101.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 - 12 && z < z1, n); } });
test('117 每层都有说明和房间标注', () => { for (const l of S117.levels) { assert.ok(S117.about[l.k]); assert.ok(S117.rooms[l.k].length >= 5); const [x0, z0, x1, z1] = S117.hole(l.k); for (const [n, x, z] of S117.rooms[l.k]) assert.ok(x > x0 && x < x1 && z > z0 && z < z1, n); } });
test('材质引用的贴图都在素材目录里', () => { assert.equal(SRC.length, LAYERS); for (const f of FILES) assert.ok(existsSync(`assets/tex/${f}.webp`), f); });
test('岩壁分块：一个三角形不多不少，每块的球和范围包住自己的顶点', () => {
  const key = (p: { pos: Float32Array }, a: ArrayLike<number>) => { const k: string[] = []; for (let i = 0; i < a.length; i += 3) k.push([a[i], a[i + 1], a[i + 2]].join()); return k.sort().join(' '); };
  const n = 40, pos = new Float32Array(n * n * 3), idx: number[] = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { pos.set([i * 9, Math.sin(i + j) * 3, j * 9], (j * n + i) * 3); if (i < n - 1 && j < n - 1) { const q = j * n + i; idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); } } const was = key({ pos }, idx), I = new Uint32Array(idx); tile(pos, I); assert.equal(key({ pos }, I), was);
  for (const p of [...rockWall(1), ...rockFloor(true, S404.bench, S404.clear)]) { const t = p.tiles; let at = 0; for (let i = 0; i < t.length; i += 10) { assert.equal(t[i], at); at += t[i + 1]; for (let k = t[i]; k < at; k++) { const v = p.idx[k] * 3, x = p.pos[v], y = p.pos[v + 1], z = p.pos[v + 2]; if (Math.hypot(x - t[i + 2], y - t[i + 3], z - t[i + 4]) > t[i + 5] + .01 || x < t[i + 6] - .01 || x > t[i + 7] + .01 || z < t[i + 8] - .01 || z > t[i + 9] + .01) assert.fail(`${p.tex} 第 ${i / 10} 块`); } } assert.equal(at, p.idx.length); assert.ok(t.length / 10 < 420, `${p.tex} ${t.length / 10}`); }
});
test('开挖面：岩壁只朝坑内突出，坑底不高过楼板，索引有效', () => {
  for (let i = 0; i < 4; i++) { const sgn = i < 2 ? 1 : -1, ax = i % 2 ? 2 : 0; for (const p of rockWall(i)) { let min = 9, max = -9; for (let k = ax; k < p.pos.length; k += 3) { const v = p.pos[k] * sgn; min = Math.min(min, v); max = Math.max(max, v); } assert.ok(min > -1.2 && max < 11.5, `${i} ${p.tex} ${min} ${max}`); let top = 0; for (const v of p.idx) top = Math.max(top, v); assert.ok(top < p.pos.length / 3); } }
  const [f] = rockFloor(true, S404.bench, S404.clear), [g] = rockFloor(false); let a = -1e9, b = -1e9; for (let k = 0; k < f.pos.length; k += 3) if (Math.hypot(f.pos[k], f.pos[k + 2]) < 80) { a = Math.max(a, f.pos[k + 1]); b = Math.max(b, g.pos[k + 1]); } assert.ok(a < BED + 2.2, '全貌坑底高过筏基'); assert.ok(b < 1.55, '单层坑底高过楼板');
});

test('远处的简形：并掉一格以内的顶点，箱子的棱不裂开，朝向不翻，不加新顶点', () => {
  const k = new Kit('t', 1); k.at('z', 1); k.inst('one', 0, 0, 0, 0, () => { k.lod(1); k.box(0, 0, 0, 2, 1, 1, { b: 0, bottom: true }); for (let i = 0; i < 40; i++) k.box(-.9 + i * .045, 2, 0, .02, .02, .02, { b: 0 }); }); for (let i = 0; i < 400; i++) k.inst('one', i * 3, 0, 0, 0, () => {});
  const c = k.finish([{ level: 1, x0: -5, z0: -5, w: 1300, d: 10, h: 4, amb: [0, 0, 0] }]).find(q => q.inst && q.base)!; assert.ok(c.far.length > 0); const n = c.idx.length - c.far.reduce((s, e) => s + e[0], 0), [count, px] = c.far[0]; assert.ok(px < 10 && count < c.base * .2, `${count} / ${c.base}`);
  // 大箱子六个面都还在，封闭：每条棱被两个三角形用到
  const edge = new Map<string, number>(), at = (v: number) => [0, 1, 2].map(a => c.pos[v * 3 + a].toFixed(3)).join(); let big = 0; for (let i = n; i < n + count; i += 3) { const v = [0, 1, 2].map(j => at(c.idx[i + j])); if (Math.max(...[0, 1, 2].map(j => c.pos[c.idx[i + j] * 3 + 1])) > 1.5) continue; big++; for (let j = 0; j < 3; j++) { const e = [v[j], v[(j + 1) % 3]].sort().join('|'); edge.set(e, (edge.get(e) ?? 0) + 1); } } assert.ok(big >= 12); for (const [e, q] of edge) assert.equal(q, 2, e);
});
test('康茂集团大厦几何体有效且不超预算', () => check(KANGMAO, TBUILD.kangmao, { tri: 3.4e6, n: 600, mb: 190 }));
test('理想城工业区的航天材料总厂几何体有效且不超预算', () => check(INDUSTRY, TBUILD.industry, { tri: 3.4e6, n: 600, mb: 190 }));
test('理想城外围连体大厦几何体有效且不超预算', () => check(CLIFF, TBUILD.cliff, { tri: 3.4e6, n: 600, mb: 200 }));
