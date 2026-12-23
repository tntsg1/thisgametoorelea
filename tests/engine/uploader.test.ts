import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bytesOf, Uploader } from '../../src/engine/uploader.ts';

const geo = (verts: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3)); return g; };
const obj = (...g: THREE.BufferGeometry[]) => { const o = new THREE.Group(); for (const x of g) o.add(new THREE.Mesh(x)); return o; };
test('字节数：共用的交错缓冲只算一次，索引也算', () => { const b = new THREE.InterleavedBuffer(new Float32Array(60), 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(30), 1)); assert.equal(bytesOf(g), 300); });
test('每帧不超过上限，后挂上的先传，全部传完，不重复', () => { const u = new Uploader(new THREE.Material()), gs = [100, 100, 100, 100, 100].map(geo), o = obj(...gs); u.add(o); u.add(o); assert.equal(u.fresh, 6000); assert.deepEqual(u.take(2400), [gs[4], gs[3]]); assert.deepEqual(u.take(2400), [gs[2], gs[1]]); assert.deepEqual(u.take(2400), [gs[0]]); assert.equal(u.waiting, 0); assert.equal(u.take(2400).length, 0); });
test('比上限还大的网格也能传，但单独占一帧', () => { const u = new Uploader(new THREE.Material()), big = geo(1000), s = geo(10); u.add(obj(s, big)); assert.deepEqual(u.take(500), [big]); assert.deepEqual(u.take(500), [s]); });
test('排队时被释放的网格不再上传；重新使用时会再登记', () => { const u = new Uploader(new THREE.Material()), a = geo(10), b = geo(10); u.add(obj(a, b)); b.dispose(); assert.deepEqual(u.take(1e6), [a]); u.add(obj(b)); assert.deepEqual(u.take(1e6), [b]); });
