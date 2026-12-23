// 核弹坑里的战争残骸：镜头进到几公里内才按堆加载，近处换成细的一级，离开就释放。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { CityMaterial } from '../city/material.ts';
import { FIELD, GD as D, GN as N, HALF, heaps, type Heap, type Job } from './crater.ts';
import { lampPoints } from './lamps.ts';
import { assemble } from './stream.ts';
import type { Made } from './tree.ts';

/** 看得见的距离、换细级的距离、开着的高度、离开多少秒后释放 */
const SEE = 5200, FINE = 620, TOP = 9000, REST = 20, FLIGHT = 3;
interface Pile { q: Heap; lod: number; want: number; busy: boolean; mount?: Mount; geo: (THREE.BufferGeometry | undefined)[]; mesh?: THREE.Mesh; tris: number }
export class Wrecks {
  private mat?: CityMaterial; private pts?: THREE.ShaderMaterial; private piles: Pile[] = []; private flight = 0; private idle = 0; private frame = 0; private gen = 0; calls = 0; tris = 0;
  constructor(private w: World) {}
  update(dt: number) {
    const w = this.w, c = w.camera, f = w.site(FIELD), p = f.toLocal(c.pos); this.frame++; const near = !Number.isNaN(p[0]) && p[1] < TOP && Math.abs(p[0]) < 66000 && Math.abs(p[2]) < 40000;
    if (!near) { if (!this.mat) return; this.idle += dt; if (this.idle > REST) this.shut(); return; } this.idle = 0;
    if (!this.mat) { this.mat = new CityMaterial(w); this.pts = lampPoints(); this.piles = heaps().map(q => ({ q, lod: -1, want: -1, busy: false, geo: [], tris: 0 })); }
    this.mat.near(p[1]); const s = w.sun, B = f.basis(p[0], p[2]), F = c.forward, V = c.up, R = [F[1] * V[2] - F[2] * V[1], F[2] * V[0] - F[0] * V[2], F[0] * V[1] - F[1] * V[0]], day = Math.max(0, Math.min(1, ((B[3] * s[0] + B[4] * s[1] + B[5] * s[2]) + .12) / .34));
    this.mat.update(day, new THREE.Vector3(R[0] * s[0] + R[1] * s[1] + R[2] * s[2], V[0] * s[0] + V[1] * s[1] + V[2] * s[2], -(F[0] * s[0] + F[1] * s[1] + F[2] * s[2])), w.time); this.calls = this.tris = 0;
    let best: Pile | undefined, bd = 1e9; for (const t of this.piles) { const d = Math.hypot(t.q.x - p[0], t.q.z - p[2], Math.max(0, p[1] - 1500)); t.want = d < FINE * (t.lod === 3 ? 1.15 : 1) ? 3 : d < SEE * (t.lod > 0 ? 1.1 : 1) ? 1 : -1; if (t.want < 0) { if (t.mount) this.drop(t); continue; } if (t.mount) { t.mount.visible = this.mat.ready; this.calls++; this.tris += t.tris; } if (t.want !== t.lod && !t.busy && d < bd) { bd = d; best = t; } }
    if (best && this.flight < FLIGHT) void this.load(best);
  }
  private async load(t: Pile) {
    const w = this.w, lod = t.want, gen = this.gen; t.busy = true; this.flight++;
    try { const h = Float32Array.from(await w.groundGrid(FIELD, t.q.x - HALF, t.q.z - HALF, D, D, N, N)), base = h[(N * N - 1) / 2]; const m = await w.jobs.run<Made>('scenes:riftpit', { id: t.q.id, lod, h, base } satisfies Job, { priority: 30 }); await w.jobs.upload(() => { if (gen !== this.gen || !this.mat || t.want < 0) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined); this.drop(t); t.mount = w.mount(a.g, FIELD, t.q.x, base, t.q.z, { radius: m.r, castShadow: true, minPx: 3 }); t.geo = a.list; t.tris = a.tris; t.lod = lod; w.prime(...a.list); }, 15); } catch (e) { if ((e as Error)?.name !== 'AbortError') console.error('残骸', t.q.id, e); t.lod = lod; } finally { t.busy = false; this.flight--; }
  }
  private drop(t: Pile) { t.mount?.dispose(); for (const g of t.geo) g?.dispose(); t.mount = undefined; t.geo = []; t.lod = -1; t.tris = 0; }
  private shut() { this.gen++; for (const t of this.piles) this.drop(t); this.piles = []; this.mat?.dispose(); this.pts?.dispose(); this.mat = undefined; this.pts = undefined; }
  stats(): Record<string, number> { return this.mat ? { 残骸堆: this.calls, 残骸三角: Math.round(this.tris) } : {}; }
  dispose() { this.shut(); }
}
