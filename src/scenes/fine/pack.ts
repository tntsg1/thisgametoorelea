// 读精细模型的 .bin：四字节的目录长度，JSON 目录，再是各段数据。由 assets_src/fine 里的脚本生成。
import * as THREE from 'three';
import type { Assets } from '../../../contracts/world.ts';

interface Entry { n: number; i: [number, number, number]; a: Record<string, [number, number, string]>; box: number[] }
export interface Pack { m: Record<string, THREE.BufferGeometry>; /** 目录里附带的数据 */ x: any; bytes: number }
const T = { f4: Float32Array, i1: Int8Array, u1: Uint8Array, u2: Uint16Array } as const;
export async function readPack(assets: Assets, name: string): Promise<Pack> {
  const b = await assets.bytes(`assets/bake/fine/${name}.bin`), n = new DataView(b).getUint32(0, true), d = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { m: Record<string, Entry> }, o = 4 + n, m: Pack['m'] = {};
  for (const [k, e] of Object.entries(d.m)) { const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(e.i[2] === 2 ? new Uint16Array(b, o + e.i[0], e.i[1]) : new Uint32Array(b, o + e.i[0], e.i[1]), 1));
    for (const [a, [at, c, t]] of Object.entries(e.a)) g.setAttribute(a, new THREE.BufferAttribute(new T[t as keyof typeof T](b, o + at, e.n * c), c, t !== 'f4')); const [x0, y0, z0, x1, y1, z1] = e.box; g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); m[k] = g; }
  return { m, x: d, bytes: b.byteLength };
}
