import assert from 'node:assert/strict';
import test from 'node:test';
import { PARTS, make } from '../../src/scenes/battle/craft.ts';
import { cast } from '../../src/scenes/battle/cast.ts';
import { CUTS, END, LINES, camera, height } from '../../src/scenes/battle/plot.ts';
import { hulk, SHIP } from '../../src/scenes/city/hulk.ts';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import { FLEET, berth } from '../../src/scenes/ship/fleet.ts';

/** 读还没压成整数的顶点：压完以后坏点会变成 0，看不出来 */ const raw = (m: Mesh) => { const g = m as unknown as { P: Float32Array[]; n: number }; let k = g.n * 3; for (const p of g.P) { const e = Math.min(k, p.length); if (bad(p.subarray(0, e)) >= 0) return false; k -= e; } return true; };
/** 第一个不是数字的位置 */ const bad = (a: ArrayLike<number>) => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return i; return -1; };

test('抢飞艇：字幕按时间排好，章节都在 401–404', () => {
  for (let i = 0; i < LINES.length; i++) { const [T, ch, s] = LINES[i]; assert.ok(T >= 0 && T < END && s.length < 48, s); if (i) assert.ok(T > LINES[i - 1][0], s); assert.ok(ch === 0 || ch >= 401 && ch <= 404, s); }
});
test('抢飞艇：镜头每一刻都有效，一个镜头里面不会突然跳开', () => {
  let p = camera(0); for (let T = 0; T <= END; T += 1 / 60) { const c = camera(T); assert.equal(bad([...c.eye, ...c.at, c.fov]), -1, `${T.toFixed(2)} 秒`); assert.ok(c.fov > 8 && c.fov < 90, `${T.toFixed(2)} 秒视角 ${c.fov}`); assert.ok(Math.hypot(c.eye[0] - c.at[0], c.eye[1] - c.at[1], c.eye[2] - c.at[2]) > 1, `${T.toFixed(2)} 秒`);
    if (!CUTS.some(k => k > T - 1 / 60 - 1e-6 && k <= T + 1e-6)) assert.ok(Math.hypot(c.eye[0] - p.eye[0], c.eye[1] - p.eye[1], c.eye[2] - p.eye[2]) < 16, `${T.toFixed(2)} 秒镜头跳了一下`); p = c; }
});
test('抢飞艇：人、烟、曳光弹、绳子和道具没有坏点', () => {
  for (const [k, v] of Object.entries(cast())) { assert.ok(v.length > 0, k); assert.equal(bad(v), -1, k); } for (const k of PARTS) { const m = make(k); assert.ok(m.ni > 0 && raw(m), k); m.free(); }
  for (let T = 0; T <= END; T += .5) assert.ok(height(T) > 300, `${T} 秒飞艇太低`);
});
test('钢铁之心号：四种精度的每一块都没有坏点，越细三角越多', () => {
  let last = 0; for (const q of [0, 1, 2, 3] as const) { let n = 0; for (const k of SHIP) { const m = new Mesh(0, 0, 0); m.frame(0, 0, 0, 1, 0); hulk(m, k, q); assert.ok(m.ni || !q, `${k} 第 ${q} 档是空的`); assert.ok(raw(m), `${k} 第 ${q} 档有坏点`); n += m.ni / 3; m.free(); } assert.ok(n > last * 1.5, `第 ${q} 档 ${n}`); last = n; } assert.ok(last < 480000, String(last));
});
test('钢铁之心号：任何一章最多停在一处，海拔正常', () => {
  for (let ch = 370; ch < 780; ch++) { assert.ok(FLEET.filter(b => ch >= b.from && ch < b.to).length <= 1, String(ch)); const b = berth(ch); if (b) { const y = b.y(ch); assert.ok(y > 20 && y < 3000, `${ch} 章 ${y}`); } }
});
