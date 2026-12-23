// 分块流式加载。四叉树从粗到细，子块全部就绪才替换父块；替换用互补的抖动淡入淡出，轮廓一致，看不出切换。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { SIZE, type ChunkReq, type ChunkRes } from './chunk.ts';
import { lampMaterial } from './fx.ts';
import { Governor } from './govern.ts';
import { Horizon } from './horizon.ts';
import { CityMaterial } from './material.ts';
import type { Geo } from './mesh.ts';
import { REGION_BOUNDS, SITE } from './plan.ts';

const NEAR = [6800, 3100, 1250, 850, 250], FADE = .35, KEEP = 900, LAST = SIZE.length - 1;
/** 投影网格的材质：普通材质，引擎会换成统一的深度材质，不跑立面着色器 */
const CAST = new THREE.MeshBasicMaterial();
/** 网格传到显卡以后，内存里的副本不再需要，立刻释放；整座城能省几百兆 */
const lean = (g: THREE.BufferGeometry) => { for (const a of [...Object.values(g.attributes), g.index]) if (a instanceof THREE.BufferAttribute) a.onUpload(function (this: THREE.BufferAttribute) { this.array = new (this.array.constructor as new (n: number) => typeof this.array)(0); }); };
interface Node { shade?: THREE.Mesh; lamps?: THREE.Points; lv: number; i: number; j: number; kids?: Node[]; res?: ChunkRes; mesh?: THREE.Mesh; leaf?: THREE.Mesh; mount?: Mount; ac?: AbortController; f: number; on: boolean; out: boolean; used: number; ch: number; stale?: boolean; empty?: boolean; d: number }
const mk = (lv: number, i: number, j: number): Node => ({ lv, i, j, f: 0, on: false, out: false, used: 0, ch: -1, d: 0 });
export class CityStream {
  private lampMat = lampMaterial(); private gov = new Governor(); private drawn = 0; private shown = 0; private lt = SIZE.map(() => 0); private hz = new Horizon(); private hp = [1e9, 0, 0]; private roots: Node[] = []; private all = new Set<Node>(); private frame = 0; private mat: CityMaterial; private sv = new THREE.Vector3(); tris = 0; calls = 0; genMs: number[] = []; failed = 0;
  private restore = () => { for (const n of [...this.all]) this.drop(n); }; // 显卡上下文恢复后，副本已释放，区块重新生成
  constructor(private w: World) { this.mat = new CityMaterial(w); w.renderer.domElement.addEventListener('webglcontextrestored', this.restore); const [x0, z0, x1, z1] = REGION_BOUNDS; for (let i = Math.floor(x0 / SIZE[0]); i * SIZE[0] < x1; i++) for (let j = Math.floor(z0 / SIZE[0]); j * SIZE[0] < z1; j++) this.roots.push(mk(0, i, j)); }
  private load(n: Node) {
    if (n.ac || n.res && !n.stale) return; const ac = n.ac = new AbortController(), ch = this.w.chapter, q: ChunkReq = { lv: n.lv, i: n.i, j: n.j, ch };
    this.w.jobs.run<ChunkRes>('scenes:chunk', q, { priority: 60 - n.lv * 4 - Math.min(30, n.d / SIZE[n.lv] * 6), signal: ac.signal }).then(r => this.w.jobs.upload(() => { if (n.ac !== ac) return; n.ac = undefined; const was = n.f, on = n.on; this.drop(n); n.res = r; n.ch = ch; n.stale = false; n.empty = !r.geo && !r.leaf; n.f = was; n.on = on; this.genMs.push(r.ms); if (this.genMs.length > 400) this.genMs.shift(); this.all.add(n); if (n.empty) return;
      const g = new THREE.Group(), S = SIZE[n.lv], add = (q: Geo, leaf: boolean) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(q.pos, 3)); e.setAttribute('normal', new THREE.BufferAttribute(q.nor, 4, true)); e.setAttribute('aU', new THREE.BufferAttribute(q.uv, 2)); e.setAttribute('aA', new THREE.BufferAttribute(q.a0, 4)); e.setAttribute('aB', new THREE.BufferAttribute(q.a1, 4, true)); e.setAttribute('aC', new THREE.BufferAttribute(q.a2, 4, true)); e.setIndex(new THREE.BufferAttribute(q.idx, 1)); lean(e); e.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r.r); const m = new THREE.Mesh(e, this.mat.get(1, leaf, !leaf && n.lv === 0)); m.onBeforeRender = (_r, _s, _c, G, mat) => { if (mat === m.material) this.drawn += Math.min(G.drawRange.count, G.index!.count) / 3; }; m.receiveShadow = true; m.castShadow = leaf; if (!leaf) m.userData.noShadow = true; g.add(m); return m; };
      if (r.geo) { n.mesh = add(r.geo, false); let e = n.mesh.geometry; if (r.sh) { e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(r.sh.pos, 3)); e.setIndex(new THREE.BufferAttribute(r.sh.idx, 1)); lean(e); } else if (n.lv === 0) { e = new THREE.BufferGeometry(); e.setAttribute('position', n.mesh.geometry.getAttribute('position')); e.setIndex(n.mesh.geometry.index); e.setDrawRange(0, r.cast ?? Infinity); } e.boundingSphere = n.mesh.geometry.boundingSphere; const c = n.shade = new THREE.Mesh(e, CAST); c.layers.set(2); c.castShadow = true; g.add(c); } if (r.leaf) n.leaf = add(r.leaf, true); if (r.lamps) { const e = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(r.lamps, 4); e.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); e.setAttribute('aI', new THREE.InterleavedBufferAttribute(b, 1, 3)); e.boundingSphere = new THREE.Sphere(new THREE.Vector3(), S); n.lamps = new THREE.Points(e, this.lampMat); n.lamps.renderOrder = 10; n.lamps.castShadow = false; n.lamps.userData.noShadow = true; n.lamps.visible = false; g.add(n.lamps); } this.w.prime(n.mesh?.geometry, n.shade?.geometry, n.leaf?.geometry, n.lamps?.geometry); n.mount = this.w.mount(g, SITE, (n.i + .5) * S, r.y, (n.j + .5) * S, { radius: r.r, castShadow: true, minPx: 2 }); n.mount.visible = false; }, 40 - n.lv * 6)).catch(e => { if (n.ac === ac) n.ac = undefined; if (e?.name !== 'AbortError') { this.failed++; n.empty = true; n.res = { y: 0, r: 0, top: 0, at: [], n: 0, ms: 0 }; console.error('城市区块', n.lv, n.i, n.j, e); } });
  }
  private drop(n: Node) { n.mount?.dispose(); n.shade?.geometry.dispose(); n.mesh?.geometry.dispose(); n.leaf?.geometry.dispose(); n.lamps?.geometry.dispose(); n.mount = n.mesh = n.leaf = n.shade = n.lamps = undefined; n.res = undefined; n.f = 0; n.on = false; this.all.delete(n); }
  private show(n: Node, on: boolean, out: boolean) { if (n.on !== on) { n.on = on; n.out = out; } }
  private hide(n: Node) { for (const k of n.kids ?? []) { if (k.on) this.show(k, false, false); this.hide(k); } }
  private visit(n: Node, cx: number, cy: number, cz: number) {
    n.used = this.frame; const S = SIZE[n.lv], x0 = n.i * S, z0 = n.j * S, dx = Math.max(x0 - cx, cx - x0 - S, 0), dz = Math.max(z0 - cz, cz - z0 - S, 0), top = n.res ? n.res.y + n.res.top * .6 : 200, dy = Math.max(0, cy - top); n.d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (n.lv === 0 && n.d > 2.4e5) { if (n.on) this.show(n, false, false); this.hide(n); return; } this.load(n); if (!n.res) return;
    if (n.lv < LAST && n.d < NEAR[n.lv] * this.gov.q * (n.kids?.some(k => k.on) ? 1.12 : 1)) { n.kids ??= Array.from({ length: 4 }, (_, k) => mk(n.lv + 1, n.i * 2 + k % 2, n.j * 2 + (k >> 1))); let ok = true; for (const k of n.kids) { k.used = this.frame; k.d = n.d; if (!k.res || k.stale && !k.res) { this.load(k); ok = false; } }
      if (ok) { this.show(n, false, true); for (const k of n.kids) this.visit(k, cx, cy, cz); return; } }
    const back = n.kids?.some(k => k.f > 0) ?? false; this.show(n, true, back); this.hide(n);
  }
  update(dt: number) {
    const w = this.w, f = w.site(SITE), c = w.camera, p = f.toLocal(c.pos); this.frame++; if (Number.isNaN(p[0])) { for (const n of this.all) if (n.mount) n.mount.visible = false; return; }
    // 相机在切平面上的位置会随高度外移，换算成脚下的地面坐标
    for (const r of this.roots) this.visit(r, p[0], p[1], p[2]);
    if (this.frame % 12 === 0 || Math.hypot(p[0] - this.hp[0], p[1] - this.hp[1], p[2] - this.hp[2]) > .4) { this.hp = [p[0], p[1], p[2]]; this.hz.begin(p[0], p[1], p[2]); for (const n of this.all) if (n.on && n.d < 2800 && n.res?.occ && n.f >= 1) this.hz.add(n.res.occ); }
    const U = f.dir(p[0], p[2]), s = w.sun, day = Math.max(0, Math.min(1, ((U[0] * s[0] + U[1] * s[1] + U[2] * s[2]) + .12) / .34)), F = c.forward, V = c.up, R = [F[1] * V[2] - F[2] * V[1], F[2] * V[0] - F[0] * V[2], F[0] * V[1] - F[1] * V[0]]; this.sv.set(R[0] * s[0] + R[1] * s[1] + R[2] * s[2], V[0] * s[0] + V[1] * s[1] + V[2] * s[2], -(F[0] * s[0] + F[1] * s[1] + F[2] * s[2])); this.mat.update(day, this.sv, w.time);
    const k = c.viewH / 2 / Math.tan(c.fovY / 2); this.tris = 0; this.calls = 0; this.lt.fill(0); if (this.drawn) this.shown = this.drawn; this.gov.step(this.drawn); this.drawn = 0; this.lampMat.uniforms.uPx.value = 1 / k; this.lampMat.uniforms.uOn.value = w.night;
    for (const n of this.all) { if (n.on ? n.f < 1 : n.f > 0) n.f = this.mat.ready || !n.on ? Math.max(0, Math.min(1, n.f + dt / FADE * (n.on ? 1 : -1))) : n.f; if (!n.mount) { if (this.frame - n.used > KEEP) this.drop(n); continue; } const vis = n.f > 0 && this.mat.ready; n.mount.visible = vis;
      if (vis) { let hid = false; const v = n.f >= 1 ? 1 : n.out ? -(1 - n.f) || -1e-3 : n.f; if (n.mesh) { n.mesh.material = this.mat.get(v, false, n.lv === 0); const S = SIZE[n.lv], Y = n.d > 450 ? this.hz.below(n.i * S, n.j * S, S) - n.res!.y - 14 : -Infinity; hid = n.res!.top < Y; n.mesh.visible = !hid; if (n.res!.cut) { const h = Math.max((n.lv ? 2 : 5.5) / (this.gov.q * this.gov.q) * n.d / k, Y); let e = 0; for (const [q, i] of n.res!.cut) { if (q < h) break; e = i; } n.mesh.geometry.setDrawRange(0, e); n.mesh.visible = e > 0 && !hid; } } if (n.leaf) { n.leaf.material = this.mat.get(v, true); n.leaf.visible = !hid; } if (n.shade) n.shade.visible = n.on || n.f > .5; if (n.lamps) n.lamps.visible = n.on && w.night > .02; if (n.mount.object.visible) for (const m of [n.mesh, n.leaf]) if (m?.visible) { const t = Math.min(m.geometry.drawRange.count, m.geometry.index!.count) / 3; this.calls++; this.tris += t; this.lt[n.lv] += t; } }
      else if (this.frame - n.used > KEEP) this.drop(n); }
    if (this.frame % 60 === 0) for (const r of this.roots) this.prune(r);
  }
  private prune(n: Node) { if (!n.kids) return; for (const k of n.kids) { this.prune(k); if (k.ac && this.frame - k.used > 20) { k.ac.abort(); k.ac = undefined; } } if (n.kids.every(k => this.frame - k.used > KEEP && !k.kids && k.f <= 0)) { for (const k of n.kids) this.drop(k); n.kids = undefined; } }
  setChapter(ch: number) { for (const n of this.all) if (n.res && n.res.at.some(c => (n.ch < c) !== (ch < c))) { n.stale = true; n.ac?.abort(); n.ac = undefined; } else if (n.res) n.ch = ch; }
  stats() { const g = [...this.genMs].sort((a, b) => a - b), lv = SIZE.map(() => 0); for (const n of this.all) if (n.f > 0 && !n.empty) lv[n.lv]++; return { chunks: this.all.size, shown: lv.join('/'), trisByLevel: this.lt.map(t => Math.round(t / 1000)).join('/'), calls: this.calls, drawn: Math.round(this.shown), quality: +this.gov.q.toFixed(2), tris: Math.round(this.tris), gen50: Math.round(g[g.length >> 1] ?? 0), genMax: Math.round(g[g.length - 1] ?? 0), tex: this.mat.loaded, compile: this.mat.compileMs, failed: this.failed }; }
  dispose() { this.w.renderer.domElement.removeEventListener('webglcontextrestored', this.restore); for (const n of [...this.all]) this.drop(n); this.lampMat.dispose(); this.mat.dispose(); }
}
