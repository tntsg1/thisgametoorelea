// 分块流式加载。四叉树从粗到细，子块全部就绪才替换父块；替换用互补的抖动淡入淡出，轮廓一致，看不出切换。
// 直接加载该显示的那一级，不必等祖先逐级到齐；占位只用两级（整片的方块、2 公里的中景）。
import * as THREE from 'three';
import type { LightGroup, Mount, World } from '../../../contracts/world.ts';
import type { V3 } from '../../shared/geo.ts';
import { BoxMesh, boxTexture } from './boxmesh.ts';
import { LOD, NEAR, SIZE, type ChunkReq, type ChunkRes } from './chunk.ts';
import { lampMaterial } from './fx.ts';
import { Governor } from './govern.ts';
import { Horizon } from './horizon.ts';
import { CityMaterial, type BoxMat } from './material.ts';
import { PART, type Geo, type Shell } from './mesh.ts';
import { Ridge } from './ridge.ts';
import type { SiteDef } from './site.ts';
import { SITES } from './sites/index.ts';

/** 每级换到下一级的距离（米） */
const FADE = .35, LAST = SIZE.length - 1, /** 子块没到齐时，先拿这两级占位 */ HOLD = [0, 3];
/** 没在画的区块最多留这么多字节，超出时先扔掉最久没用的 */
const SPARE = 260e6;
/** 打开图鉴时几何最多留多少：刚打开、停留超过 20 秒。平时最多约 480 MB（在画的 360 加 SPARE），先缩到三分之一 */
const KEEP = [0, 160e6, 40e6];
/** 一个场地看不见多少秒以后，把它的区块全部丢掉 */
const REST = 20;
/** 同时在算和等待上传的区块数；太多会在内存里堆着等画面 */
const FLIGHT = 7;
/** 投影网格的材质：普通材质，引擎会换成统一的深度材质，不跑立面着色器 */
const CAST = new THREE.MeshBasicMaterial();
/** 网格传到显卡以后，内存里的副本不再需要，立刻释放；整座城能省几百兆 */
const lean = (g: THREE.BufferGeometry) => { for (const a of new Set([...Object.values(g.attributes), g.index])) if (a instanceof THREE.BufferAttribute) a.onUpload(function (this: THREE.BufferAttribute) { this.array = new (this.array.constructor as new (n: number) => typeof this.array)(0); }); };
/** 一块要交给显卡的东西 */
interface Packed { geo?: THREE.BufferGeometry; leaf?: THREE.BufferGeometry; shade?: THREE.BufferGeometry; lamps?: THREE.BufferGeometry; tex?: THREE.DataTexture; bytes: number }
/** 近处网格这一帧画到哪里：预绘、正式 */
interface Part { big: number; end: number }
const size = (o?: object) => o ? Object.values(o).reduce((t: number, a) => t + (ArrayBuffer.isView(a) ? a.byteLength : 0), 0) : 0;
/** 把算好的数组包成几何和贴图。数组交给显卡后各处都断开引用，才会真正回收 */
function pack(r: ChunkRes, S: number, far: boolean): Packed {
  const ball = (q: Shell) => new THREE.Sphere(new THREE.Vector3(), r.r / Math.max(q.sx, q.sy)), shell = (q: Shell) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', q.pos instanceof Float32Array ? new THREE.BufferAttribute(q.pos, 3) : new THREE.BufferAttribute(q.pos, 4, true)); e.setIndex(new THREE.BufferAttribute(q.idx, 1)); e.boundingSphere = ball(q); return e; };
  const full = (q: Geo) => { const e = shell(q), nor = new THREE.BufferAttribute(q.nor, 4, true); e.setAttribute('normal', nor); e.setAttribute('aN', nor); e.setAttribute('aU', new THREE.BufferAttribute(q.uv, 2, true)); e.setAttribute('aA', new THREE.BufferAttribute(q.a0, 4, true)); e.setAttribute('aB', new THREE.BufferAttribute(q.a1, 4, true)); e.setAttribute('aC', new THREE.BufferAttribute(q.a2, 4, true)); lean(e); return e; };
  const p: Packed = { bytes: size(r.geo) + size(r.leaf) + size(r.sh) + size(r.box) + (r.lamps?.byteLength ?? 0) };
  if (r.geo) { p.geo = full(r.geo); if (r.sh) { p.shade = shell(r.sh); lean(p.shade); } else if (r.cast !== undefined && far) { const e = p.shade = new THREE.BufferGeometry(); e.setAttribute('position', p.geo.getAttribute('position')); e.setIndex(p.geo.index); e.setDrawRange(0, r.cast); e.boundingSphere = p.geo.boundingSphere; } }
  if (r.leaf) p.leaf = full(r.leaf);
  if (r.box) { const t = p.tex = boxTexture(r.box); t.onUpdate = () => { t.onUpdate = null; t.image = { data: null, width: t.image.width, height: t.image.height } as unknown as typeof t.image; }; }
  if (r.lamps) { const e = p.lamps = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(r.lamps, 4); e.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); e.setAttribute('aI', new THREE.InterleavedBufferAttribute(b, 1, 3)); e.boundingSphere = new THREE.Sphere(new THREE.Vector3(), S); }
  for (const q of [r.geo, r.leaf, r.sh, r.box]) if (q) for (const k of Object.keys(q)) if (ArrayBuffer.isView((q as unknown as Record<string, unknown>)[k])) delete (q as unknown as Record<string, unknown>)[k];
  return p;
}
/** 一个场地：自己的坐标系、四叉树的根、天际线遮挡。能看见的才有根，离远了整个丢掉 */
interface Field {
  def: SiteDef; roots: Node[]; hz: Horizon; /** 从城外看时，中间的山挡到多高 */ rg: Ridge; /** 上次算遮挡时的镜头 */ hp: V3; /** 镜头朝向 */ view: V3; /** 看得见天际线的距离 */ see: number; /** 当地地面的大致海拔 */ y: number; /** 镜头到场地的距离 */ d: number; /** 有多久没看见（秒） */ idle: number;
}
interface Node {
  t: Field; lv: number; i: number; j: number; kids?: Node[]; res?: ChunkRes; ac?: AbortController; ch: number; stale?: boolean; empty?: boolean;
  mesh?: THREE.Mesh; leaf?: THREE.Mesh; box?: BoxMesh; /** 方块楼的数据和材质 */ boxTex?: THREE.Texture; boxMat?: BoxMat; /** 只画进阴影 */ shade?: THREE.Mesh; boxShade?: BoxMesh; lamps?: THREE.Points; /** 照亮周围的灯 */ lights?: LightGroup; mount?: Mount;
  /** 占的显存（字节） */ bytes: number;
  /** 淡入程度、要不要显示、是不是被别的级替换掉 */ f: number; on: boolean; out: boolean; /** 离镜头的距离 */ d: number; /** 该换成子块了；子块能不能盖满 */ sub: boolean; full: boolean; /** 最近一次走到、最近一次需要 */ seen: number; used: number;
}
const mk = (t: Field, lv: number, i: number, j: number): Node => ({ t, lv, i, j, f: 0, on: false, out: false, used: 0, seen: 0, ch: -1, d: 0, bytes: 0, sub: false, full: false });
export class CityStream {
  tris = 0; calls = 0; failed = 0; genMs: number[] = [];
  /** 城际线路也用这一份，贴图不用再占一遍显存 */ readonly mat: CityMaterial; private lampMat = lampMaterial(); /** 城市被切开时不做遮挡剔除 */ private bare = false; private gov = new Governor(); /** 剖面打开时城市让出的三角形 */ private share = 1; private quit: () => void; private sv = new THREE.Vector3();
  private fields: Field[]; private all = new Set<Node>(); private want: Node[] = []; private flight = 0; private frame = 0; private bytes = 0; private drawn = 0; private shown = 0; private lt = SIZE.map(() => 0);
  private restore = () => { for (const n of [...this.all]) this.drop(n); this.mat.again(); }; // 显卡上下文恢复后，副本已释放，区块和贴图重新生成
  constructor(private w: World) {
    this.mat = new CityMaterial(w); w.renderer.domElement.addEventListener('webglcontextrestored', this.restore); this.quit = w.on('cut', c => { this.share = c ? .4 : 1; this.bare = !!c?.see; });
    this.fields = SITES.map(def => ({ def, roots: [], hz: new Horizon(), rg: new Ridge(), hp: [1e9, 0, 0], view: [0, 0, 1], see: Math.max(5e4, Math.min(2.4e5, def.top * 160)), y: NaN, d: Infinity, idle: 0 }));
  }

  // ───────── 加载 ─────────
  /** 先后：按在画面里占的大小，镜头背后的往后放 */
  private rank(n: Node) { const S = SIZE[n.lv], { hp, view: V } = n.t, x = (n.i + .5) * S - hp[0], z = (n.j + .5) * S - hp[2], back = x * V[0] + z * V[2] - hp[1] * V[1] < -S * .75; return 44 + 6 * Math.log2(S / (n.d + S * .25)) - (back ? 14 : 0); }
  /** 登记要加载的区块，每帧末挑几个开始算 */
  private load(n: Node) { n.used = this.frame; if (!n.ac && (!n.res || n.stale)) this.want.push(n); }
  private start(n: Node, pri: number) {
    this.flight++; const ac = n.ac = new AbortController(), ch = this.w.chapter, q: ChunkReq = { site: n.t.def.id, lv: n.lv, i: n.i, j: n.j, ch };
    let over = false; const done = () => { if (!over) { over = true; this.flight--; } if (n.ac !== ac) return false; n.ac = undefined; return true; };
    this.w.jobs.run<ChunkRes>('scenes:chunk', q, { priority: pri, signal: ac.signal }).then(async r => {
      const p = pack(r, SIZE[n.lv], LOD[n.lv] < 1), sent = await this.w.send([p.geo, p.leaf, p.shade, p.lamps, p.tex], ac.signal); // 传完之前旧的那份照常画
      if (!done() || !sent) { if (sent) { for (const g of [p.shade, p.geo, p.leaf, p.lamps]) g?.dispose(); p.tex?.dispose(); } return; }
      const was = n.f, on = n.on; this.drop(n); n.res = r; n.ch = ch; n.stale = false; n.empty = !p.geo && !p.leaf && !p.tex; n.f = was; n.on = on; this.genMs.push(r.ms); if (this.genMs.length > 400) this.genMs.shift(); this.all.add(n); if (!n.empty) this.make(n, r, p);
    }).catch(e => { if (e?.name === 'AbortError') { done(); return; } done(); this.failed++; n.empty = true; n.res = { y: 0, r: 0, top: 0, at: [], n: 0, ms: 0 }; this.all.add(n); console.error('城市区块', n.t.def.id, n.lv, n.i, n.j, e); });
  }
  /** 建网格。数据已经全在显卡上 */
  private make(n: Node, r: ChunkRes, p: Packed) {
    const g = new THREE.Group(), S = SIZE[n.lv], far = LOD[n.lv] < 1, ball = new THREE.Sphere(new THREE.Vector3(), r.r);
    const fit = (m: THREE.Mesh, q: Shell) => { m.scale.set(q.sx, q.sy, q.sx); m.updateMatrix(); m.matrixAutoUpdate = false; }, shadow = <T extends THREE.Mesh>(c: T): T => { c.layers.set(2); c.castShadow = true; g.add(c); return c; };
    const add = (e: THREE.BufferGeometry, q: Geo, leaf: boolean) => {
      const m = new THREE.Mesh(e, this.mat.get(1, leaf ? 'leaf' : far ? 'far' : 'solid')); m.onBeforeRender = (_r, _s, _c, G, mat) => { const p = m.userData.part as Part | undefined, main = mat === m.material; if (p) G.setDrawRange(0, main ? p.end : p.big) /* 深度预绘只画大的三角形 */; if (main) this.drawn += Math.min(G.drawRange.count, G.index!.count) / 3; };
      m.receiveShadow = true; m.castShadow = leaf; if (!leaf) m.userData.noShadow = true; fit(m, q); g.add(m); return m;
    };
    if (p.geo) { const q = r.geo!; n.mesh = add(p.geo, q, false); n.res!.part = q.part; if (q.part) n.mesh.userData.part = { big: q.part[0], end: q.part[PART.length] } satisfies Part; fit(n.shade = shadow(new THREE.Mesh(p.shade ?? p.geo, CAST)), r.sh ?? q); if (q.part && !p.shade) { const e = q.part; n.shade.onBeforeRender = (_r, _s, c, G) => { const t = (c as THREE.OrthographicCamera).right / 1024, a = t * t * .6; let i: number = PART.length; while (i && PART[i - 1] < a) i--; G.setDrawRange(0, e[i]); }; /* 阴影图一格有多大，就把比它小的三角形整档略过：远处几级能省七八成 */ } }
    if (p.leaf) n.leaf = add(p.leaf, r.leaf!, true);
    if (p.tex) {
      const N = r.box!.n, t = n.boxTex = p.tex; n.boxMat = this.mat.box(t); const m = n.box = new BoxMesh(t, N, ball, n.boxMat.m, k => { this.drawn += k; }); m.receiveShadow = true; m.userData.noShadow = true; g.add(m); n.boxShade = shadow(new BoxMesh(t, N, ball));
    }
    if (p.lamps) { const m = n.lamps = new THREE.Points(p.lamps, this.lampMat); m.renderOrder = 10; m.castShadow = false; m.userData.noShadow = true; m.visible = false; g.add(m); }
    if (r.lights) n.lights = this.w.lights(r.lights, n.t.def.siteKey, (n.i + .5) * S, r.y, (n.j + .5) * S);
    n.mount = this.w.mount(g, n.t.def.siteKey, (n.i + .5) * S, r.y, (n.j + .5) * S, { radius: r.r, castShadow: true, minPx: 2 }); n.mount.visible = false;
    n.bytes = p.bytes; this.bytes += n.bytes; if (r.box) n.res!.cutBox = r.box.cut; r.geo = r.leaf = r.sh = r.lamps = r.lights = r.box = undefined;
  }
  private drop(n: Node) {
    n.lights?.dispose(); n.lights = undefined; n.mount?.dispose(); for (const m of [n.shade, n.mesh, n.leaf, n.lamps]) m?.geometry.dispose(); n.boxTex?.dispose(); if (n.boxMat) this.mat.back(n.boxMat); n.mount = n.mesh = n.leaf = n.shade = n.lamps = n.box = n.boxShade = n.boxTex = n.boxMat = undefined;
    n.res = undefined; n.f = 0; n.on = false; this.bytes -= n.bytes; n.bytes = 0; this.all.delete(n);
  }

  // ───────── 选级 ─────────
  /** 定每块该用哪一级、登记加载；返回这一块现在能不能画满 */
  private plan(n: Node, cx: number, cy: number, cz: number): boolean {
    n.seen = this.frame; const S = SIZE[n.lv], x0 = n.i * S, z0 = n.j * S, dx = Math.max(x0 - cx, cx - x0 - S, 0), dz = Math.max(z0 - cz, cz - z0 - S, 0), dy = Math.max(0, cy - (n.res ? n.res.y + Math.max(n.res.top * .6, n.res.hi ?? 0) : n.t.y)); n.d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    n.sub = n.lv < LAST && n.d < NEAR[n.lv] * this.gov.q * (n.sub ? 1.12 : 1);
    if (n.sub) { n.kids ??= Array.from({ length: 4 }, (_, k) => mk(n.t, n.lv + 1, n.i * 2 + k % 2, n.j * 2 + (k >> 1))); let ok = true; for (const k of n.kids) if (!this.plan(k, cx, cy, cz)) ok = false; n.full = ok; if (ok) return true; if (HOLD.includes(n.lv)) this.load(n); return !!n.res; }
    this.load(n); return !!n.res;
  }
  private apply(n: Node) {
    if (n.sub && n.full) { this.show(n, false, true); for (const k of n.kids!) this.apply(k); return; } if (!n.res) return; // 没有可替换的，先留着正在画的
    const back = this.lit(n); this.show(n, true, back); this.hide(n);
  }
  private lit(n: Node): boolean { return n.kids?.some(k => k.f > 0 || this.lit(k)) ?? false; }
  private show(n: Node, on: boolean, out: boolean) { if (n.on !== on) { n.on = on; n.out = out; } }
  private hide(n: Node) { for (const k of n.kids ?? []) { if (k.on) this.show(k, false, false); this.hide(k); } }

  /** 一个场地这一帧的事：看得见就选级，看不见一会儿就丢掉 */
  private look(t: Field, dt: number): void {
    const w = this.w, c = w.camera, f = w.site(t.def.siteKey), p = f.toLocal(c.pos), [x0, z0, x1, z1] = t.def.bounds; t.d = Number.isNaN(p[0]) ? Infinity : Math.hypot(Math.max(x0 - p[0], p[0] - x1, 0), p[1], Math.max(z0 - p[2], p[2] - z1, 0));
    if (t.d > t.see) { if (!t.roots.length) return; t.idle += dt; for (const r of t.roots) { r.sub = false; if (r.on) this.show(r, false, false); this.hide(r); } if (t.d === Infinity) for (const n of this.all) if (n.t === t && n.mount) n.mount.visible = false; if (t.idle > REST) this.close(t); return; }
    t.idle = 0; if (!t.roots.length) { t.y = w.groundAt(t.def.siteKey, (x0 + x1) / 2, (z0 + z1) / 2) + 60; for (let i = Math.floor(x0 / SIZE[0]); i * SIZE[0] < x1; i++) for (let j = Math.floor(z0 / SIZE[0]); j * SIZE[0] < z1; j++) t.roots.push(mk(t, 0, i, j)); }
    // 相机在切平面上的位置会随高度外移，换算成脚下的地面坐标
    const F = c.forward, q = f.toLocal([c.pos[0] + F[0] * 999, c.pos[1] + F[1] * 999, c.pos[2] + F[2] * 999]); t.view = [(q[0] - p[0]) / 999, (q[1] - p[1]) / 999, (q[2] - p[2]) / 999];
    if (this.frame % 12 === 0 || Math.hypot(p[0] - t.hp[0], p[1] - t.hp[1], p[2] - t.hp[2]) > .4) { t.hp = [p[0], p[1], p[2]]; t.hz.begin(p[0], p[1], p[2]); if (!this.bare /* 前面的楼被剖掉时，后面的都看得见 */) for (const n of this.all) if (n.t === t && n.on && n.d < 2800 && n.res?.occ && n.f >= 1) t.hz.add(n.res.occ); }
    t.rg.step(p, t.def.bounds, Math.hypot(Math.max(x0 - p[0], p[0] - x1, 0), Math.max(z0 - p[2], p[2] - z1, 0)), (x, z) => w.groundAt(t.def.siteKey, x, z));
    for (const r of t.roots) { const S = SIZE[0], d = Math.hypot(Math.max(r.i * S - p[0], p[0] - (r.i + 1) * S, 0), p[1], Math.max(r.j * S - p[2], p[2] - (r.j + 1) * S, 0)); if (d > t.see) { r.sub = false; if (r.on) this.show(r, false, false); this.hide(r); } else { this.plan(r, p[0], p[1], p[2]); this.apply(r); } }
  }
  /** 把一个场地的区块全部丢掉，包括正在算的 */
  private close(t: Field) { for (const n of [...this.all]) if (n.t === t) this.drop(n); const stop = (n: Node) => { n.ac?.abort(); n.ac = undefined; n.kids?.forEach(stop); }; t.roots.forEach(stop); t.roots = []; }

  /** 每个 Worker 都要自己排一遍城市布局，大的一处要两三秒。镜头还没到就趁空闲排好，一次只占两个 Worker */
  private prep = { id: '', left: [] as number[][], run: [] as boolean[], box: [] as [string, number, number, number, number][] };
  private ahead(t: Field) {
    const J = this.w.jobs, n = J.size ?? 0, q = this.prep; if (!n || this.frame < 120) return; if (q.id !== t.def.id) { q.id = t.def.id; q.left = Array.from({ length: n }, () => [-1]); q.run = Array.from({ length: n }, () => false); q.box = []; }
    if (q.run.filter(Boolean).length > 1) return; const k = q.left.findIndex((l, i) => l.length && !q.run[i]); if (k < 0) return; const l = q.left[k], [x, , z] = t.hp, far = (i: number) => { const b = q.box[i]; return b ? Math.hypot(Math.max(b[1] - x, x - b[3], 0), Math.max(b[2] - z, z - b[4], 0)) - (b[3] - b[1]) : 0; };
    const i = l.splice(l.reduce((a, _, j) => far(l[j]) < far(l[a]) ? j : a, 0), 1)[0], id = q.id; q.run[k] = true;
    void J.run<[string, number, number, number, number][] | 0>('scenes:plan', { site: id, i, ch: this.w.chapter }, { priority: k < 2 ? 1 : -1, only: k }).then(r => { if (q.id !== id) return; if (r) { q.box = r; l.push(...r.keys()); } }).catch(e => console.warn('提前排布局', id, i, e)).finally(() => { if (q.id === id) q.run[k] = false; });
  }
  update(dt: number) {
    const w = this.w, c = w.camera; this.frame++; for (const t of this.fields) this.look(t, dt); const t = this.fields.reduce((a, b) => b.d < a.d ? b : a); this.mat.near(this.frame > 240 ? Math.min(t.d, 1e6) : t.d); this.ahead(t.d > 6e5 ? this.fields[0] : t); /* 停在高空时先备好清泉市：故事大半在那里，多半接着就要飞过去 */ if (t.d === Infinity) return;
    const f = w.site(t.def.siteKey), U = f.dir(t.hp[0], t.hp[2]), F = c.forward;
    const s = w.sun, /* 深水里白天也是黑的，窗户按夜里来画 */ day = Math.max(0, Math.min(c.alt < 0 ? 1 - w.night : 1, ((U[0] * s[0] + U[1] * s[1] + U[2] * s[2]) + .12) / .34)), V = c.up, R = [F[1] * V[2] - F[2] * V[1], F[2] * V[0] - F[0] * V[2], F[0] * V[1] - F[1] * V[0]]; this.sv.set(R[0] * s[0] + R[1] * s[1] + R[2] * s[2], V[0] * s[0] + V[1] * s[1] + V[2] * s[2], -(F[0] * s[0] + F[1] * s[1] + F[2] * s[2])); this.mat.update(day, this.sv, w.time);
    const k = c.viewH / 2 / Math.tan(c.fovY / 2); this.tris = 0; this.calls = 0; this.lt.fill(0); if (this.drawn) this.shown = this.drawn; this.gov.step(this.drawn, this.share); this.drawn = 0; this.lampMat.uniforms.uPx.value = 1 / k; this.lampMat.uniforms.uOn.value = w.night;
    for (const n of this.all) { if (n.on ? n.f < 1 : n.f > 0) n.f = this.mat.ready || !n.on ? Math.max(0, Math.min(1, n.f + dt / FADE * (n.on ? 1 : -1))) : n.f; if (!n.mount) continue; const vis = n.f > 0 && this.mat.ready; n.mount.visible = vis; if (n.lights) n.lights.on = vis && n.on; if (vis) this.pose(n, k); }
    if (this.frame % 60 === 0) for (const t of this.fields) for (const r of t.roots) this.prune(r);
    if (this.frame % 20 === 0) { let spare = 0; const idle: Node[] = []; for (const n of this.all) if (n.f <= 0 && !n.on) { spare += n.bytes; if (n.used < this.frame - 30 && n.lv) idle.push(n); } if (spare > SPARE) for (const n of idle.sort((a, b) => a.used - b.used)) { spare -= n.bytes; this.drop(n); if (spare < SPARE * .9) break; } }
    if (this.want.length) { if (this.flight < FLIGHT) for (const [n, r] of this.want.map(n => [n, this.rank(n)] as const).sort((a, b) => b[1] - a[1])) { if (this.flight >= FLIGHT) break; this.start(n, r); } this.want.length = 0; }
  }
  /** 正在画的一块：换淡入材质，按距离截断，被近楼完全挡住的不画。k 是一米外一米对应的像素数 */
  private pose(n: Node, k: number) {
    const v = n.f >= 1 ? 1 : n.out ? -(1 - n.f) || -1e-3 : n.f, S = SIZE[n.lv], far = LOD[n.lv] < 1, Y = n.d > 450 ? Math.max(n.t.hz.below(n.i * S, n.j * S, S), n.t.rg.below(n.i * S, n.j * S, S)) - n.res!.y - 14 : -Infinity, hid = n.res!.top < Y || this.off(n), px = n.d / k / (this.gov.q * this.gov.q), cast = (n.on || n.f > .5) && !n.t.def.sunk;
    const upto = (cut: [number, number][], h: number) => { let e = 0; for (const [q, i] of cut) { if (q < h) return i; e = i; } return e; };
    if (n.mesh) { n.mesh.material = this.mat.get(v, far ? 'far' : 'solid'); let e = 1; if (n.res!.cut) { e = upto(n.res!.cut, Math.max((n.lv === 1 ? 5.5 : 2) * px, Y)); n.mesh.geometry.setDrawRange(0, e); } const p = n.res!.part; if (p) { const tiny = (n.d / k) ** 2; let i: number = PART.length; while (i && PART[i - 1] < tiny) i--; (n.mesh.userData.part as Part).end = p[i]; n.mesh.geometry.setDrawRange(0, p[i]); } /* 占不到一个像素的三角形整档不画，它们只会带来闪烁 */ n.mesh.visible = e > 0 && !hid; }
    // 方块矮于半个像素就不画；影子只给高过一个像素的
    if (n.box) { const m = n.box, c = n.res!.cutBox!; CityMaterial.fade(n.boxMat!, v); m.count = upto(c, Math.max(.5 * px, Y)); m.visible = m.count > 0 && !hid; const s = n.boxShade!; s.count = upto(c, px); s.visible = cast && s.count > 0; }
    if (n.leaf) { n.leaf.material = this.mat.get(v, 'leaf'); n.leaf.visible = !hid; } if (n.shade) n.shade.visible = cast; if (n.lamps) n.lamps.visible = n.on && this.w.night > .02;
    if (!n.mount!.object.visible) return; for (const m of [n.mesh, n.leaf, n.box]) if (m?.visible) { const t = m === n.box ? n.box!.count * 10 : Math.min(m.geometry.drawRange.count, m.geometry.index!.count) / 3; this.calls++; this.tris += t; this.lt[n.lv] += t; }
  }
  /** 整块都在画面某一条边之外。引擎按包围球裁，几公里宽的远区块在画面外也会被画出来 */
  private off(n: Node): boolean {
    if (n.t.def.sunk && (this.w.camera.alt > 2 || n.d > 1600)) return true; if (n.d < 4000) return false; const c = this.w.camera, F = c.forward, U = c.up, X = F[1] * U[2] - F[2] * U[1], Y = F[2] * U[0] - F[0] * U[2], Z = F[0] * U[1] - F[1] * U[0], S = SIZE[n.lv], f = this.w.site(n.t.def.siteKey), v = Math.tan(c.fovY / 2) * 1.004, h = v * c.viewW / c.viewH; let m = 15;
    for (let i = 0; i < 8 && m; i++) { const p = f.toWorld((n.i + (i & 1)) * S, i & 4 ? n.res!.top + 30 : n.res!.y - 200, (n.j + (i >> 1 & 1)) * S), x = p[0] - c.pos[0], y = p[1] - c.pos[1], z = p[2] - c.pos[2], d = x * F[0] + y * F[1] + z * F[2], a = x * X + y * Y + z * Z, b = x * U[0] + y * U[1] + z * U[2]; m &= (a > d * h ? 1 : 0) | (a < -d * h ? 2 : 0) | (b > d * v ? 4 : 0) | (b < -d * v ? 8 : 0); }
    return m !== 0;
  }
  private prune(n: Node) { if (!n.kids) return; for (const k of n.kids) { this.prune(k); if (k.ac && this.frame - k.seen > 20) { k.ac.abort(); k.ac = undefined; } } if (n.kids.every(k => !k.kids && !k.ac && !k.res && k.f <= 0 && this.frame - k.seen > 60)) n.kids = undefined; }
  /** 见 WorldModule.trim。把细的子块收掉，换回盖着同一片地的粗块，所以回来时不会有空白。从远到近收，近处的细节留到最后 */
  trim(level: 0 | 1 | 2) {
    if (!level) return; const stop = (n: Node) => { n.ac?.abort(); n.ac = undefined; n.kids?.forEach(stop); }; this.want.length = 0; const backs: Node[] = [], cap = KEEP[level];
    const under = (n: Node): boolean => n.kids?.some(k => k.on || under(k)) ?? false, find = (n: Node) => { if (n.res && under(n)) backs.push(n); n.kids?.forEach(find); }; for (const t of this.fields) for (const r of t.roots) { stop(r); find(r); }
    // 能顶替的粗块先记着，其余没在画的先丢
    const hold = new Set(backs); for (const n of [...this.all]) if (!n.on && n.lv && !hold.has(n)) this.drop(n);
    const fold = (n: Node) => { for (const k of n.kids ?? []) { if (k.res) this.drop(k); k.f = 0; k.on = false; fold(k); } };
    for (const n of backs.sort((a, b) => b.d - a.d || b.lv - a.lv)) { if (this.bytes <= cap) break; if (!under(n)) continue; fold(n); n.on = true; n.out = false; n.f = 1; }
    for (const n of hold) if (!n.on && n.lv && level > 1) this.drop(n);
  }
  setChapter(ch: number) { for (const n of this.all) if (n.res && n.res.at.some(c => (n.ch < c) !== (ch < c))) { n.stale = true; n.ac?.abort(); n.ac = undefined; } else if (n.res) n.ch = ch; }
  /** 几何占用（MB）：mb 总量，vram 已在显卡里，script 还在脚本里等上传，spare 没在画的；blocks、shown、trisByLevel 按级列出 */
  stats() {
    const g = [...this.genMs].sort((a, b) => a - b), lv = SIZE.map(() => 0), all = SIZE.map(() => 0), M = (v: number) => Math.round(v / 1e6); let spare = 0; for (const n of this.all) { if (n.bytes) all[n.lv]++; if (n.f > 0 && !n.empty) lv[n.lv]++; if (n.f <= 0 && !n.on) spare += n.bytes; }
    return { site: this.fields.filter(t => t.roots.length).map(t => t.def.id).join('/'), chunks: this.all.size, mb: M(this.bytes), spare: M(spare), flight: this.flight, blocks: all.join('/'), shown: lv.join('/'), trisByLevel: this.lt.map(t => Math.round(t / 1000)).join('/'), calls: this.calls, drawn: Math.round(this.shown), quality: +this.gov.q.toFixed(2), tris: Math.round(this.tris), gen50: Math.round(g[g.length >> 1] ?? 0), genMax: Math.round(g[g.length - 1] ?? 0), tex: this.mat.loaded, compile: this.mat.compileMs, failed: this.failed };
  }
  dispose() { this.w.renderer.domElement.removeEventListener('webglcontextrestored', this.restore); this.quit(); for (const n of [...this.all]) this.drop(n); this.lampMat.dispose(); this.mat.dispose(); }
}
