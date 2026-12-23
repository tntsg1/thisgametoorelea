// 撒在大片地面上的一堆堆东西：核弹坑里的残骸、门前的长路、输电塔。镜头进到几公里内才按堆加载，近处换成细的一级，离开就释放。
import * as THREE from 'three';
import type { LightGroup, Mount, World } from '../../../contracts/world.ts';
import { CityMaterial } from '../city/material.ts';
import { FIELD, GD, GN, HALF, heaps } from './crater.ts';
import { forts } from './fort.ts';
import { lampPoints } from './lamps.ts';
import { SITE } from './plan.ts';
import { assemble } from './stream.ts';
import { SEG, powerSpots, roadSpots, type Spot } from './track.ts';
import type { Job } from './crater.ts';
import type { Made } from './tree.ts';

/** 离开多少秒后释放、同时在算的堆数 */
const REST = 20, FLIGHT = 3;
/** 一类东西：场地、位置表、每堆取的地面网格（半宽、格距、格数）、看得见的距离、换细级的距离、镜头多高以下才开、范围（中心和半宽）、是否需要下一堆的脚高 */
export interface Kind { task: Job['kind']; name: string; site: string; list: () => Spot[]; half: number; d: number; n: number; see: number; fine: number; top: number; box: [number, number, number, number]; next?: boolean }
export const KINDS: Kind[] = [
  { task: 'pit', name: '残骸', site: FIELD, list: heaps, half: HALF, d: GD, n: GN, see: 5200, fine: 620, top: 9000, box: [0, 0, 66000, 40000] },
  { task: 'road', name: '长路', site: SITE, list: roadSpots, half: SEG * .75, d: 12.5, n: 25, see: 6500, fine: 480, top: 9000, box: [-2000, 7000, 12000, 16000] },
  { task: 'fort', name: '旧防线', site: SITE, list: forts, half: 80, d: 5, n: 33, see: 5200, fine: 420, top: 7000, box: [-500, 0, 8000, 9000] },
  { task: 'power', name: '输电塔', site: SITE, list: powerSpots, half: 12, d: 4, n: 7, see: 9000, fine: 700, top: 9000, box: [-62000, 31000, 74000, 44000], next: true },
];
interface Pile { q: Spot; lod: number; want: number; busy: boolean; mount?: Mount; lights?: LightGroup; geo: (THREE.BufferGeometry | undefined)[]; mesh?: THREE.Mesh; tris: number }
export class Wrecks {
  private mat?: CityMaterial; private pts?: THREE.ShaderMaterial; private piles: Pile[] = []; private flight = 0; private idle = 0; private frame = 0; private gen = 0; calls = 0; tris = 0;
  constructor(private w: World, private k: Kind) {}
  update(dt: number) {
    const w = this.w, K = this.k, c = w.camera, f = w.site(K.site), p = f.toLocal(c.pos); this.frame++; const near = !Number.isNaN(p[0]) && p[1] < K.top && Math.abs(p[0] - K.box[0]) < K.box[2] && Math.abs(p[2] - K.box[1]) < K.box[3];
    if (!near) { if (!this.mat) return; this.idle += dt; if (this.idle > REST) this.shut(); return; } this.idle = 0;
    if (!this.mat) { this.mat = new CityMaterial(w); this.pts = lampPoints(); this.piles = K.list().map(q => ({ q, lod: -1, want: -1, busy: false, geo: [], tris: 0 })); }
    this.mat.near(p[1]); const s = w.sun, B = f.basis(p[0], p[2]), F = c.forward, V = c.up, R = [F[1] * V[2] - F[2] * V[1], F[2] * V[0] - F[0] * V[2], F[0] * V[1] - F[1] * V[0]], day = Math.max(0, Math.min(1, ((B[3] * s[0] + B[4] * s[1] + B[5] * s[2]) + .12) / .34));
    this.mat.update(day, new THREE.Vector3(R[0] * s[0] + R[1] * s[1] + R[2] * s[2], V[0] * s[0] + V[1] * s[1] + V[2] * s[2], -(F[0] * s[0] + F[1] * s[1] + F[2] * s[2])), w.time); this.calls = this.tris = 0;
    let best: Pile | undefined, bd = 1e9; for (const t of this.piles) { const d = Math.hypot(t.q.x - p[0], t.q.z - p[2], Math.max(0, p[1] - 1500)); t.want = d < K.fine * (t.lod === 3 ? 1.15 : 1) ? 3 : d < K.see * (t.lod > 0 ? 1.1 : 1) ? 1 : -1; if (t.want < 0) { if (t.mount) this.drop(t); continue; } if (t.mount) { t.mount.visible = this.mat.ready; this.calls++; this.tris += t.tris; } if (t.want !== t.lod && !t.busy && d < bd) { bd = d; best = t; } }
    if (best && this.flight < FLIGHT) void this.load(best);
  }
  private async load(t: Pile) {
    const w = this.w, K = this.k, N = K.n, lod = t.want, gen = this.gen; t.busy = true; this.flight++;
    try { const h = Float32Array.from(await w.groundGrid(K.site, t.q.x - K.half, t.q.z - K.half, K.d, K.d, N, N)), base = h[(N * N - 1) / 2], q = K.next ? this.piles[t.q.id + 1]?.q : undefined, dy = q ? w.groundAt(K.site, q.x, q.z) - base : 0; const m = await w.jobs.run<Made>('scenes:riftpit', { kind: K.task, id: t.q.id, lod, h, base, dy, half: K.half, d: K.d, n: N } satisfies Job, { priority: 30 }); await w.jobs.upload(() => { if (gen !== this.gen || !this.mat || t.want < 0) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined); this.drop(t); if (m.set) { t.lights = w.lights(m.set, K.site, t.q.x, base, t.q.z); t.lights.on = true; } t.mount = w.mount(a.g, K.site, t.q.x, base, t.q.z, { radius: m.r, castShadow: true, minPx: 3 }); t.geo = a.list; t.tris = a.tris; t.lod = lod; w.prime(...a.list); }, 15); } catch (e) { if ((e as Error)?.name !== 'AbortError') console.error('残骸', t.q.id, e); t.lod = lod; } finally { t.busy = false; this.flight--; }
  }
  /** 见 WorldModule.trim：东西小，第二级全部放掉，回来再补 */
  trim(level: 0 | 1 | 2) { if (level > 1) this.shut(); }
  private drop(t: Pile) { t.lights?.dispose(); t.lights = undefined; t.mount?.dispose(); for (const g of t.geo) g?.dispose(); t.mount = undefined; t.geo = []; t.lod = -1; t.tris = 0; }
  private shut() { this.gen++; for (const t of this.piles) this.drop(t); this.piles = []; this.mat?.dispose(); this.pts?.dispose(); this.mat = undefined; this.pts = undefined; }
  stats(): Record<string, number> { return this.mat ? { [this.k.name]: this.calls, [this.k.name + '三角']: Math.round(this.tris) } : {}; }
  dispose() { this.shut(); }
}
