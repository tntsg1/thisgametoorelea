import assert from 'node:assert/strict';
import test from 'node:test';
import { Rig, aimH, type View } from '../../src/engine/camera.ts';
import { D2R, R, llToDir, type V3 } from '../../src/shared/geo.ts';
import { dot, len, norm, sub } from '../../src/shared/vec.ts';

const flat = () => { const r = new Rig({ ground: () => 100 }); r.w = 1600; r.h = 900; return r; };
const view = (o: Partial<View> = {}): View => ({ dir: llToDir(110, 33), h: 100, dist: 2000, heading: .4, tilt: .9, ...o });
const screen = (r: Rig, p: V3) => { const d = sub(p, r.pos), z = dot(d, r.F), t = Math.tan(r.fovY / 2); return [(dot(d, r.right) / z / t / (r.w / r.h) + 1) / 2 * r.w, (1 - dot(d, r.Up) / z / t) / 2 * r.h]; };
const close = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} ≠ ${b}`);

test('视角描述与镜头状态往返一致', () => { for (const v of [view(), view({ dist: 1.5e7, tilt: .2 }), view({ tilt: 0, heading: 1 }), view({ dir: llToDir(-179.9, -70), heading: -2 })]) { const r = flat(); r.set(v); const w = r.view(); close(w.dist / v.dist, 1, 1e-3); close(w.heading, v.heading, 1e-3); close(w.tilt, v.tilt, 1e-3); close(len(sub(w.dir, v.dir)) * R, 0, v.dist * 1e-3 + .5); } });
test('滚轮缩放时光标下的点不动，从太空一直到贴地', () => { const r = flat(); r.set(view({ dist: 1.6e7, tilt: 0 })); const x = 1000, y = 380; const g = r.cast(r.ray(x, y))!; for (let i = 0; i < 160 && len(sub(g, r.pos)) > 30; i++) { r.zoom(.9, g, x, y); r.collide(); const s = screen(r, g); close(s[0], x, 2, 'x'); close(s[1], y, 2, 'y'); } assert.ok(len(sub(g, r.pos)) < 40); });
test('拖动时抓住的点跟着光标走', () => { for (const v of [view(), view({ dist: 9e6, tilt: 0 }), view({ dist: 300, tilt: 1.3 })]) { const r = flat(); r.set(v); const g = r.cast(r.ray(800, 600))!; r.drag(g, 700, 660); const s = screen(r, g); close(s[0], 700, 1); close(s[1], 660, 1); close(Math.abs(dot(r.right, norm(r.pos))), 0, 1e-9, '横滚'); } });
test('倾斜转到贴地以后可以继续抬头看天，镜头不进地面', () => { const r = flat(); r.set(view()); const g = r.cast(r.F)!; for (let i = 0; i < 80; i++) { r.orbit(0, .05, g); r.collide(); assert.ok(r.agl >= 1.69, String(r.agl)); } assert.ok(r.angles().tilt > 2.9); });
test('绕点旋转保持距离', () => { const r = flat(); r.set(view()); const g = r.cast(r.F)!, d = len(sub(r.pos, g)); for (let i = 0; i < 40; i++) r.orbit(.1, 0, g); close(len(sub(r.pos, g)), d, 1e-3); });
test('越过极点和 180° 经线平移不出现非数', () => { const r = flat(); for (const d of [llToDir(20, 89.99), llToDir(180, 10), [0, 1, 0] as V3, [0, -1, 0] as V3]) { r.set(view({ dir: d, dist: 5e4 })); for (let i = 0; i < 60; i++) { r.slide(500, 900); r.collide(); assert.ok([...r.pos, ...r.F, ...r.Up].every(Number.isFinite)); close(dot(r.F, r.Up), 0, 1e-9); } } });
test('求交不会漏掉山脊', () => { const r = new Rig({ ground: d => 100 + 900 * Math.max(0, 1 - Math.abs(Math.atan2(d[0], d[2]) / D2R - 110) * 200) }); r.w = 1600; r.h = 900; r.set({ dir: llToDir(109.97, 0), h: 100, dist: 12000, heading: -Math.PI / 2, tilt: 1.5 }); const p = r.cast(r.F)!; assert.ok(p && len(p) - R > 150, String(p && len(p) - R)); });

/** 连续缩放，返回每一步地球转过的角度（度） */
const run = (r: Rig, k: number, n: number, x: number, y: number) => { const g = r.cast(r.ray(x, y)), a: number[] = []; let u = norm(r.pos); for (let i = 0; i < n; i++) { r.zoom(k, g, x, y); r.collide(); const v = norm(r.pos); a.push(Math.acos(Math.min(1, dot(u, v))) / D2R); u = v; } return a; };
const jerk = (a: number[]) => Math.max(...a.slice(1).map((v, i) => Math.abs(v - a[i])));
test('从街区拉远到太空，光标在任何位置都没有突然的转动', () => { for (const [x, y] of [[800, 450], [300, 780], [1500, 860], [800, 80]]) { const r = flat(); r.set(view({ dist: 12000, tilt: .8 })); const a = run(r, 1.03, 400, x, y); assert.ok(Math.max(...a) < 1.2, `${x},${y} 单步 ${Math.max(...a)}`); assert.ok(jerk(a) < .08, `${x},${y} 突变 ${jerk(a)}`); assert.ok(r.angles().tilt < .02); } });
test('光标在屏幕中心时，拉远以后中心仍是原来的地方', () => { const r = flat(); r.set(view({ dist: 12000, tilt: .8 })); run(r, 1.03, 400, 800, 450); close(Math.acos(dot(norm(r.pos), view().dir)) / D2R, 0, .5); });
test('光标在星空上滚动只改变高度，不会飞离地球', () => { const r = flat(); r.set(view({ dist: 2.2e7, tilt: 0 })); r.collide(); const u = norm(r.pos), a = r.agl; assert.equal(r.cast(r.ray(1550, 40)), undefined); run(r, .97, 60, 1550, 40); close(dot(u, norm(r.pos)), 1, 1e-9); assert.ok(r.agl < a * .2); });
test('拖到地球边缘和外面，转动速度也有上限', () => { const r = flat(); r.set(view({ dist: 2.2e7, tilt: 0 })); let x = 900; const y = 450, g = r.grab(x, y, r.cast(r.ray(x, y)))!; let u = norm(r.pos); while (x < 1500) { x += 5; r.drag(g, x, y, 5, 0); const v = norm(r.pos), t = Math.acos(Math.min(1, dot(u, v))) / D2R / 5; assert.ok(t < .5, `x=${x} 每像素 ${t}°`); u = v; } });
test('飞到竖井上方时以井口为准，山谷和远景照旧', () => {
  const c = llToDir(110, 33), off = (d: V3) => len(sub(d, c)) * R;
  const well = (d: V3) => off(d) < 130 ? -1300 : 220 + off(d) * .1; const h = aimH(well, c, 900); assert.ok(h > 220 && h < 300, '' + h);
  assert.equal(aimH(well, c, 60000), -1300); assert.equal(aimH(well, c, 200), -1300);
  const valley = (d: V3) => 100 + off(d) * .7; close(aimH(valley, c, 900), 100, .01);
});
test('镜头在地下的剖面坑里时，视点离镜头有一段距离，飞去别处不会变成无效值', () => { const r = flat(); r.set(view({ h: -500, dist: 60, tilt: .8 })); assert.ok(len(r.pos) < R + 100, '在地面以下'); const v = r.view(); assert.ok(v.dist >= 20, `${v.dist}`); for (const q of [v.dist, v.h, v.heading, v.tilt, ...v.dir]) assert.ok(Number.isFinite(q)); });

/** 海底两百五十米深、可以穿过去的海面 */
const deep = () => { const r = new Rig({ ground: () => -250, sea: () => true }); r.w = 1600; r.h = 900; return r; };
test('能下潜的地方：滚轮一直滚能穿过海面降到海床，再拉远能回到海面以上，镜头从不停在海面上', () => {
  const r = deep(); r.set(view({ h: -250, dist: 3000, tilt: .5 })); r.collide(); const g = r.cast(r.ray(800, 450))!; close(len(g) - R, -250, 1); let wet = false, out = false, p = len(r.pos) - R;
  for (let i = 0; i < 560; i++) { r.zoom(.985, g, 800, 450); r.collide(); const z = len(r.pos) - R; assert.ok(Math.abs(z) > .29, String(z)); assert.ok(z <= p + 1e-6, `${z} ${p}`); p = z; if (z < 0) wet = true; } assert.ok(wet && r.agl < 3, String(r.agl)); close(len(r.pos) - R, -250 + r.agl, .01);
  for (let i = 0; i < 560; i++) { r.zoom(1.015, g, 800, 450); r.collide(); const z = len(r.pos) - R; assert.ok(Math.abs(z) > .29, String(z)); if (z > 0) out = true; } assert.ok(out);
});
test('在海面上下来回慢慢挪，也只会停在水上或水下', () => { const r = deep(), u = norm(view().dir); r.orient(0, 1.4, u); let z = 2; for (const s of [-.05, .05]) for (let i = 0; i < 80; i++) { const a = len(r.pos) - R; r.pos = [0, 1, 2].map(k => u[k] * (R + (i || s > 0 ? a : z) + s)) as V3; r.collide(); z = len(r.pos) - R; assert.ok(Math.abs(z) > .299, String(z)); if (i === 79) assert.equal(z > 0, s > 0); } });
test('别处的海面照旧挡住镜头', () => { const r = new Rig({ ground: () => 0, sea: () => false }); r.w = 1600; r.h = 900; r.set(view({ h: 0, dist: 500, tilt: .5 })); const g = r.cast(r.F)!; for (let i = 0; i < 300; i++) { r.zoom(.97, g, 800, 450); r.collide(); } assert.ok(len(r.pos) - R >= 1.69); });
