// 行省边界线、势力颜色、沿地表铺开的大字。各用一次绘制调用，坐标按相机位置在着色器里相减。
import * as THREE from 'three';
import type { World } from '../../contracts/world.ts';
import { R, llToDir, type V3 } from '../shared/geo.ts';
import { OVER, OVER_GLSL } from '../shared/overlay.ts';
import { META, PLACES, SPLIT, byId, factionAt, holder, nameIn, ownerOf, provinceOf, told, unsaid } from './data.ts';
import { polygons, spot, spotLL, states } from './places.ts';
import type { BorderReq, BorderRes } from './tasks.ts';

const camU = { value: new THREE.Vector3() }, hU = { value: 1 };
const split = /* glsl */`uniform vec3 uCam;vec3 rel(vec3 p){return p-uCam;}`;
/** 屏幕上等宽的细线。side 的正负是左右两边，大小是线型：1 省界、2 州界、3 每 30° 经纬线、4 每 10° 经纬线 */
const ribbon = (a: { value: number }) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { uCam: camU, uH: hU, a, ...OVER }, vertexShader: `${split}attribute vec3 tan;attribute float side;uniform float uH;varying float s,z,f;flat varying float k;void main(){vec3 p=rel(position);k=abs(side);s=sign(side);vec4 c=projectionMatrix*viewMatrix*vec4(p,1.),d=projectionMatrix*viewMatrix*vec4(p+tan*length(p)*.002,1.);vec2 asp=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.),t=normalize((d.xy/d.w-c.xy/c.w)*asp+1e-9);c.xy+=vec2(-t.y,t.x)/asp*s*5./uH*c.w;z=c.w;f=smoothstep(.04,.3,-dot(normalize(position),normalize(p)));gl_Position=c;}`, fragmentShader: `${OVER_GLSL}varying float s,z,f;flat varying float k;uniform float a;void main(){float d=abs(s)*2.5,w=k<1.5?.62:k<2.5?.5:.32,e=1.-smoothstep(w-.35,w+.65,d),g=k<2.5?1.-smoothstep(.4,2.5,d):0.,q=k<1.5?.86:k<2.5?.72:k<3.5?.26:.12;float o=a*f*seen(z*.996);gl_FragColor=vec4(mix(vec3(.03),vec3(.95,.93,.89),e),o*max(e*q,g*.24));if(gl_FragColor.a<.004)discard;}` });
export class Borders {
  readonly group = new THREE.Group(); lines?: THREE.Mesh; fill?: THREE.Mesh; showLines = true; showFill = false; showGrid = true; net?: THREE.Mesh; /** 经纬网当前透明度 */ get grid() { return this.ga.value; } private ga = { value: 0 };
  private a = { value: 0 }; private fa = { value: 0 }; private res?: BorderRes; private seeds: string[] = []; private tex?: THREE.DataTexture; private texCh = NaN; private w!: World;
  readonly info = { points: 0, ms: 0 };
  async init(w: World) {
    this.w = w; w.overlay.add(this.group); const t = performance.now(), S: number[] = [], pi = (id?: string) => id ? META.provinces.indexOf(id) : -1, zhous = states().map(z => z.id);
    const zhouOf = (id: string) => { for (let c: string | undefined = id, n = 0; c && n < 9; c = byId.get(c)?.parent, n++) { const z = zhous.indexOf(c); if (z >= 0) return z; } return -1; };
    for (const p of PLACES) { const pr = pi(provinceOf(p.id)); if (pr < 0 || p.same || p.kind === 'virtual' || p.kind === 'ship') continue; const s = spot(p.id, 630); if (!s || s.how === 'parent') continue; const l = spotLL(s), d = llToDir(l.lon, l.lat), self = META.provinces[pr] === p.id; S.push(...d, self ? (META.areas[p.id]?.[0] ?? 0) * 420 : 0, pr, zhouOf(p.id)); this.seeds.push(p.id); }
    const lo = await w.assets.bytes('assets/earth/height_lo.bin'); const seeds = new Float64Array(S);
    let a = 180, b = -180, c = 90, e = -90; for (const id of this.seeds) { const l = spotLL(spot(id, 630)!); a = Math.min(a, l.lon); b = Math.max(b, l.lon); c = Math.min(c, l.lat); e = Math.max(e, l.lat); }
    const polys = polygons().map((q, i) => ({ p: q.id && META.provinces.includes(q.id) ? META.provinces.indexOf(q.id) : 100 + i, pts: q.p })); for (const q of polys) for (const [x, y] of q.pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
    const box: BorderReq['box'] = [Math.max(-180, Math.floor(a - 9)), Math.max(-80, Math.floor(c - 8)), Math.min(180, Math.ceil(b + 9)), Math.min(82, Math.ceil(e + 6))];
    this.res = await w.jobs.run<BorderRes>('atlas:borders', { lo, seeds, box, step: .15, reach: 6.5e5, polys, wild: META.provinces.flatMap((id, i) => META.own[id] ? [] : [i]), zones: states().map((z, i) => ({ z: i, in: META.provinces.indexOf(z.in), pts: z.p })) } satisfies BorderReq, { priority: 1, transfer: [lo] });
    this.info.ms = Math.round(performance.now() - t); w.jobs.upload(() => { this.buildLines(); this.buildFill(); this.buildGrid(); });
  }
  private buildLines() {
    const L = this.res!.lines, n = L.length / 4, pos: number[] = [], tan: number[] = [], side: number[] = [], idx: number[] = []; let start = 0;
    for (let i = 0; i < n; i++) { if (!Number.isNaN(L[i * 4])) continue;
      for (let k = start; k < i; k++) { const p = k * 4, a = Math.max(start, k - 1) * 4, b = Math.min(i - 1, k + 1) * 4; let x = L[b] - L[a], y = L[b + 1] - L[a + 1], z = L[b + 2] - L[a + 2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const v = pos.length / 3;
        for (const s of [-1, 1]) { pos.push(L[p], L[p + 1], L[p + 2]); tan.push(x, y, z); side.push(s * L[p + 3]); } if (k < i - 1) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
      start = i + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tan', new THREE.Float32BufferAttribute(tan, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx); this.info.points = pos.length / 6;
    const m = ribbon(this.a);
    this.lines = new THREE.Mesh(g, m); this.lines.frustumCulled = false; this.lines.renderOrder = 20; this.lines.visible = false; this.group.add(this.lines);
  }
  /** 经纬网：每 10° 一条，每 30° 加亮。只在高空出现 */
  private buildGrid() {
    const pos: number[] = [], tan: number[] = [], side: number[] = [], idx: number[] = [], seg = (a: number, b: number, c: number, d: number, m: number) => { const p = llToDir(a, b), q = llToDir(c, d), l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), v = pos.length / 3; for (const e of [p, q]) for (const s of [-1, 1]) { for (const x of e) pos.push(x * (R + 9000)); tan.push((q[0] - p[0]) / l, (q[1] - p[1]) / l, (q[2] - p[2]) / l); side.push(s * m); } idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); };
    for (let lo = -180; lo < 180; lo += 10) for (let la = -80; la < 80; la += 4) seg(lo, la, lo, la + 4, lo % 30 ? 4 : 3); for (let la = -80; la <= 80; la += 10) for (let lo = -180; lo < 180; lo += 3) seg(lo, la, lo + 3, la, la % 30 ? 4 : 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tan', new THREE.Float32BufferAttribute(tan, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx);
    this.net = new THREE.Mesh(g, ribbon(this.ga)); this.net.frustumCulled = false; this.net.renderOrder = 18; this.net.visible = false; this.group.add(this.net);
  }
  private buildFill() {
    const { w, h, box } = this.res!; this.tex = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.colorSpace = THREE.SRGBColorSpace;
    const nx = 120, ny = 96, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const d = llToDir(box[0] + (box[2] - box[0]) * i / nx, box[1] + (box[3] - box[1]) * j / ny); pos.push(d[0] * (R + 400), d[1] * (R + 400), d[2] * (R + 400)); uv.push(i / nx, j / ny); if (i < nx && j < ny) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uCam: camU, a: this.fa, t: { value: this.tex } }, vertexShader: `${split}varying vec2 v;varying float f;void main(){vec3 p=rel(position);v=uv;f=-dot(normalize(position),normalize(p));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying vec2 v;varying float f;uniform float a;uniform sampler2D t;void main(){vec4 c=texture2D(t,v);if(f<.0||c.a<.02)discard;c.rgb=pow(c.rgb,vec3(.4545));float l=dot(c.rgb,vec3(.3,.59,.11));gl_FragColor=vec4(mix(vec3(l),c.rgb,.62),c.a*a*smoothstep(0.,.12,f));}` });
    this.fill = new THREE.Mesh(g, m); this.fill.frustumCulled = false; this.fill.renderOrder = 19; this.fill.visible = false; this.group.add(this.fill);
  }
  private paint(ch: number) {
    const D = this.tex!.image.data as Uint8Array, C = this.res!.cell, col = this.seeds.map(id => { const f = ownerOf(id, ch); return f ? parseInt(factionAt(f, ch).color.slice(1), 16) : -1; });
    for (let i = 0; i < C.length; i++) { const c = C[i] < 0 ? -1 : col[C[i]]; D[i * 4] = c < 0 ? 0 : c >> 16; D[i * 4 + 1] = c < 0 ? 0 : c >> 8 & 255; D[i * 4 + 2] = c < 0 ? 0 : c & 255; D[i * 4 + 3] = c < 0 ? 0 : 112; }
    this.tex!.needsUpdate = true; this.texCh = ch;
  }
  update(w: World, dt: number) {
    const c = w.camera; camU.value.set(c.pos[0], c.pos[1], c.pos[2]); hU.value = c.viewH; const L = c.alt + R, small = Math.max(0, Math.min(1, (c.viewH / 2 / Math.tan(c.fovY / 2) * R / Math.sqrt(Math.max(1, L * L - R * R)) - 45) / 70)), k = Math.min(1, dt * 6), f = Math.max(0, Math.min(1, (c.agl - 6000) / 30000)) * small; // small：地球在屏幕上只剩几十像素时，边界和经纬网都淡出
    this.a.value += ((this.showLines ? f : 0) - this.a.value) * k; this.fa.value += ((this.showFill ? Math.min(1, Math.max(0, (c.agl - 40000) / 160000)) : 0) - this.fa.value) * k;
    this.ga.value += ((this.showGrid ? Math.min(1, Math.max(0, (c.agl - 1.2e6) / 1.6e6)) * small : 0) - this.ga.value) * k; if (this.net) this.net.visible = this.ga.value > .01;
    if (this.lines) this.lines.visible = this.a.value > .01; if (this.fill) { if (this.showFill && this.texCh !== w.chapter) this.paint(w.chapter); this.fill.visible = this.fa.value > .01; }
  }
  /** 归属的规则改了，下一帧重新上色 */ touch() { this.texCh = NaN; }
  /** 有几个势力当时已经在了、书里还没提到 */ hidden(ch: number) { return new Set(this.seeds.filter(id => !ownerOf(id, ch)).map(id => holder(id, ch)).filter(Boolean)).size; }
  /** 某地点所在的势力区域颜色，图例用 */
  legend(ch: number) { return [...new Set(this.seeds.map(id => ownerOf(id, ch)).filter(Boolean) as string[])]; }
}

/** 点到线段的距离 */
function nearest(p: ArrayLike<number>, [a, b]: [V3, V3]) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = Math.min(1, Math.max(0, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (u[0] * u[0] + u[1] * u[1] + u[2] * u[2] || 1))); return Math.hypot(v[0] - u[0] * t, v[1] - u[1] * t, v[2] - u[2] * t); }
/** 最多多少行大字，着色器里的数组也是这么长 */ const MAX = 64;
/** 区域大字：每个字是贴着球面的一小片网格，文字图集共用一张贴图。 */
/** 军团解体以前，几块领地合写一行大字 */ const WHOLE = '军团领地';
export class Areas {
  mesh?: THREE.Mesh; show = true; private list: { id: string; /** 这一章写不写 */ on(ch: number): boolean; span: number; d: V3; h: number; i: number; a: number; /** 这行字的两端 */ e: [V3, V3] }[] = []; private alpha!: { value: Float32Array };
  init(w: World) {
    const ids = [...Object.keys(META.areas).filter(id => spot(id, 630)), WHOLE], cv = document.createElement('canvas'), row = 128; cv.width = 2048; cv.height = Math.ceil(ids.length / 2) * row; const c = cv.getContext('2d')!;
    this.alpha = { value: new Float32Array(MAX) }; const pos: number[] = [], uv: number[] = [], id: number[] = [], idx: number[] = [];
    c.textBaseline = 'middle'; c.lineJoin = 'round';
    const big = PLACES.filter(p => p.kind === 'city' && !p.same && p.n > 25).map(p => ({ n: Math.min(3, p.n / 60), s: spot(p.id, 630) })).filter(b => b.s).map(b => ({ n: b.n, w: b.s!.site.toWorld(b.s!.x, 0, b.s!.z) }));
    ids.slice(0, MAX).forEach((pid, n) => {
      const [span, ang, kind, lo, la] = pid === WHOLE ? [1500, 0, 'land', 15, 50] as const : META.areas[pid], q = byId.get(pid), name = q ? nameIn(q, 1e4).replace(/[（(／/].*$/, '') : '军团领地', l = lo === undefined ? spotLL(spot(pid, 630)!) : { lon: lo, lat: la! }, x0 = (n & 1) * 1024, y0 = (n >> 1) * row; let size = 84; const gap = .42;
      const wide = (s: number) => name.length * s + (name.length - 1) * s * gap; while (wide(size) > 980) size -= 2; const W = wide(size), H = size * 1.5; c.font = `${kind === 'water' ? 'italic 300' : '300'} ${size}px "Noto Sans SC","Microsoft YaHei Light","PingFang SC",sans-serif`;
      [...name].forEach((ch, i) => { const x = x0 + 16 + i * size * (1 + gap); c.shadowColor = 'rgba(8,9,10,.7)'; c.shadowBlur = size * .16; c.fillStyle = '#f2efe8'; c.fillText(ch, x, y0 + row / 2); });
      let sf = w.site(`ll:${l.lon},${l.lat}`);
      // 上下挪一点，避开主要城市的标注
      if (kind === 'land') { let bz = 0, bs = 1e9; for (const o of [0, -.1, .1, -.2, .2, -.28, .28]) { const z0 = o * span * 1e3; let c = Math.abs(o) * 1.2; for (const b of big) { const q = sf.toLocal(b.w); if (Math.abs(q[0]) < span * 500) c += b.n * Math.max(0, 1 - Math.abs(q[2] - z0) / (span * 130)); } if (c < bs) { bs = c; bz = z0; } } if (bz) { const m = sf.toLL(0, bz); sf = w.site(`ll:${m.lon},${m.lat}`); } }
      const d = sf.dir(0, 0), k = span * 1e3 * .82 / W, ca = Math.cos(ang * Math.PI / 180), sa = Math.sin(ang * Math.PI / 180), nx = 32, ny = 5, base = pos.length / 3; let hc = 0;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, a = (u - .5) * W * k, b = (v - .5) * H * k, x = a * ca + b * sa, z = b * ca - a * sa; const h = Math.max(0, w.groundAt(sf.key, x, z)); hc = Math.max(hc, h); const p = sf.toWorld(x, h + 300, z); pos.push(...p); uv.push((x0 + 16 + u * W) / 2048, 1 - (y0 + row / 2 + (v - .5) * H) / cv.height); id.push(n); if (i < nx && j < ny) { const q = base + j * (nx + 1) + i; idx.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } }
      const X = W * k / 2; this.list.push({ id: pid, on: q ? ch => !unsaid(q, ch) : ch => ch >= 1 && ch < SPLIT && told('legion', ch), span: span * 1e3, d, h: hc, i: n, a: 0, e: [sf.toWorld(-X * ca, hc, X * sa), sf.toWorld(X * ca, hc, -X * sa)] });
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('id', new THREE.Float32BufferAttribute(id, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { uCam: camU, t: { value: t }, al: this.alpha }, vertexShader: `${split}attribute float id;uniform float al[${MAX}];varying vec2 v;varying float a;void main(){v=uv;vec3 p=rel(position);float f=-dot(normalize(position),normalize(p));a=al[int(id+.5)]*smoothstep(.02,.2,f);vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);a*=smoothstep(-.8,-.52,q.y/q.w);gl_Position=q;}`, fragmentShader: `varying vec2 v;varying float a;uniform sampler2D t;void main(){vec4 c=texture2D(t,v);if(c.a*a<.004)discard;gl_FragColor=vec4(pow(c.rgb,vec3(.4545)),c.a*a);}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; w.overlay.add(this.mesh);
  }
  update(w: World, dt: number) {
    if (!this.mesh) return; const p = w.camera.pos, F = w.camera.forward, k = Math.min(1, dt * 5), px = w.camera.viewH / 2 / Math.tan(w.camera.fovY / 2); let any = false;
    for (const l of this.list) {
      const r = R + l.h, x = l.d[0] * r - p[0], y = l.d[1] * r - p[1], z = l.d[2] * r - p[2], d = Math.hypot(x, y, z), wpx = l.span / d * px, face = -(x * l.d[0] + y * l.d[1] + z * l.d[2]) / d;
      let t = !this.show || !l.on(w.chapter) || x * F[0] + y * F[1] + z * F[2] < 0 || face < .05 ? 0 : Math.min(1, Math.max(0, (wpx - 52) / 30)) * Math.min(1, Math.max(0, (w.camera.viewW * .95 - wpx) / 400)); t *= .82 * Math.min(1, Math.max(0, (nearest(p, l.e) / d - .3) / .15)); // 镜头凑到一行字的一头时，近处那个字大得只剩几根笔画
      l.a += (t - l.a) * k; if (l.a < .004 && t === 0) l.a = 0; this.alpha.value[l.i] = l.a; if (l.a > .004) any = true;
    }
    this.mesh.visible = any;
  }
  /** 屏幕上正在显示的大字，普通标注避开同名地点 */
  shown(id: string) { return (this.list.find(l => l.id === id)?.a ?? 0) > .05; }
}
