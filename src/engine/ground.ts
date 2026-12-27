// 地面：立方体球面四叉树，全部地块一次实例化绘制。父级没让位之前子级不出现，所以不会有空洞；子级按距离从父级形状渐变过来，不会跳。
import * as THREE from 'three';
import type { Assets, CameraState } from '../../contracts/world.ts';
import { D2R, R, dirToLL, site, type V3 } from '../shared/geo.ts';
import { cropGrid, Terrain, type Fine, type HeightGrid, type Province, PV } from '../shared/terrain.ts';
import { overlays, patches } from '../scenes/ground.ts';
import { baked } from './baked.ts';
import { fallback } from './gate.ts';
import { faceDir, MAP, MAPW, MESH, OVL, P1, P2, warpU } from './cube.ts';
import { toBC1 } from './bc1.ts';
import { canopyTex, layersTex, noiseTex } from './gentex.ts';
import { Pass, TexArray } from './gl.ts';
import { HV, heavenCells, loadHeaven } from '../shared/heaven.ts';
import { AT, FM, farmRow, season } from '../shared/crops.ts';
import { LX, sandsRow } from '../shared/sands.ts';
import { WS, wasteMap } from '../shared/waste.ts';
import { CHI, GROUND_DEPTH_FS, GROUND_FS, GROUND_VS, MATS } from './ground.glsl.ts';
import type { JobPool } from './jobs.ts';
import { spanOf, touches, type FineSet } from './provinces.ts';
import { LU } from './lighting.ts';
import { CASC } from './shadows.ts';
import type { Crops, GridReq, TileReq, TileRes } from './tasks.ts';
import { WATER_FS, waveTex } from './water.ts';

const mod = (a: number, m: number) => (a % m + m) % m;
interface Node { f: number; l: number; x: number; y: number; par?: Node; kids?: Node[]; dir: V3; e1: V3; e2: V3; size: number; hu: number; hv: number; /** 地块半张角的余弦和正弦 */ ca: number; sa: number; sag: number; minH: number; maxH: number; center: V3; rad: number; layer: number; ov: number; water: boolean; /** 整块都在很深的水下，地面完全看不见 */ deep: boolean; /** 粗网格的最大偏差（米） */ err: number; /** 离镜头多远 */ d: number; ac?: AbortController; used: number; shown: number; dirty: boolean; /** 道路贴图被让出去的帧号，0 为没有让出 */ lost: number; pri: number; u0: number; v0: number; du: number; w: [number, number, number, number]; img?: HTMLImageElement }
const STRIDE = 28, SHN = 400;
/** 交给 Worker 的高程数据直接移交，不复制 */ const moved = (c: Crops) => [c.lo, c.hi, ...(c.fine ?? []).flatMap(f => [f.pv, f.tp, f.lk])].flatMap(g => g ? [g.data.buffer as ArrayBuffer] : []);

// 启动时处理底图的三步，见 stack、landOnly
const STACK_FS = Pass.once(`uniform sampler2D a,b;out vec4 o;void main(){ivec2 q=ivec2(gl_FragCoord.xy);o=q.y<${CHI.py - 8}?texelFetch(a,min(q,ivec2(${CHI.w - 1},${CHI.h - 1})),0):texelFetch(b,clamp(q-ivec2(0,${CHI.py}),ivec2(0),ivec2(${CHI.pw - 1},${CHI.ph - 1})),0);o.a=1.;}`),
  LAND_FS = Pass.once('uniform sampler2D s,h;out vec4 o;void main(){vec4 c=texture(s,v);float m=smoothstep(.2,1.5,texture(h,v).r*32767.)*step(c.b,max(c.r,c.g)*1.25+.004);o=vec4(c.rgb*m,m);}'),
  FILL_FS = Pass.once('uniform sampler2D s;out vec4 o;void main(){vec4 c=texture(s,v);float k=c.a;vec3 r=c.rgb;for(int i=1;i<11&&k<.98;i++){vec4 d=textureLod(s,v,float(i)+.5);float w=(1.-k)*smoothstep(0.,.35,d.a);if(d.a>.001){r+=d.rgb/d.a*w;k+=w;}}o=vec4(r/max(k,.001),1.);}');
export class Ground {
  /** 已经读进来的各省精细高程，由 Provinces 增减 */ fine: FineSet[] = []; /** 正在读的省：碰到它们的细地块先不生成，免得先出一版粗的再跳一下 */ pending: () => readonly Province[] = () => [];
  readonly group = new THREE.Group(); readonly mesh: THREE.Mesh; /** 粗网格画的地块 */ readonly meshH: THREE.Mesh; readonly water: THREE.Mesh; readonly waterH: THREE.Mesh; readonly mat: THREE.ShaderMaterial; readonly uniforms: Record<string, THREE.IUniform>;
  /** 细分系数：镜头离地块小于 K 倍边长就细分。画质档位和分辨率会调它。 */ K = 2.1; maxLevel = 18;
  readonly stat = { tiles: 0, drawn: 0, inflight: 0, wanted: 0, overlays: 0, bytes: 0, /** 这一帧用到的地块，含上级和视野外预备的 */ used: 0, /** 为了放得下而降低的精度，1 为没有降低 */ fit: 1 };
  private roots: Node[]; private live = new Set<Node>(); private free: number[] = []; private freeOv: number[] = []; private frame = 0; private now = 0; private inflight = 0; private want: Node[] = [];
  private pos: TexArray; private ta: TexArray; private tb: TexArray; private ov?: TexArray; private noOv: THREE.Texture; /** 道路贴图层上限，按画质定；实际层数按需增长 */ ovMax = 160; private ovIdle = 0; private geo: THREE.InstancedBufferGeometry; private wgeo: THREE.InstancedBufferGeometry; private ibuf: THREE.InstancedInterleavedBuffer; private wbuf: THREE.InstancedInterleavedBuffer; private inst: Float32Array; private winst: Float32Array; private hgeo: THREE.InstancedBufferGeometry; private whgeo: THREE.InstancedBufferGeometry; private hbuf: THREE.InstancedInterleavedBuffer; private whbuf: THREE.InstancedInterleavedBuffer; private hinst: Float32Array; private whinst: Float32Array; /** 一弧度多少像素，按 1080 线算 */ private ppr = 1300;
  private top!: { a: Float32Array; b: THREE.InstancedInterleavedBuffer; g: THREE.InstancedBufferGeometry; m: THREE.Mesh };
  private cutMats: THREE.ShaderMaterial[] = []; private plain: THREE.ShaderMaterial[] = []; private sh: { a: Float32Array; b: THREE.InstancedInterleavedBuffer; g: THREE.InstancedBufferGeometry; m: THREE.Mesh }[]; private all: Node[] = []; private p: V3 = [0, 0, 0];
  private planes = new Float64Array(16); private list: Node[] = [];
  constructor(private r: THREE.WebGLRenderer, private pool: JobPool, readonly terrain: Terrain, private lo: HeightGrid[], private hi: HeightGrid[] | undefined, readonly layers = 1024) {
    const gl = r.getContext() as WebGL2RenderingContext;
    this.pos = new TexArray(r, { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, w: MESH + 1, layers, filter: 'nearest', bytes: 16 });
    this.ta = new TexArray(r, { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, w: MAPW, layers, filter: 'linear', bytes: 8 });
    this.tb = new TexArray(r, { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, w: MAPW, layers, filter: 'linear', bytes: 4 });
    this.sumBytes(); for (let i = layers - 1; i >= 0; i--) this.free.push(i);
    const noOv = new TexArray(r, { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, w: 1, layers: 1, filter: 'nearest', bytes: 4 }).tex; this.noOv = noOv;
    // 网格：外圈一层是裙边，盖住加载过程中相邻层级的缝
    const W = MESH + 3, g = new Float32Array(W * W * 3), idx = new Uint16Array((W - 1) ** 2 * 6), c = (i: number) => Math.max(0, Math.min(MESH, i - 1)); for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k += 3) { g[k] = c(i); g[k + 1] = c(j); g[k + 2] = i === 0 || j === 0 || i === W - 1 || j === W - 1 ? 1 : 0; }
    for (let j = 0, k = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + W; idx[k++] = a + 1; idx[k++] = a + W + 1; idx[k++] = a + W; }
    // 远级阴影用隔一个点的粗网格，三角形降到四分之一
    const hk = [0, ...Array.from({ length: MESH / 2 + 1 }, (_, i) => 1 + i * 2), W - 1], hw = hk.length, hx = new Uint16Array((hw - 1) ** 2 * 6); for (let j = 0, k = 0; j < hw - 1; j++) for (let i = 0; i < hw - 1; i++) { const a = hk[j] * W + hk[i], b = hk[j] * W + hk[i + 1], c = hk[j + 1] * W + hk[i], d = hk[j + 1] * W + hk[i + 1]; hx[k++] = a; hx[k++] = b; hx[k++] = c; hx[k++] = b; hx[k++] = d; hx[k++] = c; }
    const ga = new THREE.BufferAttribute(g, 3), gh = new THREE.BufferAttribute(g.map((v, i) => i % 3 === 2 ? v + 2 : v), 3), ib = new THREE.BufferAttribute(hx, 1), ia = new THREE.BufferAttribute(idx, 1), build = (inst: Float32Array, half = false, flag = half) => { const q = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(inst, STRIDE, 1); b.setUsage(THREE.DynamicDrawUsage); q.setIndex(half ? ib : ia); q.setAttribute('g', flag ? gh : ga); 'ABCDEFG'.split('').forEach((n, i) => q.setAttribute('i' + n, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); q.instanceCount = 0; return [q, b] as const; };
    this.inst = new Float32Array(layers * STRIDE); this.winst = new Float32Array(layers * STRIDE); [this.geo, this.ibuf] = build(this.inst); [this.wgeo, this.wbuf] = build(this.winst); this.hinst = new Float32Array(layers * STRIDE); this.whinst = new Float32Array(layers * STRIDE); [this.hgeo, this.hbuf] = build(this.hinst, true, false); [this.whgeo, this.whbuf] = build(this.whinst, true, false);
    const h = this.hi?.[0]; const u: Record<string, THREE.IUniform> = this.uniforms = { ...LU, tPos: { value: this.pos.tex }, tA: { value: this.ta.tex }, tB: { value: this.tb.tex }, tOv: { value: noOv }, tN: { value: noiseTex(r) }, tWav: { value: waveTex(r) }, tCan: { value: canopyTex(r) }, tGen: { value: layersTex(r) }, tCLo: { value: null }, tCHi: { value: null }, tMA: { value: noOv }, tMN: { value: noOv }, uMatOn: { value: 0 }, /** 立体的树画到多远（0 为没画）、淡入程度 */ uVeg: { value: new THREE.Vector2() }, /** 1 表示遮蔽和粗糙度在法线数组的后半部分（预先压缩的贴图） */ uMatS: { value: 0 }, uAvg: { value: MATS.map(() => new THREE.Vector4(.2, .2, .2, 2)) }, uHasHi: { value: h ? 1 : 0 }, uHiB: { value: h ? new THREE.Vector4(h.lon0, h.lat0, h.lon1, h.lat1).multiplyScalar(D2R) : new THREE.Vector4(0, 0, 1, 1) }, uPvB: { value: new THREE.Vector4(PV.lon0, PV.lat0, PV.lon1, PV.lat1).multiplyScalar(D2R) }, uHS: { value: 32767 }, tHv: { value: this.hvT }, uHvB: { value: new THREE.Vector4(HV.lon0, HV.lat0, HV.lon1, HV.lat1).multiplyScalar(D2R) }, /** 锦川的田：开垦到第几批、稻子黄了几成、翻过或收割过的几成 */ uFm: { value: new THREE.Vector4(-1, 0, 0, 0) } };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, uniforms: u }); this.mesh = new THREE.Mesh(this.geo, this.mat); this.meshH = new THREE.Mesh(this.hgeo, this.mat);
    const wm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GROUND_VS, fragmentShader: WATER_FS, uniforms: u, defines: { WATER: 1 }, transparent: true, depthWrite: true }); this.water = new THREE.Mesh(this.wgeo, wm); this.waterH = new THREE.Mesh(this.whgeo, wm); this.water.renderOrder = this.waterH.renderOrder = 5;
    const dm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GROUND_VS, fragmentShader: GROUND_DEPTH_FS, uniforms: u, defines: { SHADOW: 1 }, colorWrite: false, side: THREE.DoubleSide }); dm.allowOverride = false; this.sh = Array.from({ length: CASC }, (_, i) => { const a = new Float32Array(SHN * STRIDE), [g, b] = build(a, i > 0), m = new THREE.Mesh(g, dm); m.frustumCulled = false; m.matrixAutoUpdate = false; m.layers.set(2); return { a, b, g, m }; });
    { const a = new Float32Array(SHN * STRIDE), [g, b] = build(a), v = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, uniforms: { ...u, uVU: { value: new THREE.Vector4() } }, defines: { VEGMAP: 1 }, depthTest: false, depthWrite: false }), m = new THREE.Mesh(g, v); m.frustumCulled = false; m.matrixAutoUpdate = false; this.top = { a, b, g, m }; }
    this.plain = [this.mat, wm, dm]; this.cutMats = this.plain.map(m => { const own = m.uniforms; m.uniforms = {}; /* 参数共用同一份，不复制贴图 */ const c = m.clone(); m.uniforms = own; c.uniforms = u; c.defines = { ...m.defines, CUT: 1 }; c.allowOverride = m.allowOverride; fallback.set(c, m); return c; });
    for (const m of [this.mesh, this.meshH, this.water, this.waterH]) { m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); }
    this.roots = [0, 1, 2, 3, 4, 5].map(f => this.mk(f, 0, 0, 0));
  }
  /** 载入底图、高程贴图和实拍材质。底图先到就先显示，材质陆续补上。 */
  async load(assets: Assets) {
    void loadHeaven(); const u = this.uniforms, r = this.r, gl = r.getContext() as WebGL2RenderingContext, norm = gl.getExtension('EXT_texture_norm16');
    const hTex = (m: HeightGrid[], wrap: boolean) => { const t = gl.createTexture()!; r.state.bindTexture(gl.TEXTURE_2D, t as any); (r.state as any).pixelStorei(gl.UNPACK_ALIGNMENT, 2); (r.state as any).pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texStorage2D(gl.TEXTURE_2D, m.length, norm ? norm.R16_SNORM_EXT : gl.R16F, m[0].w, m[0].h);
      m.forEach((g, i) => { if (norm) gl.texSubImage2D(gl.TEXTURE_2D, i, 0, 0, g.w, g.h, gl.RED, gl.SHORT, g.data); else { const f = new Float32Array(g.data.length); for (let k = 0; k < f.length; k++) f[k] = g.data[k] / 32767; gl.texSubImage2D(gl.TEXTURE_2D, i, 0, 0, g.w, g.h, gl.RED, gl.FLOAT, f); } });
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return new THREE.ExternalTexture(t as any); };
    // 高程贴图只用来区分海陆，处理完底图就释放
    const using_ = async <T>(h: THREE.ExternalTexture, f: (h: THREE.Texture) => Promise<T>) => { const o = await f(h); gl.deleteTexture(h.sourceTexture as any); h.dispose(); return o; };
    const img = async (n: string, wrap: boolean) => { const src = new THREE.Texture(await assets.image(n)); src.flipY = false; src.colorSpace = THREE.SRGBColorSpace; src.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; src.generateMipmaps = false; src.minFilter = THREE.LinearFilter; src.needsUpdate = true; return src; };
    const col = async (n: string, wrap: boolean, h: THREE.Texture, pv?: string) => { const src = await img(n, wrap), im = src.image as ImageBitmap; let t = this.landOnly(src, h, im.width, im.height, wrap); src.dispose(); im.close(); if (pv) { const q = await img(pv, false); t = this.stack(t, q); q.dispose(); (q.image as ImageBitmap).close(); } return toBC1(r, t); };
    u.tCLo.value = await using_(hTex(this.lo, true), h => col('assets/earth/color_lo.webp', true, h)); u.tCHi.value = this.hi ? await using_(hTex(this.hi, false), h => col('assets/earth/color_hi.webp', false, h, 'assets/earth/color_pv.webp')) : u.tCLo.value;
    void this.materials(assets);
  }
  /** 把省级底图拼到高清底图下面，合成一张 */
  private stack(hi: THREE.WebGLRenderTarget, pv: THREE.Texture) {
    const t = new THREE.WebGLRenderTarget(CHI.w, CHI.H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }), p = new Pass(STACK_FS, { a: { value: hi.texture }, b: { value: pv } });
    p.run(this.r, t); p.dispose(); hi.dispose(); return t;
  }
  /** 底图里海洋是深蓝色，直接用会在海岸内侧留一圈脏边。这里把海面像素换成附近陆地颜色的外推，海的颜色另按水深算。 */
  private landOnly(src: THREE.Texture, h: THREE.Texture, w: number, hh: number, wrap: boolean) {
    const mk = (srgb: boolean) => new THREE.WebGLRenderTarget(w, hh, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, anisotropy: 8 });
    const a = mk(true), b = mk(true), p1 = new Pass(LAND_FS, { s: { value: src }, h: { value: h } }), p2 = new Pass(FILL_FS, { s: { value: a.texture } });
    p1.run(this.r, a); p2.run(this.r, b); a.dispose(); p1.dispose(); p2.dispose(); return b;
  }
  private async materials(assets: Assets) {
    const info = (await assets.json<Record<string, { metres: number; avg: number[] }>>('assets/tex/tex.json')) ?? {}, r = this.r, gl = r.getContext() as WebGL2RenderingContext, S = 1024, u = this.uniforms;
    MATS.forEach((n, i) => { const a = info[n]; if (a) u.uAvg.value[i].set(a.avg[0], a.avg[1], a.avg[2], P1 / Math.max(1, Math.round(P1 / a.metres))); });
    const get = (k: string, kind: 'color' | 'data') => baked(r, assets, this.pool, [...k].flatMap(s => MATS.map(n => `g_${n}_${s}.bin`)), { size: S, kind }), bk = await Promise.all([get('c', 'color'), get('no', 'data')]);
    if (bk[0] && bk[1]) { this.mats = bk[0].bytes + bk[1].bytes; this.sumBytes(); u.tMA.value = bk[0].tex; u.tMN.value = bk[1].tex; u.uMatS.value = 1; this.matT = this.now; return; }
    const mk = (srgb: boolean) => new TexArray(r, { internal: srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, w: S, layers: MATS.length, levels: 11, filter: 'trilinear', repeat: true, aniso: 8, bytes: 4 }), A = mk(true), B = mk(false); this.mats = A.bytes + B.bytes; this.sumBytes();
    await Promise.all(MATS.map(async (n, i) => { const [c, nn, o, h] = await Promise.all(['c', 'n', 'o', 'h'].map(s => assets.bytes(`assets/tex/${n}_${s}.webp`))); const d = await this.pool.run<{ A: Uint8Array; B: Uint8Array }>('earth:material', { c, n: nn, o, h, size: S }, { priority: 5, transfer: [c, nn, o, h] }); await new Promise<void>(ok => this.pool.upload(() => { A.put(i, d.A); ok(); }, 5)); await new Promise<void>(ok => this.pool.upload(() => { B.put(i, d.B); ok(); }, 5)); }));
    this.pool.upload(() => { A.mips(); u.tMA.value = A.tex; }, 5); this.pool.upload(() => { B.mips(); u.tMN.value = B.tex; this.matT = this.now; }, 5);
  }
  /** 每有地块更新就加一，阴影据此提前刷新 */ version = 0; private matT = 0;

  private mk(f: number, l: number, x: number, y: number, par?: Node): Node {
    const du = 2 / 2 ** l, u0 = -1 + x * du, v0 = -1 + y * du, dir = faceDir(f, u0 + du / 2, v0 + du / 2), a = faceDir(f, u0 + du, v0 + du / 2), k = a[0] * dir[0] + a[1] * dir[1] + a[2] * dir[2], e: V3 = [a[0] - dir[0] * k, a[1] - dir[1] * k, a[2] - dir[2] * k], q = Math.hypot(...e), e1: V3 = [e[0] / q, e[1] / q, e[2] / q], e2: V3 = [dir[1] * e1[2] - dir[2] * e1[1], dir[2] * e1[0] - dir[0] * e1[2], dir[0] * e1[1] - dir[1] * e1[0]];
    let hu = 0, hv = 0, sag = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = faceDir(f, u0 + du * i / 2, v0 + du * j / 2); hu = Math.max(hu, Math.abs(p[0] * e1[0] + p[1] * e1[1] + p[2] * e1[2])); hv = Math.max(hv, Math.abs(p[0] * e2[0] + p[1] * e2[1] + p[2] * e2[2])); sag = Math.max(sag, 1 - (p[0] * dir[0] + p[1] * dir[1] + p[2] * dir[2])); }
    return { f, l, x, y, par, dir, e1, e2, size: R * du * .8, hu: hu * R, hv: hv * R, ca: Math.cos(Math.hypot(hu, hv) * 1.05), sa: Math.sin(Math.hypot(hu, hv) * 1.05), sag: sag * R, minH: par?.minH ?? -500, maxH: par?.maxH ?? 2000, center: [dir[0] * R, dir[1] * R, dir[2] * R], rad: Math.hypot(hu, hv, sag) * R + 9000, layer: -1, ov: -1, water: false, deep: false, err: 1e9, d: 0, used: 0, shown: -1, dirty: false, lost: 0, pri: 0, u0, v0, du, w: [mod(warpU(u0), P1), mod(warpU(v0), P1), mod(warpU(u0), P2), mod(warpU(v0), P2)] };
  }
  /** 镜头到地块包围盒的距离 */
  private dist(n: Node, p: ArrayLike<number>) { const a = p[0], b = p[1], c = p[2], e = n.e1, f = n.e2, d = n.dir; let x = Math.abs(a * e[0] + b * e[1] + c * e[2]) - n.hu, y = Math.abs(a * f[0] + b * f[1] + c * f[2]) - n.hv; if (x < 0) x = 0; if (y < 0) y = 0; const z = a * d[0] + b * d[1] + c * d[2] - R, h = Math.max(0, z - n.maxH, n.minH - n.sag - z); return Math.sqrt(x * x + y * y + h * h); }
  private seen(n: Node, p: ArrayLike<number>) { const c = n.center, x = c[0] - p[0], y = c[1] - p[1], z = c[2] - p[2], q = this.planes, r = -n.rad; return q[0] * x + q[1] * y + q[2] * z + q[3] >= r && q[4] * x + q[5] * y + q[6] * z + q[7] >= r && q[8] * x + q[9] * y + q[10] * z + q[11] >= r && q[12] * x + q[13] * y + q[14] * z + q[15] >= r; }
  private request(n: Node, pri: number) { if (n.ac || (n.layer >= 0 && !n.dirty) || this.held(n)) return; n.pri = pri; this.want.push(n); }
  /** 格子细过九百米的地块要等精细高程；更粗的看不出差别 */
  private held(n: Node) { const w = this.pending(); return w.length > 0 && n.hu * 2 / MAP < 900 && w.some(p => this.meets(n, p)); }
  private meets(n: Node, p: Province) { const { lon, lat } = dirToLL(n.dir), [dl, da] = spanOf(lat, Math.hypot(n.hu, n.hv) / R * 1.02); return touches(p, lon, lat, dl, da); }
  /** 一个省的精细数据换过了：碰到它的地块都要重做，旧的先留在画面上；正在做的做完也再做一遍 */
  renew(p: Province) { const go = (n: Node) => { if (!this.meets(n, p)) return; if (n.layer >= 0 || n.ac) n.dirty = true; n.kids?.forEach(go); }; this.roots.forEach(go); this.rest = 0; this.version++; }
  private crops(n: Node): Crops {
    const { lon, lat } = dirToLL(n.dir), ang = Math.hypot(n.hu, n.hv) / R / D2R * 1.02 + .02, a = Math.max(-90, lat - ang), b = Math.min(90, lat + ang), full = Math.abs(lat) + ang > 89.5, dl = full ? 180 : Math.asin(Math.min(1, Math.sin(ang * D2R) / Math.cos(lat * D2R))) / D2R + .02, A = full ? -180 : lon - dl, B = full ? 180 : lon + dl, step = n.hu * 2 / MAP;
    const pick = (m: HeightGrid[]) => { let k = 0; while (k + 1 < m.length && (m[k + 1].lat1 - m[k + 1].lat0) / m[k + 1].h * D2R * R <= step * 1.4) k++; return m[k]; }; const out: Crops = {}; for (const f of this.fine) { const P = f.box; if (!(B > P.lon0 && A < P.lon1 && b > P.lat0 && a < P.lat1)) continue; const c = (g: HeightGrid[]) => cropGrid(pick(g), A, B, a, b), pv = c(f.pv); if (!pv) continue; (out.fine ??= []).push({ pv, tp: c(f.tp), lk: f.lk && c(f.lk) }); if (A > P.lon0 + .45 && B < P.lon1 - .45 && a > P.lat0 + .45 && b < P.lat1 - .45) return out; } const h = this.hi?.[0]; let hi: HeightGrid | undefined, inside = false;
    if (h && B > h.lon0 && A < h.lon1 && b > h.lat0 && a < h.lat1) { hi = cropGrid(pick(this.hi!), A, B, a, b); inside = A > h.lon0 + .7 && B < h.lon1 - .7 && a > h.lat0 + .7 && b < h.lat1 - .7; } return { ...out, hi, lo: inside ? undefined : cropGrid(pick(this.lo), A, B, a, b) };
  }
  /** 批量取高：裁一块高程交给 Worker */
  grid(q: Omit<GridReq, keyof Crops>): Promise<Float32Array> {
    const f = site(q.key), c = f.toLL(q.x0 + q.dx * q.nx / 2, q.z0 + q.dz * q.nz / 2), ang = Math.hypot(q.dx * q.nx, q.dz * q.nz) / 2 / R / D2R + .05, full = Math.abs(c.lat) + ang > 89.5, dl = full ? 180 : ang / Math.cos(c.lat * D2R) * 1.1, A = full ? -180 : c.lon - dl, B = full ? 180 : c.lon + dl, a = Math.max(-90, c.lat - ang), b = Math.min(90, c.lat + ang);
    const cut = (g: HeightGrid[]) => cropGrid(g[0], A, B, a, b), crop: Crops = { lo: cut(this.lo), hi: this.hi && cut(this.hi), fine: this.fine.flatMap((f): Fine[] => { const pv = cut(f.pv); return pv ? [{ pv, tp: cut(f.tp), lk: f.lk && cut(f.lk) }] : []; }) }; return this.pool.run<Float32Array>('earth:grid', { ...q, ...crop }, { priority: 60, transfer: moved(crop) });
  }
  /** 会画到城市图层的地块。只有这些地块需要城市规划数据 */
  private city = overlays.map(o => { const f = site(o.siteKey), [a, b, c, d] = o.bounds; return { dir: f.dir((a + c) / 2, (b + d) / 2), ang: Math.hypot(c - a, d - b) / 2 / R }; });
  private inCity(n: Node) { const s = 2 / 2 ** n.l; return s * R < 4e5 && this.city.some(q => q.dir[0] * n.dir[0] + q.dir[1] * n.dir[1] + q.dir[2] * n.dir[2] > Math.cos(q.ang + s * .75)); }
  private build(n: Node, chapter: number) {
    const ac = n.ac = new AbortController(), c = this.crops(n), req: TileReq = { face: n.f, level: n.l, x: n.x, y: n.y, chapter, ...c }, /* 楼群任务的优先级是 0–60：几公里以上的粗地块在它前面，细地块插在近处和远处的楼群之间，视野外的预备地块最后 */ hid = n.pri < 5e4; this.inflight++; if (hid) this.spare++; n.dirty = false;
    this.pool.run<TileRes>('earth:tile', req, { priority: hid ? -5 : n.l < 12 || n.layer < 0 && n.pri >= 1e6 ? 100 : 52, few: this.inCity(n), signal: ac.signal, transfer: moved(c) }).then(r => this.pool.upload(() => { if (n.ac !== ac) return; n.ac = undefined; this.store(n, r); }, 40)).catch(e => { if (n.ac === ac) n.ac = undefined; if (e?.name !== 'AbortError') console.error(e); }).finally(() => { this.inflight--; if (hid) this.spare--; });
  }
  private store(n: Node, r: TileRes) {
    if (n.layer < 0) { const l = this.free.pop() ?? this.evict(); if (l === undefined) return; n.layer = l; } this.pos.put(n.layer, r.pos); this.ta.put(n.layer, r.a); this.tb.put(n.layer, r.b); n.center = r.center; n.minH = r.minH; n.maxH = Math.max(r.maxH, r.maxW); n.water = r.water; n.err = r.err; n.deep = r.water && r.maxH < -18; n.rad = Math.hypot(n.hu, n.hv, n.sag + n.maxH - r.minH) * 1.02 + 20; this.live.add(n); this.stat.tiles = this.live.size;
    this.moved = true; if (r.ov) { if (n.ov < 0) n.ov = this.takeOv(); n.lost = n.ov < 0 ? this.frame : 0; if (n.ov >= 0) { for (let i = 0; i < 8; i++) this.ov!.put(n.ov, r.ov[i], i); } } else if (n.ov >= 0) { this.freeOv.push(n.ov); n.ov = -1; } this.version++;
  }
  private drop(n: Node) { n.ac?.abort(); n.ac = undefined; if (n.layer >= 0) this.free.push(n.layer); if (n.ov >= 0) this.freeOv.push(n.ov); n.layer = n.ov = -1; n.shown = -1; this.live.delete(n); }
  private old: Node[] = []; private oldAt = -1;
  private evict(): number | undefined { if (this.oldAt !== this.frame) { this.oldAt = this.frame; this.old = [...this.live].filter(n => n.used < this.frame - 2 && n.l > 1).sort((a, b) => b.used - a.used || a.l - b.l); } for (let i = this.old.length - 1; i >= 0; i--) { const n = this.old[i]; if (n.layer >= 0 && !n.kids?.some(k => k.layer >= 0)) { this.old.splice(i, 1); this.drop(n); return this.free.pop(); } } return; }
  /** 取一层道路贴图：先用空的，再扩容，到上限后淘汰最久没用的 */
  private takeOv(): number {
    const f = this.freeOv.pop(); if (f !== undefined) return f; const n = this.ov?.s.layers ?? 0; if (n >= this.ovMax) return this.evictOv() ?? -1;
    const gl = this.r.getContext() as WebGL2RenderingContext, m = this.ovMax, /* 一次给足：反复扩容复制时驱动会暂存几份旧的 */ u = this.uniforms.tOv; this.ov = this.ov ? this.ov.grown(m) : new TexArray(this.r, { internal: gl.SRGB8_ALPHA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, w: OVL, layers: m, levels: 8, filter: 'trilinear', aniso: 8, bytes: 4 }); u.value = this.ov.tex; for (let i = m - 1; i > n; i--) this.freeOv.push(i); this.sumBytes(); return n;
  }
  /** 回到太空一段时间后把道路贴图层整个还给显卡 */
  private freeOverlays() { if (!this.ov) return; for (const n of this.live) if (n.ov >= 0) { n.ov = -1; n.dirty = true; } this.freeOv.length = 0; this.ov.dispose(); this.ov = undefined; this.uniforms.tOv.value = this.noOv; this.sumBytes(); }
  /** 见 WorldModule.trim。道路贴图缩到三分之一、六分之一：先丢最细的，露出来的地方由上级的贴图顶着，回来以后再逐块补 */
  trim(level: 0 | 1 | 2) {
    this.version++; this.rest = 0; if (!level) return; const stop = (n: Node) => { n.ac?.abort(); n.ac = undefined; n.kids?.forEach(stop); }; this.roots.forEach(stop);
    const max = Math.ceil(this.ovMax / (level > 1 ? 6 : 3)); if (!this.ov || this.ov.s.layers <= max) return; const lone = (n: Node) => { for (let p = n.par; p; p = p.par) if (p.ov >= 0) return false; return true; }, now = (n: Node) => n.used >= this.frame - 2;
    const has = [...this.live].filter(n => n.ov >= 0).map(n => ({ n, k: (lone(n) && now(n) ? 0 : now(n) ? 100 : 200) + n.l })).sort((a, b) => a.k - b.k).map(q => q.n), keep = has.slice(0, max);
    for (const n of has.slice(max)) { n.ov = -1; if (now(n)) n.lost = this.frame - 1e3; else n.dirty = true; } this.ov = this.ov.grown(max, keep.map(n => n.ov)); keep.forEach((n, i) => { n.ov = i; }); this.freeOv.length = 0; for (let i = max - 1; i >= keep.length; i--) this.freeOv.push(i); this.uniforms.tOv.value = this.ov.tex; this.sumBytes();
  }
  private mats = 0; private sumBytes() { this.stat.bytes = this.pos.bytes + this.ta.bytes + this.tb.bytes + (this.ov?.bytes ?? 0) + this.mats; }
  /** 收回一层道路贴图：先收没用到的，再收四个下级都有贴图的上级。后一种等它重新露出来时再补 */
  private evictOv(): number | undefined {
    // 下级刚出现、还在从上级的贴图淡过来时，尽量不收这个上级
    const rank = (n: Node) => n.l + (n.kids!.some(k => k.shown >= 0 && this.now - k.shown < .5) ? 0 : 100); let b: Node | undefined, c: Node | undefined; for (const n of this.live) if (n.ov >= 0) { if (n.used < this.frame - 2) { if (!b || n.used < b.used) b = n; } else if (!b && n.kids && n.kids.every(k => k.ov >= 0 && k.used >= this.frame - 2) && (!c || rank(n) > rank(c))) c = n; }
    const n = b ?? c; if (!n) { this.ovRoom = false; return; } const o = n.ov; n.ov = -1; if (b) n.dirty = true; else n.lost = this.frame; return o;
  }

  /** 这一帧需要的地块数（含还没生成的），和按层数上限自动调节的精度 */
  /** 正在做的视野外地块数，最多 4 个，不和画面里的抢线程 */ private spare = 0; private need = 0; private fit = 1; private Kf = 2; private ovRoom = true;
  private visit(n: Node, p: ArrayLike<number>, ch: number, sh: number, L: number, out: Node[], drawable: boolean): void {
    n.used = this.frame; const c = n.dir, above = n.l < 3 || (c[0] * p[0] + c[1] * p[1] + c[2] * p[2]) / L > ch * n.ca - sh * n.sa, d = n.d = this.dist(n, p), /* 水里两公里多以外什么都透不过来 */ vis = above && !(this.sunk && d > 2400) && this.seen(n, p), deep = above && n.l < this.maxLevel + (n.ov >= 0 ? 2 : 0), K = vis ? this.Kf : this.Kf * .5 * this.fit, want = deep && d < K * n.size; this.need++; // 视野外只保留一半精度，转头时再补
    if (n.layer < 0 || n.dirty) this.request(n, (n.layer < 0 ? 1e6 : 0) + 1000 - n.l);
    if (n.layer >= 0 && deep && d < K * n.size * (vis ? 1.1 : 1)) {
      n.kids ??= [0, 1, 2, 3].map(i => this.mk(n.f, n.l + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1), n)); let ok = true; for (const k of n.kids) { k.used = this.frame; if (k.layer < 0) { ok = false; this.request(k, (vis ? 5e4 : 0) + (want ? 2e4 : 0) + 1e4 * n.size / (d + n.size * .2) - n.l); } }
      if (!want || !ok) this.need += 4;
      if (want && ok) { for (const k of n.kids) { if (k.shown < 0) k.shown = drawable && n.shown >= 0 ? this.now : -10; this.visit(k, p, ch, sh, L, out, drawable && vis); } return; }
      this.need += 4;
    }
    if (n.lost && vis && this.ovRoom && this.frame - n.lost > 90) { n.lost = 0; n.dirty = true; this.request(n, 900 - n.l); }
    if (n.shown < 0) n.shown = this.now; if (n.kids) for (const k of n.kids) k.shown = -1; if (n.layer >= 0) { if (vis) out.push(n); if (above && (!n.deep || this.sunk)) this.all.push(n); }
  }
  private write(a: Float32Array, i: number, n: Node, p: ArrayLike<number>) {
    const o = i * STRIDE, q = n.par, qd = (n.x & 1) + (n.y & 1) * 2; a[o] = n.center[0] - p[0]; a[o + 1] = n.center[1] - p[1]; a[o + 2] = n.center[2] - p[2]; a[o + 3] = n.layer;
    if (q && q.layer >= 0) { a[o + 4] = q.center[0] - p[0]; a[o + 5] = q.center[1] - p[1]; a[o + 6] = q.center[2] - p[2]; a[o + 7] = q.layer; } else a[o + 7] = -1;
    a[o + 8] = n.u0; a[o + 9] = n.v0; a[o + 10] = n.du; a[o + 11] = n.f + qd * 8; a[o + 12] = n.w[0]; a[o + 13] = n.w[1]; a[o + 14] = n.w[2]; a[o + 15] = n.w[3];
    const e = q ? this.Kf * q.size : 1e12, s = e * .86; a[o + 16] = s; a[o + 17] = 1 / (e * .985 - s); a[o + 18] = Math.max(0, 1 - (this.now - n.shown) / .45); a[o + 19] = Math.min(4000, n.size * .03 + 1);
    // 贴图层：自己没有就用最近的有贴图的祖先
    if (this.ov) { this.ovAt(a, n, n, o + 20); this.ovAt(a, n, q ?? n, o + 24); } else a[o + 20] = a[o + 24] = -1;
  }
  private ovAt(a: Float32Array, n: Node, m: Node, k: number) { let s = 1, x = 0, y = 0, c: Node | undefined = n; while (c && c !== m) { s *= .5; x = x * .5 + (c.x & 1) * .5; y = y * .5 + (c.y & 1) * .5; c = c.par; } while (c && c.ov < 0) { s *= .5; x = x * .5 + (c.x & 1) * .5; y = y * .5 + (c.y & 1) * .5; c = c.par; } a[k] = c ? c.ov : -1; a[k + 1] = s; a[k + 2] = x; a[k + 3] = y; }
  /** 把这一帧要画的地块写进实例缓冲 */
  private fillList() {
    const p = this.p, c = [0, 0, 0, 0], put = (a: Float32Array, i: number, n: Node) => { this.write(a, c[i]++, n, p); };
    // 隔点取样最多偏差不到两个半像素的地块用粗网格，三角形是四分之一。水面是平的，只有水深跟着网格走，放宽到五个像素
    for (const n of this.list) { if (this.gone(n)) continue; const e = n.err * this.ppr / Math.max(1, n.d); if (n.water) { if (e < 5 || n.deep) put(this.whinst, 3, n); else put(this.winst, 1, n); } if (!n.deep || this.sunk) { if (e < 2.6) put(this.hinst, 2, n); else put(this.inst, 0, n); } }
    for (const [b, g, n] of [[this.ibuf, this.geo, c[0]], [this.wbuf, this.wgeo, c[1]], [this.hbuf, this.hgeo, c[2]], [this.whbuf, this.whgeo, c[3]]] as const) { b.clearUpdateRanges(); b.addUpdateRange(0, n * STRIDE); b.needsUpdate = true; g.instanceCount = n; } this.mesh.visible = c[0] > 0; this.meshH.visible = c[2] > 0; this.water.visible = c[1] > 0; this.waterH.visible = c[3] > 0;
    this.moved = false;
  }
  /** 列表写好以后又有数据到了：贴图层可能换了主人，地块中心也可能变了。不重写的话，这一帧会用错贴图，闪一下 */
  private moved = false; sync() { if (this.moved) this.fillList(); }
  private rest = 0; private lp = new Float64Array(20);
  /** pv：相机相对坐标的投影 × 视图矩阵 */
  /** 随章节变的两块地方拼在一张小图里：左边海涯的“天国”（红绿），右边锦川盆地的平原（程度、高度、离庄园多近、第几批开垦，见 crops.ts）。锦川那块一次算几行，算完才显示 */
  private hvT = (() => { const t = new THREE.DataTexture(new Uint8Array(AT.w * AT.h * 4), AT.w, AT.h, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; void this.plain0(t); return t; })(); private hvC = -1; private fmC = -1;
  private async plain0(t: THREE.DataTexture) { const d = t.image.data as Uint8Array, row = new Uint8Array(FM.w * 4), lx = new Uint8Array(LX.w * 4); for (let j = 0; j < LX.h; j++) { if (j % 16 === 15) await new Promise(r => setTimeout(r)); sandsRow(j, lx); d.set(lx, (j * AT.w + AT.lx) * 4); } for (let j = 0; j < FM.h; j++) { if (j % 8 === 7) await new Promise(r => setTimeout(r)); farmRow(j, row); d.set(row, (j * AT.w + AT.x) * 4); } { const o = wasteMap(); for (let j = 0; j < WS.h; j++) d.set(o.subarray(j * WS.w * 4, (j + 1) * WS.w * 4), (j * AT.w + AT.ws) * 4); } t.needsUpdate = true; this.version++; }
  private heaven(ch: number) { if (ch !== this.fmC) { this.fmC = ch; const [a, b, c] = season(ch), v = this.uniforms.uFm.value; const e = ch < -1 ? 1 : 0; /* 第四个数：繁荣纪元，大荒漠的城还是好的 */ if (v.x !== a || v.y !== b || v.z !== c || v.w !== e) { v.set(a, b, c, e); this.version++; } } if (ch === this.hvC) return; const c = heavenCells(ch); if (!c) return; this.hvC = ch; const d = this.hvT.image.data as Uint8Array; for (let i = 0; i * 2 < c.length; i++) { const k = ((i / HV.w | 0) * AT.w + i % HV.w) * 4; d[k] = c[i * 2]; d[k + 1] = c[i * 2 + 1]; } this.hvT.needsUpdate = true; this.version++; }
  update(cam: CameraState, pv: THREE.Matrix4, chapter: number, now: number) {
    this.heaven(chapter);
    this.Kf = this.K * this.fit; const lp = this.lp; let same = lp[16] === cam.pos[0] && lp[17] === cam.pos[1] && lp[18] === cam.pos[2] && lp[19] === this.version + this.Kf * 1e6; for (let i = 0; i < 16 && same; i++) same = lp[i] === pv.elements[i]; if (!same) { lp.set(pv.elements); lp[16] = cam.pos[0]; lp[17] = cam.pos[1]; lp[18] = cam.pos[2]; lp[19] = this.version + this.Kf * 1e6; } this.rest = same && this.settled ? this.rest + 1 : 0; this.uniforms.uMatOn.value = this.matT ? Math.min(1, (now - this.matT) / 1.5) : 0; if (this.rest > 45) return; // 镜头和地块都没变，沿用上一帧的列表
    this.frame++; this.now = now; const p = cam.pos, L = Math.hypot(...p), e = pv.elements, P = this.planes; this.ppr = 540 * Math.hypot(e[1], e[5], e[9]); this.want.length = 0; this.list.length = 0; this.all.length = 0; this.need = 0; this.p = p;
    for (let i = 0; i < 4; i++) { const a = i >> 1, s = i & 1 ? -1 : 1, x = e[3] + s * e[a], y = e[7] + s * e[4 + a], z = e[11] + s * e[8 + a], k = 1 / Math.sqrt(x * x + y * y + z * z); P[i * 4] = x * k; P[i * 4 + 1] = y * k; P[i * 4 + 2] = z * k; P[i * 4 + 3] = (e[15] + s * e[12 + a]) * k; }
    const hz = Math.acos(Math.min(1, (R - 500) / Math.max(L, R - 499))) + Math.acos(R / (R + 9000)); const ch = Math.cos(hz), sh = Math.sin(hz); for (const r of this.roots) this.visit(r, p, ch, sh, L, this.list, true);
    // 上下限之间留出空档，系数不会来回跳
    const ls = this.list; ls.sort((a, b) => a.l === b.l ? 0 : b.l - a.l); this.fillList(); this.stat.drawn = ls.length;
    this.want.sort((a, b) => b.pri - a.pri); const cap = this.pool.size + 3; this.stat.wanted = this.want.length;
    // 需要的地块多过层数时降低精度，直到放得下；放不下的绝不去生成，否则做完没处放、下一帧又重做，会把后台线程全部占住
    const fresh = this.want.reduce((k, n) => k + (n.layer < 0 ? 1 : 0), 0); let room = this.layers - (this.need - fresh) - this.inflight - 4; if (this.need > this.layers * .95) this.fit = Math.max(.4, this.fit * .985); else if (this.fit < 1 && this.need < this.layers * .8) this.fit = Math.min(1, this.fit * 1.003); this.stat.fit = this.fit;
    for (const n of this.want) { if (this.inflight >= cap) break; if (n.pri < 5e4 && this.spare > 4 || n.layer < 0 && room-- <= 0) continue; this.build(n, chapter); } this.stat.inflight = this.inflight; this.stat.overlays = (this.ov?.s.layers ?? 0) - this.freeOv.length; this.ovIdle = cam.alt > 2.5e6 ? this.ovIdle + 1 : 0; if (this.ovIdle === 900) this.freeOverlays();
    if (this.frame % 30 === 0) { this.ovRoom = this.freeOv.length > 0 || (this.ov?.s.layers ?? 0) < this.ovMax || [...this.live].some(n => n.ov >= 0 && n.used < this.frame - 2); for (const r of this.roots) this.prune(r); let u = 0; for (const n of this.live) if (n.used >= this.frame - 2) u++; this.stat.used = u; }
  }
  /** 镜头在水下：很深的海床也要画，海面从背面也看得见 */
  private sunk = false; set dive(on: boolean) { if (on === this.sunk) return; this.sunk = on; for (const m of this.cutMats.concat(this.plain)) if (m.defines?.WATER) m.side = on ? THREE.BackSide : THREE.FrontSide; this.version++; this.rest = 0; }
  /** 整块都在剖面盒里的地块，片元反正全要丢掉，不提交 */
  private hole?: (w: V3, r: number, lo: number, hi: number) => boolean; dig(f: Ground['hole']) { this.hole = f; this.rest = 0; }
  private gone(n: Node) { return !!this.hole && this.hole(n.center, Math.hypot(n.hu, n.hv) * 1.02, n.minH - 1, n.maxH + 1); }
  /** 剖面打开时换成带丢弃的着色器；平时用不带丢弃的版本，提前深度剔除才有效 */
  setCut(on: boolean) { const m = on ? this.cutMats : this.plain; this.mesh.material = this.meshH.material = m[0]; this.water.material = this.waterH.material = m[1]; for (const s of this.sh) s.m.material = m[2]; }
  /** 预编译阴影版本要用的物体 */
  shadowProbe() { const m = new THREE.Mesh(this.sh[0].g, this.plain[2]); m.frustumCulled = false; return m; }
  /** 预编译植被图版本要用的物体 */
  topProbe() { const m = new THREE.Mesh(this.top.g, this.top.m.material); m.frustumCulled = false; return m; }
  /** 预编译剖面版本要用的物体 */
  cutProbe() { const s = new THREE.Scene(); for (const [i, g] of [[0, this.geo], [1, this.wgeo], [2, this.sh[0].g]] as const) { const m = new THREE.Mesh(g, this.cutMats[i]); m.frustumCulled = false; s.add(m); } return s; }
  /** 某一级阴影要画的地块：落在以 center 为轴心、沿光线方向的圆柱里的叶子，视野外的也算 */
  shadowMesh(i: number, r: number, c: V3, L: V3, deep: number): THREE.Mesh { return this.fill(this.sh[i], r, c, L, deep); }
  /** 从正上方画植被图要用的地块。A 朝上，y 为镜头在局部坐标里的高度 */
  topMesh(r: number, c: V3, A: V3, y: number): THREE.Mesh { ((this.top.m.material as THREE.ShaderMaterial).uniforms.uVU.value as THREE.Vector4).set(A[0], A[1], A[2], y); return this.fill(this.top, r, c, A, 2e4, 2e4); }
  private fill(s: { a: Float32Array; b: THREE.InstancedInterleavedBuffer; g: THREE.InstancedBufferGeometry; m: THREE.Mesh }, r: number, c: V3, L: V3, deep: number, low = r * 1.5): THREE.Mesh {
    const p = this.p; let k = 0; for (const n of this.all) { const x = n.center[0] - p[0] - c[0], y = n.center[1] - p[1] - c[1], z = n.center[2] - p[2] - c[2], t = x * L[0] + y * L[1] + z * L[2]; if (t < -low - n.rad || t > deep + n.rad || Math.max(0, x * x + y * y + z * z - t * t) > (r * 1.42 + n.rad) ** 2 || (s !== this.top && this.gone(n))) continue; if (k >= SHN) break; this.write(s.a, k++, n, p); }
    s.b.clearUpdateRanges(); s.b.addUpdateRange(0, k * STRIDE); s.b.needsUpdate = true; s.g.instanceCount = k; s.m.visible = k > 0; return s.m;
  }
  /** 长时间没用到的分支取消未完成的任务并释放节点；显存层按最久未用淘汰 */
  private prune(n: Node) { if (!n.kids) return; for (const k of n.kids) this.prune(k); const old = this.free.length < this.layers * .15 ? 60 : 1500; if (n.kids.every(k => this.frame - k.used > old && !k.kids)) { for (const k of n.kids) this.drop(k); n.kids = undefined; } else for (const k of n.kids) if (k.ac && this.frame - k.used > 20) { k.ac.abort(); k.ac = undefined; } }
  /** 时代变化：只重建受影响的地块，旧的先留在画面上 */
  setChapter(a: number, b: number) {
    const hit = [...patches, ...overlays].filter(p => p.changesAt?.some(c => (a < c) !== (b < c))); if (!hit.length) return;
    for (const p of hit) { const f = site(p.siteKey), c = f.dir((p.bounds[0] + p.bounds[2]) / 2, (p.bounds[1] + p.bounds[3]) / 2), ang = Math.hypot(p.bounds[2] - p.bounds[0], p.bounds[3] - p.bounds[1]) / 2 / R * 1.05; for (const n of this.live) if (n.dir[0] * c[0] + n.dir[1] * c[1] + n.dir[2] * c[2] > Math.cos(Math.min(3, ang + Math.hypot(n.hu, n.hv) / R))) n.dirty = true; } this.rest = 0; this.version++;
  }
  /** 目标视野需要的地块是否都已就绪 */
  get settled() { return this.want.length === 0 && this.inflight === 0 && this.need <= this.layers * .95 && (this.fit === 1 || this.need >= this.layers * .8); }
}
