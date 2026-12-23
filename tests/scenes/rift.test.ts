import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { spot } from '../../src/atlas/places.ts';
import { FIELD, heaps, list, shape } from '../../src/scenes/rift/crater.ts';
import { BOX, DECKS } from '../../src/scenes/rift/energy.ts';
import { ABYSS, CITY, DEEP, HALL, MID, PAD, LOW, RIM, SITE, TN, WALL, Y0, abyss, deck, height, pit, tierA, tierY } from '../../src/scenes/rift/plan.ts';
import { LONG, powerSpots, road, roadPatch } from '../../src/scenes/rift/track.ts';
import { jut } from '../../src/scenes/rift/rock.ts';
import { site } from '../../src/shared/geo.ts';
import { HOOK, sunLine } from '../../src/scenes/rift/vale.ts';
import { STORE, find, gap, make, roots, type Node } from '../../src/scenes/rift/tree.ts';

const tris = (n: Node) => { const m = make(n); return ((m.geo?.idx.length ?? 0) + (m.rock?.idx.length ?? 0)) / 3; };

test('标注的位置和总平面一致', () => {
  const near = (id: string, x: number, z: number, r: number) => { const s = spot(id, 630)!; assert.ok(s, id); const p = s.site.key === SITE ? [s.x, s.z] : NaN; assert.ok(Array.isArray(p) && Math.hypot(p[0] - x, p[1] - z) < r, `${id} 在 ${p}`); };
  near('dlg_gate', 0, 0, 120); near('dlg_top_hall', ...HALL, 200); near('dlg_helipad', ...PAD, 200); near('dlg_lower_complex', 2000, 0, 300);
  const c = spot('dlg_crater', 630)!, q = c.site.toLL(c.x, c.z), [a, b] = FIELD.slice(3).split(',').map(Number); assert.ok(Math.abs(q.lon - a) < .001 && Math.abs(q.lat - b) < .001, `核弹坑 ${q.lon},${q.lat} ${FIELD}`);
});
test('地形不会从阶地、幕墙和谷底穿出来', () => {
  for (let x = 160; x < CITY - 60; x += 97) for (const s of [1, -1]) for (const e of [1, 10, 60, 160]) { for (let k = 1; k <= TN; k++) { const h = height(x, s * (tierA(k) + 14), 900, e); assert.ok(h < tierY(k) + .05, `x ${x} 第 ${k} 级 让 ${e}：${h}`); } assert.ok(height(x, s * (WALL - 2), 900, e) < RIM - 50, '幕墙'); assert.ok(height(x, s * 200, 900, e) <= Y0 + .05); }
});
test('镜头按街面算高度：每级阶地、谷底都不会钻到楼板下面，深渊里停在看得见楼的深度', () => {
  for (let x = 160; x < CITY - 60; x += 97) for (const s of [1, -1]) { for (let k = 1; k <= TN; k++) assert.equal(deck(x, s * (tierA(k) + 14)), tierY(k), `x ${x} 第 ${k} 级`); assert.equal(deck(x, s * (ABYSS + 60)), Y0); }
  const h = deck(2000, 0)!; assert.ok(h < Y0 - 200 && h > DEEP + 1000, `深渊 ${h}`); assert.equal(deck(-300, 0), undefined);
});
test('深渊两壁镶楼的一段，岩石凸起不超过一米半，不会把楼埋住', () => {
  for (let x = LOW[0]; x <= LOW[1]; x += 13) for (const s of [1, -1]) for (let y = Y0 - 34; y > Y0 - 240; y -= 9) { const c = jut(x, y, s, 3.6); assert.ok(c < 1.5, `x ${x} 海拔 ${y} 凸 ${c}`); } assert.ok(abyss(LOW[0], 1) > 60);
});
test('深渊有底，两端封口，不会漏出海面', () => {
  assert.ok(DEEP < -1000); assert.ok(pit(2600, 0) && pit(2600, ABYSS - 5) && !pit(2600, ABYSS + 5)); assert.ok(!pit(300, 0)); let n = 0; for (const r of roots()) { const go = (q: Node) => { if (q.id.startsWith('f.') && q.lod === 3) n++; q.kids.forEach(go); }; go(r); } assert.ok(n >= 32);
});
test('每一级区块都罩得住下一级，编号不重复', () => {
  const ids = new Set<string>(), go = (n: Node) => { assert.ok(!ids.has(n.id), n.id); ids.add(n.id); assert.equal(find(n.id), n); for (const k of n.kids) { assert.equal(k.lod, n.lod + 1); for (let i = 0; i < 3; i++) { assert.ok(k.box[i] >= n.box[i] - 420 && k.box[i + 3] <= n.box[i + 3] + 420, `${k.id} 超出 ${n.id}`); } go(k); } }; roots().forEach(go); STORE.forEach(go); assert.ok(ids.size > 300);
});
test('同一个编号每次生成都一样', () => { for (const id of ['h1.1.2.0.7', 'f.1.2.1', 's.1.2', 'gate2', 'e1.0.1', 'store1']) { const a = make(find(id)!), b = make(find(id)!); assert.deepEqual(a.geo?.idx.length, b.geo?.idx.length, id); if (a.geo) assert.deepEqual(a.geo.pos, b.geo!.pos, id); if (a.rock) assert.deepEqual(a.rock.pos, b.rock!.pos, id); assert.ok(a.r > 0 && Number.isFinite(a.r)); } });
test('几个典型机位的三角数在预算内', () => {
  for (const [name, eye, max] of [['60 公里', [2600, 50000, 30000], 9e5], ['12 公里', [2600, 9000, 8000], 1.3e6], ['3 公里', [-1500, 1700, 1800], 2.2e6], ['400 米', [2300, 620, -200], 3.6e6], ['90 米', [2300, 340, -380], 3.6e6]] as const) { let t = 0; const go = (n: Node) => { if (n.kids.length && gap(n.box, eye[0], eye[1], eye[2]) < n.near) n.kids.forEach(go); else t += tris(n); }; roots().forEach(go); assert.ok(t < max, `${name} ${Math.round(t / 1000)}k`); }
});
test('能源储备的五层都在剖面盒里，前沿上方留有岩层', () => {
  for (const [k, d] of DECKS.entries()) { assert.ok(d.y >= BOX[1] && d.y + d.h < BOX[4] && d.z1 <= BOX[5] && d.z1 - d.d >= BOX[2] - 1, d.name); if (k) { assert.ok(d.y + d.h < DECKS[k - 1].y, d.name); assert.ok(d.z1 > DECKS[k - 1].z1, '越往下越靠近谷底'); } const n = Math.floor((-d.z1 - tierA(1)) / 31) + 1; assert.ok((n > TN ? RIM : tierY(n)) > d.y + d.h, `${d.name} 露出山坡`); }
});
test('核弹坑连绵上百公里，坑有深浅，残骸落在坑的附近', () => {
  const p = list(), xs = p.map(q => q.x); assert.ok(p.length > 150 && Math.max(...xs) - Math.min(...xs) > 95000); for (const q of p.slice(0, 20)) assert.ok(shape(q.x, q.z).burnt > .5); const deep = p.filter(q => shape(q.x, q.z).h < -20).length; assert.ok(deep / p.length > .7, `${deep}/${p.length}`); assert.ok(heaps().length > 300);
  // 地面连续：相邻两米高差不突变（滑塌陡坎最陡约七十五度）
  for (let i = 0; i < 4000; i++) { const q = p[i % p.length], a = i * 2.399, r = q.r * (i % 23) / 10, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, h0 = shape(x, z).h, h1 = shape(x + 2, z).h; assert.ok(Math.abs(h1 - h0) < 8, `${x | 0},${z | 0} ${h0} ${h1}`); }
});
test('门前长路：从广场出发一路向南，坡度平缓，路面不进水，路基压得住地形', () => {
  assert.ok(LONG > 12000); let p = road(0); assert.ok(Math.abs(p[0] + 485) < 20); for (let z = 20; z <= LONG; z += 20) { const q = road(z), L = Math.hypot(20, q[0] - p[0]); assert.ok(Math.abs(q[1] - p[1]) / L < .075, `z=${z} 坡度 ${(q[1] - p[1]) / L}`); assert.ok(q[1] > 172, `z=${z} 海拔 ${q[1]}`); p = q; }
  const g = { h: 260, water: -Infinity, veg: 1, surf: 0, surfW: 0 }; roadPatch.apply(road(5000)[0], 5000, 630, g); assert.ok(Math.abs(g.h - road(5000)[1]) < .5); const e = { h: 150, water: 178, veg: 1, surf: 0, surfW: 0 }; roadPatch.apply(road(5000)[0], 5000, 630, e); assert.ok(e.h > e.water);
});
test('输电线：塔距不超过一千一百米，从谷边一直到布格拉', () => { const P = powerSpots(); assert.ok(P.length > 200); for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); assert.ok(d > 250 && d <= 1100, `${i} ${d}`); } const f = site('daliegu:'), b = site('bugela:'), l = f.toLL(P[P.length - 1].x, P[P.length - 1].z), e = b.fromLL(l.lon, l.lat); assert.ok(Math.hypot(...e) < 8000, String(e)); });
test('谷内日照：只有正午照到谷底，偏一小时阴影已过半山腰的一半，偏两小时半山腰以下全在阴影里，坡顶一直有太阳', () => {
  assert.ok(sunLine(0) < Y0 - 20 && sunLine(.1) < Y0 - 20); assert.ok(sunLine(.26) > (Y0 + MID) / 2); assert.ok(sunLine(.5) >= MID && sunLine(-.5) === sunLine(.5)); assert.ok(sunLine(1) < RIM - 20); for (let e = 0; e < 1; e += .02) assert.ok(sunLine(e + .02) >= sunLine(e));
  // 引擎光照里要接上的两句还在
  const src = readFileSync('src/engine/lighting.ts', 'utf8'); for (const s of Object.values(HOOK)) assert.equal(src.split(s).length, 2, s);
});
