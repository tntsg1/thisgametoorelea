import assert from 'node:assert/strict';
import test from 'node:test';
import type * as THREE from 'three';
import { Gate } from '../../src/engine/gate.ts';

test('闸门：等待编译的程序被释放后不再查询，也不占名额', () => {
  const dead = new Set<object>(), ready = new Set<object>(); let bad = 0; const UNIFORMS = 0x8B86, DONE = 0x91B1;
  const gl = { getExtension: () => ({}), getProgramInfoLog: () => '', deleteProgram: (p: object) => { dead.add(p); }, getProgramParameter: (p: object, k: number) => { if (dead.has(p)) { bad++; return null; } return k === DONE ? ready.has(p) : 1; } };
  const props = new Map<object, { currentProgram?: { program: object }; __version: number }>(), get = (m: object) => props.get(m) ?? props.set(m, { __version: 0 }).get(m)!; let drawn = 0;
  const r = { getContext: () => gl, properties: { get }, renderBufferDirect: (_c: unknown, _s: unknown, _g: unknown, m: { p: object; version: number }) => { const q = get(m); q.currentProgram ??= { program: m.p }; gl.getProgramParameter(m.p, UNIFORMS); drawn++; } };
  const gate = new Gate(r as unknown as THREE.WebGLRenderer), mat = () => ({ p: {}, version: 0, name: 'm' }), draw = (m: object) => (r.renderBufferDirect as (...a: unknown[]) => void)({}, {}, {}, m, { name: '' }, null), a = mat(), b = mat(), c = mat(); gate.on = true;
  gate.frame = 1; draw(a); draw(b); draw(c); assert.equal(drawn, 0); assert.equal(gate.waiting, 2);
  gl.deleteProgram(a.p); gl.deleteProgram(b.p); assert.equal(gate.waiting, 0); assert.ok(gate.done(a.p as WebGLProgram)); gate.frame = 2; draw(c); assert.equal(gate.waiting, 1); ready.add(c.p); gate.frame = 3; draw(c); assert.equal(drawn, 1); assert.equal(bad, 0);
});
