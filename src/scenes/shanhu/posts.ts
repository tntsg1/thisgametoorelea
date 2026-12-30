// 珊瑚城外另外两处的水下灯：天庭号残骸旁边科考队的投光灯（778 起），70 号避难所备用入口洞里的灯（725 通电以后），还有主入口门前的灯；以及天庭号上方海面上的科考船（778 起）。
import * as THREE from 'three';
import type { Mount, SeaGroup, SeaLamp, World } from '../../../contracts/world.ts';
import type { CityMaterial } from '../city/material.ts';
import { F, LAMPS, PLAZA, SITE as BY, T as BT, WATER, X } from '../city/sites/beiyong/plan.ts';
import { GATE } from '../city/sites/shanhu/gate70.ts';
import { SITE as SH, bed as sbed } from '../city/sites/shanhu/plan.ts';
import { CAMP, CUT, DEEP, MASTS, SHIP, SITE as TT, T as TS, bed } from '../city/sites/tianting/plan.ts';
import { assemble } from '../rift/stream.ts';
import type { Made } from '../rift/tree.ts';

/** 多近才点灯、多近才有船（米） */ const LIT = 9000, SEE = 12000;
interface Lit { g: SeaGroup; from: number; to: number }
interface Post { site: string; list: () => Lit[]; on: Lit[] }
export class Posts {
  private posts: Post[]; private ship?: { mount: Mount; spin: THREE.Group; near?: THREE.Group; far?: THREE.Group }; private geo: (THREE.BufferGeometry | undefined)[] = []; private pts?: THREE.PointsMaterial; private job = 0; bytes = 0; shown = 0;
  constructor(private w: World, private mat: CityMaterial) {
    const put = (s: string, q: SeaLamp, x: number, y: number, z: number, from: number, to = 1e9): Lit => ({ g: w.seaLights([q], s, x, y, z), from, to }), W: [number, number, number] = [1, .95, .86];
    this.posts = [
      { site: TT, on: [], list: () => [...MASTS.map(([x, z, a]) => put(TT, { x: 0, y: 0, z: 0, r: .6, I: 7600, c: W, dir: [Math.cos(a) * .97, .24, Math.sin(a) * .97], half: 34 }, x, bed(x, z) + 14.4, z, TS.survey)), put(TT, { x: 0, y: 8, z: 0, r: 3, I: 420, c: [1, .84, .62] }, CAMP[0], bed(...CAMP), CAMP[1], TS.survey), put(TT, { x: 0, y: 0, z: 0, r: 2, I: 1300, c: W }, CUT[0] + 6, DEEP + 84, CUT[1] + 14, TS.works)] },
      { site: BY, on: [], list: () => [...LAMPS.map(([x, y, z, I]) => put(BY, { x: 0, y: 0, z: 0, r: 1.4, I, c: W }, x, F + y, z, BT.open)), /* 海豚号围壳上的探照灯，越过码头照到三百米外的门 */ put(BY, { x: 0, y: 0, z: 0, r: .7, I: 16000, c: W, dir: [.985, .02, 0], half: 40 }, 1534, F + WATER + 11, 9, BT.visit, BT.open), /* 上岸的人在门前架的工作灯（723、724，推测） */ ...[-1, 1].map(g => put(BY, { x: 0, y: 0, z: 0, r: .5, I: 900, c: W }, X.door - 30, F + PLAZA + 5, g * 21, BT.visit, BT.open - 1))] },
      { site: SH, on: [], list: () => [put(SH, { x: 0, y: 0, z: 0, r: 1, I: 620, c: W }, GATE.x + Math.cos(GATE.a) * 52, sbed(GATE.x, GATE.z) + 13, GATE.z + Math.sin(GATE.a) * 52, 725)] },
    ];
  }
  private build() {
    const w = this.w, id = ++this.job, root = new THREE.Group(), spin = new THREE.Group(); root.name = '科考船'; root.add(spin); const mount = w.mount(root, TT, SHIP[0], 0, SHIP[1], { radius: 40, castShadow: false, minPx: 2 }); mount.visible = false; this.pts = new THREE.PointsMaterial(); const s: NonNullable<Posts['ship']> = this.ship = { mount, spin };
    for (const lod of [3, 1]) void w.jobs.run<Made>('scenes:shanhu', { kind: 'ship', lod }, { priority: 18 }).then(m => w.jobs.upload(() => { if (id !== this.job) return; const a = assemble(m, this.mat.get(1, 'solid'), undefined, this.pts!, undefined); this.geo.push(...a.list); this.bytes += a.bytes; w.prime(...a.list); if (lod > 1) s.near = a.g; else s.far = a.g; spin.add(a.g); }, 12)).catch(e => { if ((e as Error)?.name !== 'AbortError') console.error('科考船', e); });
  }
  update() {
    const w = this.w, c = w.camera, ch = w.chapter, t = w.time; let d = 0; this.shown = 0;
    for (const q of this.posts) { const p = w.site(q.site).toLocal(c.pos), D = Math.hypot(p[0], p[1], p[2]); if (q.site === TT) d = Math.hypot(p[0] - SHIP[0], p[1], p[2] - SHIP[1]); if (D < LIT && !q.on.length) q.on = q.list(); else if (D > LIT * 1.3 && q.on.length) { for (const l of q.on) l.g.dispose(); q.on = []; } for (const l of q.on) { const on = ch >= l.from && ch <= l.to; if (l.g.on !== on) l.g.on = on; } }
    if (d < SEE && !this.ship) this.build(); else if (d > SEE * 1.4 && this.ship) this.sink(); const s = this.ship; if (!s) return; const on = ch >= TS.survey && this.mat.ready && (c.alt > -60 || d < 160); s.mount.visible = on; if (!on) return; this.shown = 1; const near = d < 420 || !s.far; if (s.near) s.near.visible = near; if (s.far) s.far.visible = !near || !s.near; s.spin.position.y = .28 * Math.sin(t * .7); s.spin.rotation.set(.022 * Math.sin(t * .62), .7 + .03 * Math.sin(t * .05), .012 * Math.sin(t * .5 + 1), 'YXZ');
  }
  private sink() { this.job++; this.ship?.mount.dispose(); this.ship = undefined; for (const g of this.geo) g?.dispose(); this.geo = []; this.pts?.dispose(); this.bytes = 0; }
  dispose() { this.sink(); for (const q of this.posts) { for (const l of q.on) l.g.dispose(); q.on = []; } }
}
