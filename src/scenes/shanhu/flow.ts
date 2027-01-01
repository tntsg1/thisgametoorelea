// 洋流发电站会动的部分：海底转着的叶轮，海面上一排排随浪起伏的橙黄色滚筒，和炸过以后剩下的那个浮标（685）。摆法和章节见 src/scenes/city/sites/yangliu/plan.ts。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import type { CityMaterial } from '../city/material.ts';
import { BUOY, FIELD, FLOW, HUB, SITE, UNITS, bed, floats, turning } from '../city/sites/yangliu/plan.ts';
import * as CL from '../city/sites/chaoliu/plan.ts';
import { assemble } from '../rift/stream.ts';
import type { Made } from '../rift/tree.ts';

const NEAR = 170, SEE = 700, FAR = 9000, DROP = 14000;
interface Body { mount: Mount; spin: THREE.Object3D; near?: THREE.Group; far?: THREE.Group; x: number; y: number; z: number }
/** 一处涡轮阵。sea 为真的那处海面上有滚筒和浮标 */
interface Field { site: string; units: typeof UNITS; bed: typeof bed; on: typeof turning; sea: boolean }
const OLD: Field = { site: SITE, units: UNITS, bed, on: turning, sea: true }; /** 薯条港那处（717 起），只有海床上的机组 */ export const PORT: Field = { site: CL.SITE, units: CL.UNITS, bed: CL.bed, on: CL.turning, sea: false };
export class Flow {
  private wheels: Body[] = []; private rows: Body[] = []; private mark?: Body; private geo: (THREE.BufferGeometry | undefined)[] = []; private pts?: THREE.PointsMaterial; private job = 0; shown = 0; bytes = 0;
  constructor(private w: World, private mat: CityMaterial, private q: Field = OLD) {}
  private body(name: string, x: number, y: number, z: number, r: number, minPx: number): Body { const root = new THREE.Group(), spin = new THREE.Group(); root.name = name; root.add(spin); const mount = this.w.mount(root, this.q.site, x, y, z, { radius: r, castShadow: false, minPx }); mount.visible = false; return { mount, spin, x, y, z }; }
  private build() {
    const w = this.w, id = ++this.job; this.pts = new THREE.PointsMaterial(); this.wheels = this.q.units.map(u => { const b = this.body('洋流涡轮的叶轮', u.x, this.q.bed(u.x, u.z) + HUB, u.z, 8, 3); b.spin.rotation.order = 'YXZ'; return b; });
    const c = Math.cos(FLOW), s = Math.sin(FLOW); if (this.q.sea) { this.rows = Array.from({ length: FIELD.rows }, (_, i) => { const t = (i - (FIELD.rows - 1) / 2) * FIELD.gap, q = (i & 1 ? .5 : 0) * FIELD.pitch; return this.body('洋流发电站的滚筒', c * q - s * t, 0, s * q + c * t, FIELD.n * FIELD.pitch / 2 + 8, 2); }); this.mark = this.body('浮标', BUOY[0], 0, BUOY[1], 5, 1.5); }
    const load = (kind: 'rotor' | 'row' | 'buoy', lod: number, to: Body[]) => void w.jobs.run<Made>('scenes:shanhu', { kind, lod }, { priority: 22 }).then(m => w.jobs.upload(() => { if (id !== this.job) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined); this.geo.push(...a.list); this.bytes += a.bytes; w.prime(...a.list); for (const b of to) { const g = a.g.clone(); if (lod > 2) b.near = g; else b.far = g; b.spin.add(g); } }, 12)).catch(e => { if ((e as Error)?.name !== 'AbortError') console.error('洋流发电站', kind, e); });
    for (const lod of [3, 1]) { load('rotor', lod, this.wheels); if (this.q.sea) load('row', lod, this.rows); } if (this.mark) load('buoy', 3, [this.mark]);
  }
  update(dt: number) {
    void dt; const w = this.w, c = w.camera, p = w.site(this.q.site).toLocal(c.pos), D = Math.hypot(p[0], p[1], p[2]); if (D < FAR !== !!this.pts && (D < FAR || D > DROP)) { if (D < FAR) this.build(); else this.dispose(); } if (!this.pts) return;
    const ch = w.chapter, t = w.time, under = c.alt < 0, ok = this.mat.ready, on = floats(ch); this.shown = 0; const put = (b: Body, go: boolean, d: number) => { b.mount.visible = go; if (!go) return false; this.shown++; const n = d < NEAR || !b.far; if (b.near) b.near.visible = n; if (b.far) b.far.visible = !n || !b.near; return true; };
    this.wheels.forEach((b, i) => { const u = this.q.units[i], d = Math.hypot(p[0] - b.x, p[1] - b.y, p[2] - b.z); if (put(b, ok && under && d < SEE && this.q.on(u, ch), d)) b.spin.rotation.set(0, -u.a, t * (.92 + (u.seed % 9) * .03) + u.seed, 'YXZ'); });
    /* 涌浪从西南来，横着滚过一排排滚筒。浪高、周期是推测 */ this.rows.forEach((b, i) => { const d = Math.hypot(Math.max(0, Math.abs(p[0] - b.x) - 170), p[1], p[2] - b.z); if (!put(b, ok && on && (under ? d < 260 : d < 7000), d)) return; const f = t * .82 - i * .74; b.spin.position.y = .34 * Math.sin(f) - .35; b.spin.rotation.set(.22 * Math.cos(f), -FLOW, .0022 * Math.sin(f * .7 + i), 'YXZ'); });
    const b = this.mark; if (!b) return; const d = Math.hypot(p[0] - b.x, p[1], p[2] - b.z); if (put(b, ok && !on && (under ? d < 200 : d < 2600), d)) { b.spin.position.y = .3 * Math.sin(t * .82); b.spin.rotation.set(.12 * Math.sin(t * .9), 0, .1 * Math.cos(t * .7)); }
  }
  dispose() { this.job++; for (const b of [...this.wheels, ...this.rows, ...(this.mark ? [this.mark] : [])]) b.mount.dispose(); for (const g of this.geo) g?.dispose(); this.pts?.dispose(); this.pts = undefined; this.wheels = []; this.rows = []; this.mark = undefined; this.geo = []; this.bytes = 0; }
}
