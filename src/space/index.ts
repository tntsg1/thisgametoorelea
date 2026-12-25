// 天上的东西：无轨道太空电梯的升降舱、同步轨道上的圆环、近地轨道防御平台。位置都由 world.time 算出来（path.ts），模型在 Worker 里生成（models.ts）。
import * as THREE from 'three';
import type { Body, Mount, World, WorldModule } from '../../contracts/world.ts';
import { cityMat } from '../scenes/index.ts';
import type { CityMaterial } from '../scenes/city/material.ts';
import { lampPoints } from '../scenes/rift/lamps.ts';
import { assemble } from '../scenes/rift/stream.ts';
import type { Made } from '../scenes/rift/tree.ts';
import { clamp, smooth } from '../shared/noise.ts';
import { D2R, R, type V3 } from '../shared/geo.ts';
import { ARM, JOINED, ROOT, SECTORS, sectorX } from './models.ts';
import { CABINS, HUB, ORBITS, RUN, TALL, basisAt, cabin, next, platform, type Fix } from './path.ts';
import type { SkyJob } from './tasks.ts';

/** 从第几章起有（升降舱和圆环在 path.ts）：第一座防御平台、空间舱群、另外两座平台 */
const FORT = 1020, SWARM = 1050, MORE = 1050;
const HUBB = basisAt(HUB), off = (x: number, y: number, z: number): V3 => [0, 1, 2].map(i => HUB[i] + HUBB[i] * x + HUBB[3 + i] * y + HUBB[6 + i] * z) as V3;
interface Model { g?: THREE.Group; busy?: boolean; geo: (THREE.BufferGeometry | undefined)[]; tris: number }
/** 一个东西：几档模型换着用 */
interface Thing { key: string; at(): { w: V3; b: number[] }; on(ch: number): boolean; /** 每一档模型和换档的距离（米），由近到远 */ lods: [SkyJob, number][]; r: number; mount?: Mount; o: THREE.Group; lod: number; frame?(o: THREE.Group): void; parts?: THREE.Object3D[] }

let world: World, mat: CityMaterial | undefined, pts: THREE.ShaderMaterial | undefined, ride = 0, last = 0; const models = new Map<string, Model>(), things: Thing[] = [], fix: Fix[] = []; let stamp = -1, arms: [THREE.Group, THREE.Group][] = [], reach = 0;
/** 一帧里每艘舱只算一次 */
const where = (i: number): Fix => { if (stamp !== world.time) { stamp = world.time; for (let k = 0; k < CABINS; k++) fix[k] = cabin(k, stamp); } return fix[i]; };
const grow = (ch: number) => clamp((ch - SWARM + 6) / (1074 - SWARM + 6));
/** 第一座平台：新纪元 3 年以前单独在近地轨道，后来四周接满空间舱，并进了站里（1074） */
const fort = (i: number) => i || world.chapter < SWARM ? platform(i, world.time) : { w: off(JOINED[0], JOINED[1], JOINED[2]), basis: HUBB };

function model(j: SkyJob): Model {
  const k = `${j.kind}${j.lod}${j.i ?? ''}/${j.grow?.toFixed(1) ?? ''}`; let m = models.get(k); if (!m) models.set(k, m = { geo: [], tris: 0 }); if (m.g || m.busy) return m; m.busy = true; const q = m;
  void world.jobs.run<Made | undefined>('space:model', j, { priority: j.lod ? 40 : 46 }).then(r => new Promise<void>(ok => world.jobs.upload(() => { ok(); if (!r || !mat) return; const a = assemble(r, mat.get(1, 'solid'), undefined, pts!, undefined); q.geo = a.list; q.tris = a.tris; q.g = a.g; world.prime(...a.list); }, 14))).catch(e => { if ((e as Error)?.name !== 'AbortError') console.error('天上的模型', k, e); }).finally(() => { q.busy = false; });
  return m;
}
/** 镜头朝下多少度，能让地球的边缘落在画面下半部分：贴着海面时几乎平视，越高越往下看 */
const limb = (h: number) => clamp(Math.asin(R / (R + Math.max(0, h))) / D2R + 11, 21, 84);
const drop = (t: Thing) => { t.mount?.dispose(); t.mount = undefined; t.lod = -1; t.o.clear(); };
/** 悬臂：两节，e 从 0（折着）到 1（伸直，正好碰到停在环心的舱） */
function bend(e: number) { const d = 190 + (ROOT + 4 - 13.2 - 190) * e, a = Math.acos(d / 2 / ARM); for (const [p, q] of arms) { p.rotation.z = a; q.rotation.z = -2 * a; } }

const mod: WorldModule & { state?: () => unknown } = {
  id: 'space',
  init(w) {
    world = w; pts = lampPoints(false);
    for (let i = 0; i < CABINS; i++) things.push({ key: 'cabin' + i, at: () => { const p = where(i).w; return { w: p, b: basisAt(p) }; }, on: c => c >= RUN, lods: [[{ kind: 'cabin', lod: 2 }, 420], [{ kind: 'cabin', lod: 1 }, 2200], [{ kind: 'cabin', lod: 0 }, 4e4]], r: 52, o: new THREE.Group(), lod: -1 });
    things.push({ key: 'ring', at: () => ({ w: HUB, b: HUBB }), on: c => c >= RUN, lods: [[{ kind: 'ring', lod: 2 }, 1500], [{ kind: 'ring', lod: 1 }, 7000], [{ kind: 'ring', lod: 0 }, 9e5]], r: 860, o: new THREE.Group(), lod: -1 });
    ORBITS.forEach((_, i) => things.push({ key: 'fort' + i, at: () => { const p = fort(i); return { w: p.w, b: p.basis }; }, on: c => c >= (i ? MORE : FORT), lods: [[{ kind: 'platform', lod: 2 }, 900], [{ kind: 'platform', lod: 1 }, 3600], [{ kind: 'platform', lod: 0 }, 5e5]], r: 420, o: new THREE.Group(), lod: -1 }));
    for (let i = 0; i < SECTORS; i++) things.push({ key: 'swarm' + i, at: () => ({ w: off(sectorX(i), 0, 0), b: HUBB }), on: c => c >= SWARM, lods: [[{ kind: 'swarm', lod: 1, i }, 5200], [{ kind: 'swarm', lod: 0, i }, 2e6]], r: 2400, o: new THREE.Group(), lod: -1 });
    // 登记给镜头：可以飞过去、绕着转、跟着走
    const add = (b: Body) => w.body(b), near = (n: number): number => { const c = w.camera.pos; let best = 0, d = 1e30; for (let i = 0; i < n; i++) { if (i && w.chapter < MORE) break; const p = fort(i).w, l = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); if (l < d) { d = l; best = i; } } return best; };
    add({ id: 'geo_ring_station', radius: 640, at: () => HUB, on: () => w.chapter >= RUN, view: { distance: 2300, heading: 26, tilt: 24 } });
    for (let i = 0; i < CABINS; i++) add({ id: 'dt:lift' + i, radius: 27, at: () => { const f = where(i).w, l = Math.hypot(...f), k = 1 + TALL / 2 / l; return [f[0] * k, f[1] * k, f[2] * k]; }, on: () => w.chapter >= RUN, view: { distance: 190, heading: 150, tilt: 84 } });
    add({ id: 'dt:lift', radius: 27, at: () => { const f = where(ride).w, l = Math.hypot(...f), k = 1 + TALL / 2 / l; return [f[0] * k, f[1] * k, f[2] * k]; }, on: () => w.chapter >= RUN, pick: () => { ride = next(w.time); }, view: { distance: 190, heading: 150, tilt: 84 }, lead: () => { const f = where(ride), e = f.leg === 'top' ? 1 : f.leg === 'up' ? smooth(.8, .93, f.k) : f.leg === 'down' ? smooth(.2, .07, f.k) : 0; return { tilt: limb(f.h), distance: 190 + 1050 * e }; } });
    let which = 0; add({ id: 'leo_defense_platform', radius: 370, at: () => fort(which).w, on: () => w.chapter >= FORT, pick: () => { which = near(ORBITS.length); }, view: { distance: 1150, heading: 40, tilt: 62 } });
    mod.state = () => ({ ready: mat?.ready, ride, fix: fix.map(f => [f.leg, +f.k.toFixed(2), Math.round(f.h)]), lods: things.map(t => t.key + ':' + t.lod).join(' '), reach });
  },
  update(w, dt) {
    const c = w.camera.pos, ch = w.chapter; mat ??= cityMat(); if (!mat || ch < FORT) { if (last) { for (const t of things) if (t.mount) drop(t); last = 0; } return; } last = 1; const g = +grow(ch).toFixed(1);
    for (const t of things) {
      if (!t.on(ch)) { if (t.mount) drop(t); continue; } const { w: p, b } = t.at(), d = Math.max(0, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - t.r * .6), n = t.lods.length; if (d > t.lods[n - 1][1] * (t.mount ? 1.1 : 1)) { if (t.mount) drop(t); continue; } mat.near(1e4);
      let k = 0; while (k < n - 1 && d > t.lods[k][1] * (t.lod === k ? 1.12 : 1)) k++; const want = (i: number) => model(t.lods[i][0].kind === 'swarm' ? { ...t.lods[i][0], grow: g } : t.lods[i][0]); let m = want(k); if (!m.g) { /* 这一档还没生成好：先用手上有的 */ if (t.lod >= 0 && t.parts?.[0]) k = t.lod; else { const j = t.lods.findIndex((_, i) => i !== k && models.get(t.lods[i][0].kind + t.lods[i][0].lod + (t.lods[i][0].i ?? '') + '/' + (t.lods[i][0].kind === 'swarm' ? g.toFixed(1) : ''))?.g); if (j < 0) { if (k < n - 1) want(n - 1); continue; } k = j; m = want(j); } }
      if (m.g && (t.parts?.[0]?.userData.from !== m || t.lod !== k)) { t.o.clear(); const q = m.g.clone(); q.userData.from = m; t.o.add(q); t.parts = [q]; t.lod = k; if (t.key === 'ring') limbs(t, k); if (t.mount) { t.mount.dispose(); t.mount = undefined; } }
      if (!t.o.children.length) continue; if (!t.mount) t.mount = w.mount(t.o, 'll:0,0', 0, 0, 0, { radius: t.r, castShadow: true, minPx: t.key.startsWith('cabin') ? 1.2 : 1 }); t.mount.put(p, b); t.mount.visible = mat.ready;
    }
    if (ch >= RUN) { /* 有舱停在环心时悬臂伸开，快走时收回去 */ let e = 0; for (let i = 0; i < CABINS; i++) { const f = where(i); if (f.leg === 'top') e = Math.max(e, smooth(.02, .24, f.k) * smooth(.99, .8, f.k)); } reach += clamp(e - reach, -dt, dt); if (arms.length) bend(reach); if (arms.length < 2 && things.some(t => t.key === 'ring' && t.mount)) { const t = things.find(q => q.key === 'ring')!; limbs(t, t.lod); } }
  },
  dispose() { for (const t of things) drop(t); for (const m of models.values()) for (const g of m.geo) g?.dispose(); models.clear(); things.length = 0; pts?.dispose(); mat = undefined; },
  stats: () => ({ 天上: things.filter(t => t.mount).length }),
};
/** 把两条悬臂装到圆环上：根部在内侧东西两头 */
function limbs(t: Thing, lod: number) {
  const a = model({ kind: 'arm', lod: lod ? 0 : 1 }), b = model({ kind: 'tip', lod: lod ? 0 : 1 }); arms = []; if (!a.g || !b.g) return;
  for (const e of [-1, 1]) { const root = new THREE.Group(), p = new THREE.Group(), q = new THREE.Group(); root.position.set(e * (ROOT + 4), 0, 0); if (e > 0) root.rotation.y = Math.PI; p.add(a.g.clone(), q); q.position.x = ARM; q.add(b.g.clone()); root.add(p); t.o.add(root); arms.push([p, q]); } bend(reach); if (t.mount) { t.mount.dispose(); t.mount = undefined; }
}
export default mod;
