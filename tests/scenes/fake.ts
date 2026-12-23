// 假的世界：不开浏览器、不要显卡就能让 CityStream 跑起来。区块当场生成，网格只建对象不上传。测试和 tools/citymem.mjs --stage 用。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { chunk, type ChunkReq } from '../../src/scenes/city/chunk.ts';
import { SITES } from '../../src/scenes/city/sites/index.ts';
import { town } from '../../src/scenes/city/town.ts';
import { site, type V3 } from '../../src/shared/geo.ts';

export interface Fake { world: World; mounts: Set<{ o: THREE.Object3D; m: Mount }>; /** 还没做的区块任务 */ queue: (() => void)[]; /** 对准某个场地：地面点、距离、倾角、朝向（度） */ look(id: string, x: number, z: number, dist: number, tilt: number, heading?: number): void; /** 做完全部任务；gen 记下每块的请求 */ gen: ChunkReq[] }
export function fake(): Fake {
  const queue: Fake['queue'] = [], gen: ChunkReq[] = [], mounts: Fake['mounts'] = new Set(), cam = { pos: [0, 0, 2e7] as V3, forward: [0, 0, -1] as V3, up: [0, 1, 0] as V3, fovY: .7, viewW: 1600, viewH: 900, alt: 0, agl: 0, moving: false }, gl = { domElement: { addEventListener() {}, removeEventListener() {} }, getRenderTarget: () => null, setRenderTarget() {}, compileAsync: () => Promise.resolve() }, never = () => new Promise<never>(() => {});
  const world = { renderer: gl, scene: new THREE.Scene(), camera: cam, chapter: 630, sun: [0, 0, 1] as V3, night: 0, time: 0, site, assets: { json: never, bytes: never }, baked: never,
    on: () => () => {}, groundAt: (key: string, x: number, z: number) => town(SITES.find(s => s.siteKey === key)!.id).y(x, z), prime() {}, send: async (_l: unknown, q?: AbortSignal) => !q?.aborted,
    jobs: { upload: (f: () => void) => f(), run: (_: string, q: ChunkReq, o?: { signal?: AbortSignal }) => new Promise((ok, no) => { queue.push(() => { if (o?.signal?.aborted) no(Object.assign(new Error('停'), { name: 'AbortError' })); else { gen.push(q); ok(chunk(q)); } }); }) },
    mount(o: THREE.Object3D) { const m = { object: o, visible: true, move() {}, dispose() { mounts.delete(e); } } as unknown as Mount, e = { o, m }; mounts.add(e); return m; } } as unknown as World;
  const look: Fake['look'] = (id, x, z, dist, tilt, heading = 0) => {
    const f = site(SITES.find(s => s.id === id)!.siteKey), t = tilt * Math.PI / 180, h = heading * Math.PI / 180, F = [Math.sin(h) * Math.sin(t), -Math.cos(t), -Math.cos(h) * Math.sin(t)], y = town(id).y(x, z), a = f.toWorld(x - F[0] * dist, y - F[1] * dist, z - F[2] * dist), b = f.toWorld(x, y, z), d = [0, 1, 2].map(i => b[i] - a[i]), l = Math.hypot(...d); cam.pos = a as V3; cam.forward = d.map(v => v / l) as V3; const u = f.dir(x, z), k = u[0] * cam.forward[0] + u[1] * cam.forward[1] + u[2] * cam.forward[2], w = [0, 1, 2].map(i => u[i] - k * cam.forward[i]), m = Math.hypot(...w) || 1; cam.up = w.map(v => v / m) as V3;
  };
  return { world, mounts, queue, look, gen };
}
/** 一直更新到没有任务可做，再多走 n 帧让淡入结束。返回帧数 */
export async function settle(f: Fake, s: { update(dt: number): void }, n = 40): Promise<number> {
  let k = 0, calm = 0; while (calm < n && k < 6000) { s.update(1 / 30); k++; if (f.queue.length) { calm = 0; for (const q of f.queue.splice(0)) q(); await new Promise(r => setImmediate(r)); } else { calm++; if (calm % 8 === 0) await new Promise(r => setImmediate(r)); } } return k;
}
