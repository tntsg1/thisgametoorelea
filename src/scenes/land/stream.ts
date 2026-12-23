// 城际线路的流式加载：线路切成五百米一小段，按距离分三级；列车和卡车沿线走。镜头离开后释放。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { hash3 } from '../../shared/noise.ts';
import type { CityMaterial } from '../city/material.ts';
import { lampPoints } from '../rift/lamps.ts';
import { assemble } from '../rift/stream.ts';
import type { Made } from '../rift/tree.ts';
import type { LandJob } from './build.ts';
import { LENGTH, WAGONS, type CarKind } from './cars.ts';
import { links, seg, type Link, type Local } from './links.ts';
import { at, bits, part, parts, spots, type Bit } from './plan.ts';

/** 三级各看多远；开着的离地高度；离开多少秒后释放；同时在算几块 */
const FINE = 420, MID = 1700, FAR = 15000, TOP = 24000, REST = 20, FLIGHT = 4, RUN = 5200;
interface Live extends Bit { q: Local; k: number; w: [number, number, number]; lod: number; want: number; d: number; busy: boolean; mount?: Mount; geo: (THREE.BufferGeometry | undefined)[]; tris: number }
/** 一队车：第几条线、起点错开多少、速度、一节一节的种类、车距、靠右多少 */
interface Fleet { l: Link; phase: number; v: number; cars: CarKind[]; off: number[]; len: number; lane: number; bus: Moving[] }
interface Moving { o: THREE.Group; mount?: Mount; part: number }
export class LandStream {
  private mat?: CityMaterial; private pts?: THREE.ShaderMaterial; private all: Live[] = []; private fleets: Fleet[] = []; private cars = new Map<CarKind, THREE.Group | 'busy'>(); private carGeo: (THREE.BufferGeometry | undefined)[] = []; private flight = 0; private idle = 0; private tick = 0; private gen = 0; private t = 0; calls = 0; tris = 0; moving = 0;
  constructor(private w: World, /** 和城市共用，不归这里释放 */ private shared: CityMaterial) {}
  private open() {
    const w = this.w, L = links(); this.mat = this.shared; this.pts = lampPoints(); this.all = bits().map(b => { const q = part(b.l, b.c), p = at(q, (b.a + b.b) / 2); return { ...b, q, k: L.indexOf(b.l), w: q.f.toWorld(p.x, p.y, p.z) as [number, number, number], lod: -1, want: -1, d: 1e9, busy: false, geo: [], tris: 0 }; });
    const train = (id: string, n: number, v: number) => { const l = L.find(e => e.id === id); if (l) for (let i = 0; i < n; i++) { const cars: CarKind[] = ['loco']; if (i % 3 === 2) for (let k = 0; k < 7; k++) cars.push('coach'); else { const N = 11 + Math.floor(hash3(i, 3, l.seed) * 7); for (let k = 0; k < N; k++) cars.push(WAGONS[1 + Math.floor(hash3(k >> 1, i, l.seed) * 4)]); } const off: number[] = []; let d = 0; for (const c of cars) { off.push(d + LENGTH[c] / 2); d += LENGTH[c]; } this.fleets.push({ l, phase: (i + .3) / n * 2 * l.len, v, cars, off, len: d, lane: 0, bus: [] }); } };
    const convoy = (id: string, gap: number, max: number, v: number) => { const l = L.find(e => e.id === id); if (!l) return; const n = Math.round(2 * l.len / gap); for (let i = 0; i < n; i++) { const cars: CarKind[] = [], off: number[] = [], N = 1 + Math.floor(hash3(i, 5, l.seed) * max); let d = 0; for (let k = 0; k < N; k++) { cars.push(`truck${Math.floor(hash3(k, i, l.seed + 1) * 4)}`); off.push(d + 4); d += 26 + hash3(k, i, l.seed + 2) * 22; } this.fleets.push({ l, phase: (i + hash3(i, 7, l.seed) * .7) * gap, v: v * (.92 + .16 * hash3(i, 8, l.seed)), cars, off, len: d, lane: 2.3, bus: [] }); } };
    train('rail_n', 4, 17); train('rail_w', 9, 17); convoy('hwy_w', 6500, 4, 14); convoy('hwy_l', 9000, 4, 14); convoy('road_g', 15000, 3, 11); convoy('road_lj', 12000, 2, 8);
  }
  update(dt: number) {
    const w = this.w, c = w.camera; this.t += dt; if (c.agl > TOP) { if (!this.mat) return; this.idle += dt; if (this.idle > REST) this.shut(); else this.hide(); return; }
    this.idle = 0; if (!this.mat) { if (!this.near()) return; this.open(); } const mat = this.mat!; mat.near(c.agl); const s = w.sun, l = Math.hypot(...c.pos) || 1, F = c.forward, V = c.up, R = [F[1] * V[2] - F[2] * V[1], F[2] * V[0] - F[0] * V[2], F[0] * V[1] - F[1] * V[0]], day = Math.max(0, Math.min(1, ((c.pos[0] * s[0] + c.pos[1] * s[1] + c.pos[2] * s[2]) / l + .12) / .34));
    mat.update(day, new THREE.Vector3(R[0] * s[0] + R[1] * s[1] + R[2] * s[2], V[0] * s[0] + V[1] * s[1] + V[2] * s[2], -(F[0] * s[0] + F[1] * s[1] + F[2] * s[2])), w.time);
    if (this.tick++ % 8 === 0) { this.calls = this.tris = 0; for (const t of this.all) { const d = Math.max(0, Math.hypot(t.w[0] - c.pos[0], t.w[1] - c.pos[1], t.w[2] - c.pos[2]) - (t.b - t.a) / 2), k = (n: number, lod: number) => n * (t.lod >= lod ? 1.12 : 1); t.d = d; t.want = w.chapter < t.l.from ? -1 : d < k(FINE, 3) ? 3 : d < k(MID, 1) ? 1 : t.big && d < k(FAR, 0) ? 0 : -1; if (t.want < 0) { if (t.mount || t.lod >= 0) this.drop(t); continue; } if (t.mount) { t.mount.visible = mat.ready; this.calls++; this.tris += t.tris; } } }
    while (this.flight < FLIGHT) { let best: Live | undefined; for (const t of this.all) if (t.want >= 0 && t.want !== t.lod && !t.busy && (!best || t.d < best.d)) best = t; if (!best) break; void this.load(best); }
    this.run();
  }
  /** 省的范围以外不打开 */
  private near() { const c = this.w.camera.pos, r = Math.hypot(...c), lat = Math.asin(c[1] / r) * 57.2958, lon = Math.atan2(c[0], c[2]) * 57.2958; return lon > 102 && lon < 116 && lat > 29 && lat < 41; }
  private async load(t: Live) {
    const w = this.w, lod = t.want as 0 | 1 | 3, gen = this.gen; t.busy = true; this.flight++;
    try { const g = Float32Array.from(spots(t.q, t.a, t.b, lod), h => w.groundAt(t.q.key, h.x, h.z)), m = await w.jobs.run<Made | undefined>('scenes:land', { k: t.k, c: t.c, a: t.a, b: t.b, lod, g, ch: w.chapter } satisfies LandJob, { priority: lod ? 35 : 25 });
      await new Promise<void>(ok => w.jobs.upload(() => { ok(); if (gen !== this.gen || !this.mat) return; this.drop(t); t.lod = lod; if (!m) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined); t.mount = w.mount(a.g, t.q.key, m.x, m.y, m.z, { radius: m.r, castShadow: lod > 0, minPx: 2 }); t.mount.visible = this.mat.ready; t.geo = a.list; t.tris = a.tris; w.prime(...a.list); }, 14));
    } catch (e) { if ((e as Error)?.name !== 'AbortError') console.error('城际线路', t.l.id, t.a, e); t.lod = lod; } finally { t.busy = false; this.flight--; }
  }
  private drop(t: Live) { t.mount?.dispose(); for (const g of t.geo) g?.dispose(); t.mount = undefined; t.geo = []; t.lod = -1; t.tris = 0; }
  /** 车的模型：每种只算一次，几节车共用 */
  private car(kind: CarKind): THREE.Group | undefined {
    const h = this.cars.get(kind); if (h) return h === 'busy' ? undefined : h; this.cars.set(kind, 'busy'); const gen = this.gen, w = this.w;
    void w.jobs.run<Made>('scenes:landcar', { kind, lod: 3 }, { priority: 28 }).then(m => w.jobs.upload(() => { if (gen !== this.gen || !this.mat) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined); this.carGeo.push(...a.list); w.prime(...a.list); this.cars.set(kind, a.g); }, 13)).catch(e => console.error('车', kind, e)); return;
  }
  private run() {
    const w = this.w, c = w.camera.pos; this.moving = 0; if (!this.mat?.ready) return;
    for (const f of this.fleets) { const l = f.l; let s = (f.phase + (this.t + 4000) * f.v) % (2 * l.len), dir = 1; if (s > l.len) { s = 2 * l.len - s; dir = -1; } // 到头掉头：回程机车换到另一头
      const show = w.chapter >= l.from && w.camera.agl < 9000 && s > f.len + 260 && s < l.len - f.len - 260, i = seg(l, s); if (show) { const c0 = this.partOf(l, i), q = part(l, c0), p = at(q, s), v = q.f.toWorld(p.x, p.y, p.z); if (Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]) > RUN + f.len) { this.park(f); continue; } } else { this.park(f); continue; }
      f.cars.forEach((kind, n) => { const src = this.car(kind); if (!src) return; const S = s - dir * f.off[n], b = f.bus[n] ??= { o: new THREE.Group().add(src.clone()), part: -1 }, pi = this.partOf(l, seg(l, S)), q = part(l, pi), p = at(q, S), a = at(q, S + 6), e = at(q, S - 6), r = l.kind === 'rail', x = p.x - p.tz * f.lane * dir, z = p.z + p.tx * f.lane * dir, y = p.y + (r ? .67 : .08);
        const body = b.o.children[0]; body.rotation.order = 'YZX'; const hx = (a.x - e.x) * dir, hz = (a.z - e.z) * dir; body.rotation.set(0, Math.atan2(-hz, hx), Math.atan2((a.y - e.y) * dir, Math.hypot(hx, hz)));
        if (b.part !== pi || !b.mount) { b.mount?.dispose(); b.mount = w.mount(b.o, q.key, x, y, z, { radius: 13, castShadow: true, minPx: 2 }); b.part = pi; } else b.mount.move(x, y, z); this.moving++; }); }
  }
  private partOf(l: Link, i: number): number { const P = parts(l); let a = 0, b = P.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (P[m][0] <= i) a = m; else b = m - 1; } return a; }
  private park(f: Fleet) { for (const b of f.bus) b.mount?.dispose(); f.bus.length = 0; }
  private hide() { for (const t of this.all) if (t.mount) t.mount.visible = false; for (const f of this.fleets) this.park(f); }
  setChapter(ch: number) { for (const t of this.all) if (ch < t.l.from && t.lod >= 0) this.drop(t); }
  trim(level: number) { if (level) this.shut(); }
  private shut() { this.gen++; for (const t of this.all) this.drop(t); for (const f of this.fleets) this.park(f); this.all = []; this.fleets = []; for (const g of this.carGeo) g?.dispose(); this.carGeo = []; this.cars.clear(); this.pts?.dispose(); this.mat = undefined; this.pts = undefined; }
  stats(): Record<string, number> { return this.mat ? { 城际小段: this.calls, 城际三角: Math.round(this.tris), 城际车辆: this.moving } : {}; }
  dispose() { this.shut(); }
}
