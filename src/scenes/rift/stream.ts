// 大裂谷的流式加载：按距离在四级区块里选，子块到齐才替换父块，替换时用互补的抖动淡入淡出。镜头离开一会儿就全部释放。
// 和城市的加载器同一套规则，区别是区块在三个方向上都有高低（岩壁、阶地、深渊），距离按立体的盒子算。
import * as THREE from 'three';
import type { Mount, World, LightGroup } from '../../../contracts/world.ts';
import { CityMaterial } from '../city/material.ts';
import type { Geo } from '../city/mesh.ts';
import { CliffMaterial } from './cliff.ts';
import type { Rock } from './kit.ts';
import { lampPoints } from './lamps.ts';
import { Vale } from './vale.ts';
import { SITE } from './plan.ts';
import { snap } from './rock.ts';
import { gap, roots, type Made, type Node, type Shade } from './tree.ts';

/** 看得见的距离、离开多少秒后释放、同时在算的块数、没在画的最多留多少字节 */
const SEE = 130000, REST = 20, FLIGHT = 5, SPARE = 90e6, FADE = .35;
const CAST = new THREE.MeshBasicMaterial();
interface Live { n: Node; lv: number; kids: Live[]; got: boolean; ac?: AbortController; mount?: Mount; mesh?: THREE.Mesh; rock?: THREE.Mesh; shades: THREE.Mesh[]; lamps?: THREE.Points; /** 照亮周围的灯 */ lights?: LightGroup; bytes: number; f: number; on: boolean; out: boolean; d: number; sub: boolean; full: boolean; used: number; seen: number; tris: number }
const live = (n: Node): Live => ({ n, lv: n.lod, kids: n.kids.map(live), got: false, shades: [], bytes: 0, f: 0, on: false, out: false, d: 1e9, sub: false, full: false, used: 0, seen: 0, tris: 0 });
const QUAD = new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]);
/** 把 Worker 的产物拼成一组网格：楼房、岩面、只进阴影的简化网格、灯、光斑 */
export function assemble(m: Made, solidMat: THREE.Material, stoneMat: THREE.Material | undefined, pts: THREE.Material, pool: THREE.Material | undefined, leafMat?: THREE.Material) {
  const g = new THREE.Group(), ball = (s = 1) => new THREE.Sphere(new THREE.Vector3(), m.r / s), shades: THREE.Mesh[] = []; let bytes = 0, tris = 0, mesh: THREE.Mesh | undefined, rock: THREE.Mesh | undefined, lamps: THREE.Points | undefined, pools: THREE.Mesh | undefined;
  // 传到显卡以后脚本里的副本就不要了
  const lean = (e: THREE.BufferGeometry) => { for (const a of new Set([...Object.values(e.attributes), e.index])) if (a instanceof THREE.BufferAttribute) { bytes += a.array.byteLength; a.onUpload(function (this: THREE.BufferAttribute) { this.array = new (this.array.constructor as new (n: number) => typeof this.array)(0); }); } return e; };
  const fit = (o: THREE.Mesh, q: { sx: number; sy: number }) => { o.scale.set(q.sx, q.sy, q.sx); o.updateMatrix(); o.matrixAutoUpdate = false; }, shadow = (o: THREE.Mesh) => { o.layers.set(2); o.castShadow = true; g.add(o); shades.push(o); };
  const solid = (q: Geo) => { const e = new THREE.BufferGeometry(), nor = new THREE.BufferAttribute(q.nor, 4, true); e.setAttribute('position', new THREE.BufferAttribute(q.pos, 4, true)); e.setAttribute('normal', nor); e.setAttribute('aN', nor); e.setAttribute('aU', new THREE.BufferAttribute(q.uv, 2, true)); e.setAttribute('aA', new THREE.BufferAttribute(q.a0, 4, true)); e.setAttribute('aB', new THREE.BufferAttribute(q.a1, 4, true)); e.setAttribute('aC', new THREE.BufferAttribute(q.a2, 4, true)); e.setIndex(new THREE.BufferAttribute(q.idx, 1)); e.boundingSphere = ball(Math.max(q.sx, q.sy)); return e; };
  const cast = (q: Shade) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(q.pos, 4, true)); e.setIndex(new THREE.BufferAttribute(q.idx, 1)); e.boundingSphere = ball(Math.max(q.sx, q.sy)); return e; };
  // 岩面的坐标原点按 1024 米对齐，挂在区块原点上要补回差值
  const ox = snap(m.x) - m.x, oz = snap(m.z) - m.z, place = (o: THREE.Mesh) => { o.position.set(ox, -m.y, oz); o.updateMatrix(); o.matrixAutoUpdate = false; }, stone = (q: Rock, full: boolean) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(q.pos, 3)); if (full) { const a = new THREE.BufferAttribute(q.nor, 4, true); e.setAttribute('normal', a); e.setAttribute('aRN', a); } e.setIndex(new THREE.BufferAttribute(q.idx, 1)); e.boundingSphere = new THREE.Sphere(new THREE.Vector3(-ox, m.y, -oz), m.r); return e; };
  if (m.geo) { tris += m.geo.idx.length / 3; const o = mesh = new THREE.Mesh(lean(solid(m.geo)), solidMat); o.receiveShadow = true; o.userData.noShadow = true; fit(o, m.geo); g.add(o); const c = m.sh ? lean(cast(m.sh)) : o.geometry; const s = new THREE.Mesh(c, CAST); fit(s, m.sh ?? m.geo); shadow(s); }
  let leaf: THREE.Mesh | undefined; if (m.leaf && leafMat) { tris += m.leaf.idx.length / 3; const o = leaf = new THREE.Mesh(lean(solid(m.leaf)), leafMat); o.receiveShadow = o.castShadow = true; fit(o, m.leaf); g.add(o); }
  if (m.rock && stoneMat) { tris += m.rock.idx.length / 3; const o = rock = new THREE.Mesh(lean(stone(m.rock, true)), stoneMat); o.receiveShadow = true; o.userData.noShadow = true; place(o); g.add(o); const s = new THREE.Mesh(m.rs ? lean(stone(m.rs, false)) : o.geometry, CAST); place(s); shadow(s); }
  if (m.lamps) { const e = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(m.lamps, 4); e.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); e.setAttribute('aI', new THREE.InterleavedBufferAttribute(b, 1, 3)); e.boundingSphere = ball(); const o = lamps = new THREE.Points(e, pts); o.renderOrder = 10; o.castShadow = false; o.userData.noShadow = true; g.add(o); bytes += m.lamps.byteLength; }
  if (m.pools && pool) { const e = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(m.pools, 5); e.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); e.setIndex([0, 1, 2, 0, 2, 3]); e.setAttribute('aP', new THREE.InterleavedBufferAttribute(b, 4, 0)); e.setAttribute('aD', new THREE.InterleavedBufferAttribute(b, 1, 4)); e.instanceCount = m.pools.length / 5; e.boundingSphere = ball(); const o = pools = new THREE.Mesh(e, pool); o.renderOrder = 9; o.castShadow = o.receiveShadow = false; o.userData.noShadow = true; g.add(o); bytes += m.pools.byteLength; }
  return { g, mesh, rock, shades, lamps, pools, bytes, tris, list: [mesh?.geometry, leaf?.geometry, rock?.geometry, ...shades.map(s => s.geometry), lamps?.geometry, pools?.geometry] };
}
export class RiftStream {
  calls = 0; tris = 0; failed = 0; /** 细节倍率：面数超预算时收近切换距离。整屏预算 400 万三角，里面还有地形、天空和三级阴影，而且不透明的面在深度预绘里还要再画一遍，所以自己只用一百五十万 */ q = .8; genMs: number[] = []; readonly eye: [number, number, number] = [0, 1e9, 0];
  readonly vale = new Vale(); city?: CityMaterial; pts?: THREE.ShaderMaterial; cliff?: CliffMaterial; private tree: Live[] = []; private all = new Set<Live>(); private want: Live[] = []; private flight = 0; private frame = 0; private bytes = 0; private idle = 0; private sv = new THREE.Vector3(); private drawn = 0;
  private restore = () => { for (const t of [...this.all]) this.drop(t); this.city?.again(); };
  constructor(private w: World) { w.renderer.domElement.addEventListener('webglcontextrestored', this.restore); }
  get open() { return this.tree.length > 0; }
  // ───────── 加载 ─────────
  private start(t: Live) {
    this.flight++; const ac = t.ac = new AbortController(); this.w.jobs.run<Made>('scenes:rift', { id: t.n.id }, { priority: 46 - Math.log2(1 + t.d / 60) * 2 + t.lv, signal: ac.signal }).then(m => this.w.jobs.upload(() => { this.flight--; if (t.ac !== ac) return; t.ac = undefined; if (!this.tree.length) return; this.genMs.push(m.ms); if (this.genMs.length > 300) this.genMs.shift(); this.build(t, m); }, 34 - t.lv * 3)).catch(e => { this.flight--; if (t.ac === ac) t.ac = undefined; if (e?.name !== 'AbortError') { this.failed++; t.got = true; this.all.add(t); console.error('裂谷区块', t.n.id, e); } });
  }
  private build(t: Live, m: Made) {
    const a = assemble(m, this.city!.get(1, t.lv ? 'solid' : 'far'), this.cliff!.get(1), this.pts!, undefined); t.mesh = a.mesh; t.rock = a.rock; t.shades = a.shades; t.lamps = a.lamps; t.tris = a.tris; if (m.set) t.lights = this.w.lights(m.set, SITE, m.x, m.y, m.z);
    t.mount = this.w.mount(a.g, SITE, m.x, m.y, m.z, { radius: m.r, castShadow: true, minPx: 3 }); t.mount.visible = false; t.got = true; t.bytes = a.bytes; this.bytes += a.bytes; this.all.add(t); this.w.prime(...a.list);
  }
  private drop(t: Live) { t.lights?.dispose(); t.lights = undefined; t.mount?.dispose(); for (const o of [t.mesh, t.rock, ...t.shades, t.lamps]) o?.geometry.dispose(); t.mount = t.mesh = t.rock = t.lamps = undefined; t.shades = []; t.got = false; t.f = 0; t.on = false; this.bytes -= t.bytes; t.bytes = 0; this.all.delete(t); }
  /** 打开图鉴时让出显存：1 丢掉没在画的；2 把细块收掉，只留能盖住同一片的粗块，回来时不会有空白 */
  trim(level: 0 | 1 | 2) {
    if (!level) return; const stop = (t: Live) => { t.ac?.abort(); t.ac = undefined; t.kids.forEach(stop); }, under = (t: Live): boolean => t.kids.some(k => k.on || under(k)), fold = (t: Live) => { for (const k of t.kids) { if (k.got) this.drop(k); fold(k); } }; this.want.length = 0; this.tree.forEach(stop);
    const go = (t: Live) => { if (level > 1 && t.got && t.mount && under(t)) { fold(t); t.on = true; t.out = false; t.f = 1; } else if (!t.on && t.got && !under(t)) this.drop(t); t.kids.forEach(go); }; this.tree.forEach(go);
  }
  // ───────── 选级 ─────────
  private plan(t: Live): boolean {
    t.seen = this.frame; t.d = gap(t.n.box, ...this.eye); t.sub = t.kids.length > 0 && t.d < t.n.near * this.q * (t.sub ? 1.12 : 1); if (t.sub) { let ok = true; for (const k of t.kids) if (!this.plan(k)) ok = false; t.full = ok; if (ok) return true; if (t.lv < 2) this.load(t); return t.got; } this.load(t); return t.got;
  }
  private load(t: Live) { t.used = this.frame; if (!t.ac && !t.got) this.want.push(t); }
  private apply(t: Live) { if (t.sub && t.full) { this.show(t, false, true); for (const k of t.kids) this.apply(k); return; } if (!t.got) return; const back = this.lit(t); this.show(t, true, back); this.hide(t); }
  private lit(t: Live): boolean { return t.kids.some(k => k.f > 0 || this.lit(k)); }
  private show(t: Live, on: boolean, out: boolean) { if (t.on !== on) { t.on = on; t.out = out; } }
  private hide(t: Live) { for (const k of t.kids) { if (k.on) this.show(k, false, false); this.hide(k); } }
  private shut() { for (const t of [...this.all]) this.drop(t); const stop = (t: Live) => { t.ac?.abort(); t.ac = undefined; t.kids.forEach(stop); }; this.tree.forEach(stop); this.tree = []; this.want.length = 0; this.city?.dispose(); this.cliff?.dispose(); this.pts?.dispose(); this.city = this.cliff = this.pts = undefined; }
  update(dt: number) {
    const w = this.w, c = w.camera, f = w.site(SITE), p = f.toLocal(c.pos); this.frame++; const far = Number.isNaN(p[0]) ? Infinity : Math.hypot(p[0] - 2600, p[1], p[2]); this.eye[0] = p[0]; this.eye[1] = p[1]; this.eye[2] = p[2];
    if (far > SEE) { if (!this.tree.length) return; this.idle += dt; for (const t of this.all) if (t.mount) { t.mount.visible = false; t.f = 0; t.on = false; if (t.lights) t.lights.on = false; } if (this.idle > REST) this.shut(); return; }
    this.idle = 0; if (!this.tree.length) { this.city = new CityMaterial(w, this.vale); this.cliff = new CliffMaterial(w, undefined, this.vale); this.pts = lampPoints(); this.tree = roots().map(live); }
    const B = f.basis(p[0], p[2]); this.vale.update(p, B, w.sun); this.city!.near(far); this.cliff!.near(B); const ready = this.city!.ready && this.cliff!.ready; for (const t of this.tree) { this.plan(t); this.apply(t); }
    const s = w.sun, F = c.forward, V = c.up, R = [F[1] * V[2] - F[2] * V[1], F[2] * V[0] - F[0] * V[2], F[0] * V[1] - F[1] * V[0]], day = Math.max(0, Math.min(1, ((B[3] * s[0] + B[4] * s[1] + B[5] * s[2]) + .12) / .34)); this.sv.set(R[0] * s[0] + R[1] * s[1] + R[2] * s[2], V[0] * s[0] + V[1] * s[1] + V[2] * s[2], -(F[0] * s[0] + F[1] * s[1] + F[2] * s[2])); this.city!.update(day, this.sv, w.time);
    this.pts!.uniforms.uPx.value = Math.tan(c.fovY / 2) / (c.viewH / 2); this.calls = 0; this.tris = 0;
    for (const t of this.all) {
      if (t.on ? t.f < 1 : t.f > 0) t.f = ready || !t.on ? Math.max(0, Math.min(1, t.f + dt / FADE * (t.on ? 1 : -1))) : t.f; if (!t.mount) continue; const vis = t.f > 0 && ready; t.mount.visible = vis; if (!vis) { if (t.lights) t.lights.on = false; continue; }
      const v = t.f >= 1 ? 1 : t.out ? -(1 - t.f) || -1e-3 : t.f, cast = t.on || t.f > .5; if (t.mesh) { t.mesh.material = this.city!.get(v, t.lv ? 'solid' : 'far'); this.calls++; } if (t.rock) { t.rock.material = this.cliff!.get(v); this.calls++; } for (const s of t.shades) s.visible = cast; if (t.lamps) t.lamps.visible = t.on; if (t.lights) t.lights.on = t.on; if (t.mount.object.visible) this.tris += t.tris;
    }
    this.drawn += (this.tris - this.drawn) * .2; if (this.frame % 12 === 0) this.q = Math.max(.38, Math.min(1, this.q * (this.drawn > 1.5e6 ? Math.max(.84, Math.sqrt(1.4e6 / this.drawn)) : this.drawn < 1.15e6 ? 1.03 : 1)));
    if (this.frame % 30 === 0) { let spare = 0; const old: Live[] = []; for (const t of this.all) if (t.f <= 0 && !t.on) { spare += t.bytes; if (t.used < this.frame - 40) old.push(t); } if (spare > SPARE) for (const t of old.sort((a, b) => a.used - b.used)) { spare -= t.bytes; this.drop(t); if (spare < SPARE * .8) break; } const stop = (t: Live) => { if (t.ac && this.frame - t.seen > 20) { t.ac.abort(); t.ac = undefined; } t.kids.forEach(stop); }; this.tree.forEach(stop); }
    if (this.want.length) { this.want.sort((a, b) => a.d - b.d || a.lv - b.lv); for (const t of this.want) { if (this.flight >= FLIGHT) break; this.start(t); } this.want.length = 0; }
  }
  stats() { const g = [...this.genMs].sort((a, b) => a - b), on = [0, 0, 0, 0]; for (const t of this.all) if (t.f > 0) on[t.lv]++; return { 裂谷区块: on.join('/'), 裂谷兆字节: Math.round(this.bytes / 1e6), 裂谷绘制: this.calls, 裂谷三角: Math.round(this.tris), 裂谷细节: +this.q.toFixed(2), 裂谷生成: `${Math.round(g[g.length >> 1] ?? 0)}/${Math.round(g[g.length - 1] ?? 0)}`, 裂谷在算: this.flight, 裂谷失败: this.failed }; }
  dispose() { this.w.renderer.domElement.removeEventListener('webglcontextrestored', this.restore); this.shut(); }
}
