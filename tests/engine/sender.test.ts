import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Sender, type Sendable } from '../../src/engine/sender.ts';

const geo = (kb: number) => { const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Uint8Array(kb * 1024), 4); g.setAttribute('position', a); g.setAttribute('normal', a); g.setAttribute('aA', new THREE.BufferAttribute(new Uint8Array(kb * 1024), 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(kb * 256), 1)); return g; };
/** 假的显卡：记下传过的数据，几何走到第二遍时不会重复传 */
const gpu = () => { const has = new Set<object>(), log: number[] = [], up = (a: { array: ArrayLike<number> & { byteLength: number } } | null) => { if (a && !has.has(a)) { has.add(a); log.push(a.array.byteLength); } }; return { has, log, s: new Sender(g => { for (const a of Object.values(g.attributes)) up(a as THREE.BufferAttribute); up(g.index); }, t => { has.add(t); }) }; };
test('每帧不超过限量，共用的数据只传一次，全部传完才算好', async () => {
  const { s, log } = gpu(); let ok: boolean | undefined; s.send([geo(100), undefined, geo(100)]).then(v => { ok = v; }); assert.equal(s.waiting, 600 * 1024); let n = 0; while (s.waiting) { const k = log.length; s.run(250 * 1024); await null; assert.ok(log.slice(k).reduce((a, b) => a + b, 0) <= 250 * 1024); assert.ok(++n < 10); } s.run(1); await null; await null; assert.equal(ok, true); assert.equal(log.length, 6); assert.equal(n, 3);
});
test('单项超过限量也会传，不会卡住', async () => { const { s, log } = gpu(), p = s.send([geo(500)]); for (let i = 0; i < 4; i++) s.run(1024); assert.equal(await p, true); assert.equal(log.length, 3); });
test('中途取消：没传的不再传，传过的收回', async () => { const { s, log, has } = gpu(), ac = new AbortController(), g = geo(100), all = [...Object.values(g.attributes), g.index]; let gone = 0; g.addEventListener('dispose', () => gone++); const p = s.send([g] as Sendable[], ac.signal); s.run(1024); ac.abort(); s.run(1e9); assert.equal(await p, false); assert.equal(log.length, 1); assert.equal(gone, 1); assert.equal(all.filter(a => has.has(a!)).length, 2); });
