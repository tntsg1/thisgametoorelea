// 永东市夜里上街的啃食者（260）。白天不画：它们躲在地下车库、地铁和商场里，那部分在 src/scenes/city/sites/yongdong/。
// 天黑到一半开始有零星几只，全黑时出齐；离镜头 700 米以内才画，40 米以内换细一点的模型。城里没有灯，它们也不发光。
import * as THREE from 'three';
import type { Mount, World, WorldModule } from '../../../contracts/world.ts';
import { smooth } from '../../shared/noise.ts';
import { SITE } from '../city/sites/yongdong/plan.ts';
import { SEAT, STEP, type Herd, type Shape } from './herd.ts';

const SEE = 8200, REST = 20, CELL = 256, EARTH = 6371000, NEAR = 40, CAP = [160, 1100];
/** 一步半米多一点：脚底不打滑，相位直接由走过的路程算 */ const STRIDE = 1.3;
const VS_HEAD = /* glsl */`attribute vec4 aC,iG;varying vec4 vGc;
vec3 gait(vec3 p){float l=max(0.,1.-p.y/.95),sd=p.x>0.?1.:-1.,s=sin(iG.x)*sd,c=cos(iG.x)*sd,a=smoothstep(.2,.34,abs(p.x))*smoothstep(.55,.8,p.y)*(1.-smoothstep(1.3,1.42,p.y));
 p.z+=s*.34*iG.y*l*1.1;p.y+=max(0.,c)*.13*iG.y*l;p.z-=s*.16*iG.y*a;float t=max(0.,p.y-.75);p.z+=iG.z*t;p.x+=(sin(iG.x)*.05*iG.y+.03*sin(iG.x*.31+iG.z*40.))*t;p.y-=abs(sin(iG.x))*.03*iG.y;return p;}`;
function material() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.name = '永东啃食者'; m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS_HEAD).replace('#include <begin_vertex>', 'vec3 transformed=gait(position);vGc=vec4(aC.rgb*aC.rgb*mix(vec3(.8,.78,.76),vec3(1.18,1.1,.98),iG.w),aC.a);\n#ifdef USE_ALPHAHASH\n vPosition=vec3(position);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGc;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=vGc.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vGc.a;');
  }; m.customProgramCacheKey = () => '永东啃食者'; return m;
}
class Crowd {
  private kit: { m: THREE.InstancedMesh; g: THREE.InstancedBufferAttribute; n: number }[]; private mount: Mount; private mat = material(); private live: number[] = []; private next: number[] = []; private cx = 1e9; private cz = 1e9; private tick = -1; readonly total: number; shown = 0; bytes = 0;
  constructor(private w: World, private H: Herd) {
    this.total = H.seats.length / SEAT; const root = new THREE.Group(); root.name = '永东啃食者';
    this.kit = [H.near, H.far].map((s: Shape, k) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.n, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(s.c, 4, true)); g.setIndex(new THREE.BufferAttribute(s.i, 1)); const q = new THREE.InstancedBufferAttribute(new Float32Array(CAP[k] * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iG', q); const m = new THREE.InstancedMesh(g, this.mat, CAP[k]); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.receiveShadow = true; m.castShadow = false; m.userData.noShadow = true; root.add(m); this.bytes += s.p.byteLength + s.n.byteLength + s.c.byteLength + s.i.byteLength + CAP[k] * 80; return { m, g: q, n: 0 }; });
    this.bytes += H.path.byteLength + H.seats.byteLength; this.mount = w.mount(root, SITE, 0, 0, 0, { radius: 1400, castShadow: false, minPx: 0 }); this.mount.visible = false;
  }
  /** 第 i 只现在在路线上走到哪里：来回走 */
  private where(i: number, t: number, o: { s: number; f: number }) { const q = this.H.seats, k = i * SEAT, L = (this.H.runs[q[k] * 2 + 1] - 1) * STEP, v = q[k + 3]; let s = (q[k + 1] + v * t + (v ? .8 * Math.sin(t * .05 + q[k + 5]) : 0)) % (2 * L); if (s < 0) s += 2 * L; o.f = v < 0 ? -1 : 1; if (s > L) { s = 2 * L - s; o.f = -o.f; } o.s = s; }
  update(p: number[], night: number) {
    const { path, runs, seats } = this.H, t = this.w.time, R = this.w.quality === 'low' ? 420 : 700, out = smooth(.3, .95, night), o = { s: 0, f: 1 }, y0 = p[1], cx = Math.round(p[0] / CELL) * CELL, cz = Math.round(p[2] / CELL) * CELL; this.mount.visible = out > 0; if (!out) { this.tick = -1; this.live.length = this.next.length = 0; return; }
    if (cx !== this.cx || cz !== this.cz) { this.cx = cx; this.cz = cz; this.mount.move(cx, 0, cz); }
    // 哪些在附近：每帧查二十分之一，查完一轮换上新名单
    const all = this.tick < 0, e1 = all ? this.total : Math.min(this.total, this.tick + Math.ceil(this.total / 20)); for (let i = all ? 0 : this.tick; i < e1; i++) { if (seats[i * SEAT + 7] > out) continue; this.where(i, t, o); const r = seats[i * SEAT] * 2, e = (runs[r] + Math.min(runs[r + 1] - 1, Math.round(o.s / STEP))) * 4; if (Math.hypot(path[e] - p[0], path[e + 1] - y0, path[e + 2] - p[2]) < R + 25) this.next.push(i); } this.tick = e1; if (e1 >= this.total) { const l = this.live; this.live = this.next; this.next = l; l.length = 0; this.tick = 0; }
    const [a, b] = this.kit; a.n = b.n = 0; for (const i of this.live) {
      this.where(i, t, o); const k = i * SEAT, r = seats[k] * 2, j = Math.min(runs[r + 1] - 2, Math.floor(o.s / STEP)), u = o.s / STEP - j, e = (runs[r] + j) * 4, f = e + 4; let dx = path[f] - path[e], dz = path[f + 2] - path[e + 2]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const w = seats[k + 2], x = path[e] + (path[f] - path[e]) * u - dz * w, z = path[e + 2] + (path[f + 2] - path[e + 2]) * u + dx * w, y = path[e + 1] + (path[f + 1] - path[e + 1]) * u + w * (path[e + 3] + (path[f + 3] - path[e + 3]) * u), d = Math.hypot(x - p[0], y - y0, z - p[2]); if (d > R) continue;
      const q = d < NEAR && a.n < CAP[0] ? a : b, v = seats[k + 3]; if (q === b && b.n >= CAP[1]) break; let hx = dx * o.f, hz = dz * o.f; if (!v) { const g = seats[k + 5] + .5 * Math.sin(t * .13 + seats[k + 5] * 3); hx = Math.cos(g); hz = Math.sin(g); } else { const g = .22 * Math.sin(o.s * .21 + seats[k + 5]), c = Math.cos(g), s = Math.sin(g), h = hx * c - hz * s; hz = hx * s + hz * c; hx = h; } const S = seats[k + 4], n = q.n++, X = x - cx, Z = z - cz;
      q.m.instanceMatrix.array.set([hz * S, 0, -hx * S, 0, 0, S, 0, 0, hx * S, 0, hz * S, 0, X, y - (X * X + Z * Z) / 2 / EARTH, Z, 1], n * 16); q.g.array.set([v ? o.s * o.f / STRIDE * 6.2832 + seats[k + 5] : t * .5 + seats[k + 5], v ? .62 + .38 * Math.abs(v) : .06, .1 + .3 * seats[k + 6], seats[k + 6]], n * 4);
    }
    this.shown = a.n + b.n; for (const q of this.kit) { q.m.count = q.n; q.m.visible = q.n > 0; if (q.n) { q.m.instanceMatrix.needsUpdate = true; q.g.needsUpdate = true; } }
  }
  hide() { this.tick = -1; this.live.length = this.next.length = 0; this.mount.visible = false; this.shown = 0; }
  dispose() { this.mount.dispose(); for (const q of this.kit) { q.m.geometry.dispose(); q.m.dispose(); } this.mat.dispose(); }
}
let w: World, crowd: Crowd | undefined, asked = false, idle = 0, gen = 0;
function shut() { gen++; asked = false; crowd?.dispose(); crowd = undefined; }
const mod: WorldModule = {
  id: 'yongdong', init(q) { w = q; },
  update(_w, dt) {
    const p = w.site(SITE).toLocal(w.camera.pos), off = Number.isNaN(p[0]) || Math.hypot(p[0], p[2]) > SEE || p[1] > 1200 || w.night < .3; if (off) { if (!asked) return; idle += dt; crowd?.hide(); if (idle > REST) shut(); return; }
    idle = 0; if (!asked) { asked = true; const g = gen; w.jobs.run<Herd>('scenes:yongdongherd', 0, { priority: 5 }).then(h => { if (g === gen) w.jobs.upload(() => { if (g === gen) crowd = new Crowd(w, h); }, 5); }, e => console.error('永东啃食者', e)); } crowd?.update(p, w.night);
  },
  trim(l) { if (l > 1) shut(); }, stats: (): Record<string, number> => crowd ? { 永东啃食者: crowd.total, 永东啃食者画: crowd.shown } : {}, dispose: shut,
};
export default mod;
