// 巨石城的巨壁：四座城门都在，墙是连着的，别的楼不压在墙里，第 557 章起停止加高，每一段的面数有上限。
import assert from 'node:assert/strict';
import test from 'node:test';
import { damAt, segments } from '../../src/scenes/city/home/jushi_dam.ts';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import { gates, places } from '../../src/scenes/city/places.ts';

const S = segments(gates), jushi = places.find(p => p.id === 'jushi')!;

test('四座城门都切在登记的位置，墙段首尾相接', () => {
  assert.equal(S.filter(q => q.g).length, 4); for (const q of S) if (q.g) { const o = [q.g.p[0] - q.x, q.g.p[1] - q.z], s = o[0]! * q.ux + o[1]! * q.uz, t = o[1]! * q.ux - o[0]! * q.uz; assert.ok(Math.abs(s) < 1 && Math.abs(t) < 8, `门洞和大路错开了 ${s.toFixed(1)} 米`); }
  S.forEach((q, i) => { const n = S[(i + 1) % S.length]!, a = [q.x + q.ux * q.L / 2, q.z + q.uz * q.L / 2], b = [n.x - n.ux * n.L / 2, n.z - n.uz * n.L / 2]; assert.ok(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < .5, `第 ${i} 段和下一段之间有缝`); });
  assert.ok(S.filter(q => q.kind === 'bay').length > 50); assert.ok(S.filter(q => q.kind === 'dorm').length > 90);
});
test('门洞中间是空的，墙里面算墙', () => { for (const g of gates) { assert.ok(damAt(gates, g.p[0], g.p[1])); assert.ok(!damAt(gates, g.p[0] - g.n[0] * 60, g.p[1] - g.n[1] * 60)); assert.ok(!damAt(gates, g.p[0] + g.n[0] * 60, g.p[1] + g.n[1] * 60)); } });
// 有意放在墙里的只有两种：门洞旁的岗亭，和巨壁夹在中间的那座大厦（247）
test('别的楼不压在墙里', () => {
  for (const ch of [400, 630, 1032]) { const bad = jushi.blds!(ch).filter(b => b.h > 8 && b.h < 600 && damAt(gates, b.x, b.z)).map(b => `${b.x | 0},${b.z | 0}`); assert.equal(bad.length, 0, `第 ${ch} 章有 ${bad.length} 座：${bad.slice(0, 8).join(' ')}`); }
});
test('每一段墙的面数不超过上限，第 557 章起没有塔吊和模板', () => {
  const run = (ch: number, lod: number, far: boolean, mid: boolean) => { let top = 0, sum = 0; for (const it of jushi.era(ch).items) { if (it.min > lod || (it.max ?? 9) < lod || !S.some(q => Math.hypot(q.x - it.x, q.z - it.z) < 1.5)) continue; const m = new Mesh(0, 0); m.far = far; m.mid = mid; it.build(m, 0, lod, () => 0, new Mesh(0, 0)); top = Math.max(top, m.ni / 3); sum += m.ni / 3; } return { top, sum }; };
  const far = run(630, 2, true, false), near = run(630, 3, false, false), work = run(500, 3, false, false); assert.ok(far.top < 1300 && far.sum > 20000, `远处一段最多 ${far.top}`); assert.ok(near.top < 14500, `近处一段最多 ${near.top}`); assert.ok(work.sum > near.sum + 20000, '施工的东西没画出来');
});
