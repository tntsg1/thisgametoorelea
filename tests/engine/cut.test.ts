import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CutAway } from '../../src/engine/cut.ts';
import { EU } from '../../src/engine/lighting.ts';
import { dugOut } from '../../src/engine/veg.ts';
import { site } from '../../src/shared/geo.ts';
const K = 'qingquan:', f = site(K), G = 60, box: [number, number, number, number, number, number] = [100, 20, -40, 180, 90, 40], mk = () => { const c = new CutAway({}, () => G); c.set({ siteKey: K, box }); return c; };
test('剖面盒：盒内地面变成坑底，盒外不变', () => { const c = mk(); assert.equal(c.ground(f.dir(140, 0)), 20); assert.equal(c.ground(f.dir(181, 0)), undefined); assert.equal(c.ground(f.dir(140, 41)), undefined); c.set(undefined); assert.equal(c.ground(f.dir(140, 0)), undefined); assert.equal(EU.uCutOn.value, 0); });
test('镜头进坑后被坑壁和坑底挡住，不会被弹回地面', () => {
  const c = mk(), at = (x: number, y: number, z: number) => { const p = c.hold(f.toWorld(x, y, z)); return p && f.toLocal(p); };
  const a = at(140, 40, 0)!; assert.ok(Math.abs(a[1] - 40) < 1e-3); const w = at(183, 40, 0)!; assert.ok(w[0] < 180 && w[0] > 178 && Math.abs(w[1] - 40) < 1e-3); const b = at(140, 15, 0)!; assert.ok(b[1] > 20.5); assert.equal(at(140, 75, 0), undefined); assert.equal(at(300, 40, 0), undefined);
});
test('着色器用的盒子矩阵把盒内的点映射到正负一以内', () => {
  const c = mk(), cam = f.toWorld(90, 300, 25); c.update(cam); const q = (x: number, y: number, z: number) => { const w = f.toWorld(x, y, z); return new THREE.Vector3(w[0] - cam[0], w[1] - cam[1], w[2] - cam[2]).applyMatrix4(EU.uCutM.value); };
  assert.ok(q(140, 55, 0).length() < 1e-3); const e = q(180, 90, 40); for (const k of [e.x, e.y, e.z]) assert.ok(Math.abs(k - 1) < 2e-3, String(k)); assert.ok(q(181, 50, 0).x > 1.01); assert.ok(c.inside(f.toWorld(110, 30, 30)) && !c.inside(f.toWorld(110, 95, 30))); assert.ok(c.near(f.toWorld(200, 60, 0), 30) && !c.near(f.toWorld(400, 60, 0), 30));
});
test('坑壁沿地面起伏，坑沿和地面齐平', () => { const c = new CutAway({}, (_f, x) => G + x * .1); c.set({ siteKey: K, box }); const p = c.mesh.geometry.getAttribute('position'); let hi = -1e9; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 140, y = p.getY(i) + 55; assert.ok(y <= G + x * .1 + .05); hi = Math.max(hi, y); } assert.ok(Math.abs(hi - (G + 18.04)) < .1); });
test('剖面盒里的树和地块不提交：整棵在盒内才算，盒沿上和盒外的留着', () => {
  const c = mk(), p = f.toWorld(90, 130, 60); c.update(p); const at = (x: number, z: number, r: number) => { const w = f.toWorld(x, G, z); return dugOut(EU.uCutM.value.elements, EU.uCutS.value, [w[0] - p[0], w[1] - p[1], w[2] - p[2]], r); };
  assert.ok(at(140, 0, 5)); assert.ok(at(174, 34, 5)); assert.ok(at(106, -34, 5)); assert.ok(!at(177, 0, 5)); assert.ok(!at(140, -37, 5)); assert.ok(!at(260, 0, 5)); assert.ok(!at(140, 0, 45)); assert.ok(c.holds(f.toWorld(140, G, 0), 30, G - 5, G + 5)); assert.ok(!c.holds(f.toWorld(140, G, 0), 42, G - 5, G + 5)); assert.ok(!c.holds(f.toWorld(140, G, 0), 30, G - 5, 95)); assert.ok(!c.holds(f.toWorld(140, G, 0), 30, 15, G)); c.set(undefined);
});
