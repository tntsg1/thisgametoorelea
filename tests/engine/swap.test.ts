import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Swap } from '../../src/engine/swap.ts';

/** 假的闸门：标记不同就是另一份程序 */
function setup() {
  const plain = {} as WebGLProgram, cut = {} as WebGLProgram, now = new Map<THREE.Material, WebGLProgram>(), state = { done: false, compiled: 0 };
  const s = new Swap({ program: m => now.get(m), done: p => p === plain || state.done }, o => { state.compiled++; const m = (o as THREE.Mesh).material as THREE.Material; now.set(m, m.userData.cutOn ? cut : plain); }, m => { m.userData.cutOn = true; }, m => { delete m.userData.cutOn; });
  return { s, state, now, plain };
}
const mesh = () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());

test('换版本：编译好之前保持旧标记，编译好以后一族一起换', () => {
  const { s, state, now, plain } = setup(), o = mesh(), m = o.material as THREE.Material, other = new THREE.MeshStandardMaterial(), list = [m, other]; for (const q of list) Object.defineProperty(q.userData, 'kin', { value: list }); now.set(m, plain);
  s.add(o, m); s.add(o, other); assert.equal(s.waiting, 1); s.step(); assert.equal(state.compiled, 1); assert.ok(!m.userData.cutOn && !other.userData.cutOn); s.step(); assert.ok(!m.userData.cutOn);
  state.done = true; s.step(); assert.ok(m.userData.cutOn && other.userData.cutOn); assert.equal(s.waiting, 0);
});
test('换版本：从没画过的直接换；中途取消不留标记', () => {
  const { s, now, plain } = setup(), a = mesh(), b = mesh(); s.add(a, a.material as THREE.Material); s.step(); assert.ok((a.material as THREE.Material).userData.cutOn);
  now.set(b.material as THREE.Material, plain); s.add(b, b.material as THREE.Material); s.step(); s.clear(); s.step(); assert.ok(!(b.material as THREE.Material).userData.cutOn);
});
