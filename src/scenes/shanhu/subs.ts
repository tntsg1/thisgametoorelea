// 来往的海豚号（688）：停在两个露天泊位里，到点把对接管收回去，开往安乐岛、环形岛或新太空电梯的基座，再回来倒进泊位。班次在 route.ts。
import * as THREE from 'three';
import type { Mount, SeaGroup, World } from '../../../contracts/world.ts';
import type { CityMaterial } from '../city/material.ts';
import { SITE, bed } from '../city/sites/shanhu/plan.ts';
import { assemble } from '../rift/stream.ts';
import type { Made } from '../rift/tree.ts';
import { AXIS, BERTHS, pose, runs } from './route.ts';

const FINE = 260, SEE = 1500, /** 对接管缩回多少米 */ PULL = 13;
interface Boat { root: THREE.Group; near?: THREE.Group; far?: THREE.Group; mount: Mount; beam: SeaGroup; base: number; arm: THREE.Group; armMount: Mount; tip?: THREE.Group; /** 对接管伸出的程度 0–1 */ out: number; ax: number; az: number }
export class Subs {
  private boats: Boat[] = []; private geo: (THREE.BufferGeometry | undefined)[] = []; private pts = new THREE.PointsMaterial(); private dead = false; shown = 0; bytes = 0;
  constructor(private w: World, private mat: CityMaterial) {
    BERTHS.forEach((b, i) => { const root = new THREE.Group(), arm = new THREE.Group(), base = bed(b.x, b.z); root.name = '海豚号'; arm.name = '对接管'; root.add(new THREE.Group()); arm.add(new THREE.Group()); root.children[0].rotation.order = 'YZX';
      const mount = w.mount(root, SITE, b.x, base + AXIS, b.z, { radius: 104, castShadow: false, minPx: 3 }), ax = b.x - 41, az = b.z, armMount = w.mount(arm, SITE, ax, base + 23, az, { radius: 34, castShadow: false, minPx: 5 }); mount.visible = armMount.visible = false; if (b.arm < 0) arm.children[0].rotation.y = Math.PI;
      /* 艏部的探照灯：一束往前偏下 */ const beam = w.seaLights([{ x: 0, y: 0, z: 0, r: .5, I: 5200, c: [1, .93, .8], dir: [.985, -.17, 0], half: 13 }], SITE, b.x, base + AXIS, b.z); beam.on = false; this.boats.push({ root, mount, beam, base, arm, armMount, out: pose(i, w.time)?.docked ? 1 : 0, ax, az }); });
    const load = (kind: 'sub' | 'arm', lod: number, put: (g: THREE.Group, b: Boat) => void) => void w.jobs.run<Made>('scenes:shanhu', { kind, lod }, { priority: 24 }).then(m => w.jobs.upload(() => { if (this.dead) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts, undefined); this.geo.push(...a.list); this.bytes += a.bytes; w.prime(...a.list); for (const b of this.boats) { const g = a.g.clone(); put(g, b); } }, 14)).catch(e => { if ((e as Error)?.name !== 'AbortError') console.error('海豚号', kind, e); });
    load('sub', 3, (g, b) => { b.near = g; b.root.children[0].add(g); }); load('sub', 1, (g, b) => { b.far = g; b.root.children[0].add(g); }); load('arm', 3, (g, b) => { b.tip = g; b.arm.children[0].add(g); });
  }
  update(p: number[], under: boolean, dt: number) {
    const t = this.w.time, ch = this.w.chapter, ok = this.mat.ready; this.shown = 0; this.boats.forEach((b, i) => {
      const go = runs(BERTHS[i], ch), q = go ? pose(i, t) : undefined, soon = go && !!pose(i, t + 14)?.docked && !!q?.docked, D = Math.hypot(p[0] - b.ax, p[1] - b.base, p[2] - b.az); /* 船停稳了才伸出来，开走前十几秒收好 */ b.out = Math.max(0, Math.min(1, b.out + (soon ? 1 : -1) * dt / 10)); b.armMount.visible = under && ok && D < 900; if (b.tip) { const e = b.out * b.out * (3 - 2 * b.out); b.tip.position.set(0, 0, (1 - e) * PULL); b.tip.updateMatrix(); }
      const y = q ? b.base + q.y : 0, d = q && under ? Math.hypot(p[0] - q.x, p[1] - y, p[2] - q.z) : 1e9, on = d < SEE && ok; b.mount.visible = on; b.beam.on = !!q && !q.docked && d < SEE; if (!q || d >= SEE) return;
      b.beam.move(q.x + q.hx * 95 * Math.cos(q.pitch), y + 95 * Math.sin(q.pitch), q.z + q.hz * 95 * Math.cos(q.pitch), -Math.atan2(q.hz, q.hx)); b.mount.move(q.x, y, q.z); b.root.children[0].rotation.set(0, -Math.atan2(q.hz, q.hx), q.pitch, 'YZX'); const near = d < FINE || !b.far; if (b.near) b.near.visible = near; if (b.far) b.far.visible = !near; this.shown++; });
  }
  dispose() { this.dead = true; for (const b of this.boats) { b.mount.dispose(); b.armMount.dispose(); b.beam.dispose(); } for (const g of this.geo) g?.dispose(); this.pts.dispose(); this.boats = []; this.geo = []; }
}
