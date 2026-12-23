import assert from 'node:assert/strict';
import test from 'node:test';
import { Rig, type View } from '../../src/engine/camera.ts';
import { D2R, R, llToDir, type V3 } from '../../src/shared/geo.ts';
import { dot, len, norm, sub } from '../../src/shared/vec.ts';

const flat = () => { const r = new Rig({ ground: () => 100 }); r.w = 1600; r.h = 900; return r; };
const view = (o: Partial<View> = {}): View => ({ dir: llToDir(110, 33), h: 100, dist: 2000, heading: .4, tilt: .9, ...o });
const screen = (r: Rig, p: V3) => { const d = sub(p, r.pos), z = dot(d, r.F), t = Math.tan(r.fovY / 2); return [(dot(d, r.right) / z / t / (r.w / r.h) + 1) / 2 * r.w, (1 - dot(d, r.Up) / z / t) / 2 * r.h]; };
const close = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} ≠ ${b}`);

test('视角描述与镜头状态往返一致', () => { for (const v of [view(), view({ dist: 1.5e7, tilt: .2 }), view({ tilt: 0, heading: 1 }), view({ dir: llToDir(-179.9, -70), heading: -2 })]) { const r = flat(); r.set(v); const w = r.view(); close(w.dist / v.dist, 1, 1e-3); close(w.heading, v.heading, 1e-3); close(w.tilt, v.tilt, 1e-3); close(len(sub(w.dir, v.dir)) * R, 0, v.dist * 1e-3 + .5); } });
test('滚轮缩放时光标下的点不动，从太空一直到贴地', () => { const r = flat(); r.set(view({ dist: 1.6e7, tilt: 0 })); const x = 1000, y = 380; const g = r.cast(r.ray(x, y))!; for (let i = 0; i < 160 && len(sub(g, r.pos)) > 30; i++) { r.zoom(.9, g, x, y); r.collide(); const s = screen(r, g); close(s[0], x, 2, 'x'); close(s[1], y, 2, 'y'); } assert.ok(len(sub(g, r.pos)) < 40); });
test('拖动时抓住的点跟着光标走', () => { for (const v of [view(), view({ dist: 9e6, tilt: 0 }), view({ dist: 300, tilt: 1.3 })]) { const r = flat(); r.set(v); const g = r.cast(r.ray(800, 600))!; r.hold(g, 700, 660); const s = screen(r, g); close(s[0], 700, 1); close(s[1], 660, 1); close(Math.abs(dot(r.right, norm(r.pos))), 0, 1e-9, '横滚'); } });
test('倾斜转到贴地以后可以继续抬头看天，镜头不进地面', () => { const r = flat(); r.set(view()); const g = r.cast(r.F)!; for (let i = 0; i < 80; i++) { r.orbit(0, .05, g); r.collide(); assert.ok(r.agl >= 1.69, String(r.agl)); } assert.ok(r.angles().tilt > 2.9); });
test('绕点旋转保持距离', () => { const r = flat(); r.set(view()); const g = r.cast(r.F)!, d = len(sub(r.pos, g)); for (let i = 0; i < 40; i++) r.orbit(.1, 0, g); close(len(sub(r.pos, g)), d, 1e-3); });
test('越过极点和 180° 经线平移不出现非数', () => { const r = flat(); for (const d of [llToDir(20, 89.99), llToDir(180, 10), [0, 1, 0] as V3, [0, -1, 0] as V3]) { r.set(view({ dir: d, dist: 5e4 })); for (let i = 0; i < 60; i++) { r.slide(500, 900); r.collide(); assert.ok([...r.pos, ...r.F, ...r.Up].every(Number.isFinite)); close(dot(r.F, r.Up), 0, 1e-9); } } });
test('求交不会漏掉山脊', () => { const r = new Rig({ ground: d => 100 + 900 * Math.max(0, 1 - Math.abs(Math.atan2(d[0], d[2]) / D2R - 110) * 200) }); r.w = 1600; r.h = 900; r.set({ dir: llToDir(109.97, 0), h: 100, dist: 12000, heading: -Math.PI / 2, tilt: 1.5 }); const p = r.cast(r.F)!; assert.ok(p && len(p) - R > 150, String(p && len(p) - R)); });
