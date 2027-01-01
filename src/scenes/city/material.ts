// 城市材质：标准 PBR 材质加上城市着色器。贴图数组在 Worker 里解码缩放，没到之前用平均色，亮度一致，不会跳。
import * as THREE from 'three';
import type { World } from '../../../contracts/world.ts';
import { TexArray } from '../../engine/gl.ts';
import { FRAG, FRAG_PARS, VERT, VERT_N, VERT_PARS } from './glsl.ts';
import { rng } from '../../shared/noise.ts';
import { LAYERS, SI, STYN, styleTable } from './styles.ts';

/** 招牌图集。用得着的城在镜头靠近时换上真图，离开时换回这个暗点（见 bugela/index.ts） */
const dim = new THREE.DataTexture(new Uint8Array([8, 9, 10, 255]), 1, 1); dim.needsUpdate = true;
export const POST: { value: THREE.Texture } = { value: dim }, noPost = () => { if (POST.value !== dim) POST.value.dispose(); POST.value = dim; };
import { CSU, cutKey, cutMark } from '../../engine/lighting.ts';
import { SKIP } from '../../engine/prepass.ts';
import { FONT_PX } from './hanzi.ts';

/** 招牌的字图，所有城市共用一张。没到之前是空的，字先不显示 */
const none1 = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); none1.needsUpdate = true;
export const FONT: { value: THREE.Texture } = { value: none1 }; let font = false;
function letters(w: World) {
  if (font) return; font = true; w.jobs.run<Uint8Array>('scenes:type', 0, { priority: 5e3 /* 只画一次，半秒以内 */ }).then(px => w.jobs.upload(() => { const t = new THREE.DataTexture(px, FONT_PX, FONT_PX, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.image = { data: null, width: FONT_PX, height: FONT_PX } as never; }; FONT.value = t; }, 4)).catch(e => { font = false; console.error('招牌字图', e); });
}

export const TEX = 512, STEPS = 16;
const CUT = ['leaf_a', 'leaf_b', 'foliage'];
/** 三层值噪声叠加，512 见方，首尾相接。着色器里原来每次要查三次，现在查一次 */
function fbm(): THREE.DataTexture {
  const N = 512, h = new Float32Array(N * N); for (const [P, a, s] of [[64, .5, 1], [128, .3, 2], [320, .2, 3]]) { const r = rng(0xfb00 + s), g = new Float32Array(P * P).map(() => r()), ix = new Int32Array(N), ix1 = new Int32Array(N), f = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i + .5) / N * P, k = Math.floor(x), t = x - k; ix[i] = k; ix1[i] = (k + 1) % P; f[i] = t * t * (3 - 2 * t); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const A = g[ix[j] * P + ix[i]], B = g[ix[j] * P + ix1[i]], C = g[ix1[j] * P + ix[i]], D = g[ix1[j] * P + ix1[i]], u = A + (B - A) * f[i]; h[j * N + i] += a * (u + (C + (D - C) * f[i] - u) * f[j]); } }
  const t = new THREE.DataTexture(Uint8Array.from(h, v => v * 255), N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** solid 近景，far 远景，box 方块楼，leaf 枝叶。方块和远景的程序不同，分开放，免得同一个材质来回换程序 */
export type Kind = 'solid' | 'far' | 'leaf'; const KINDS: Kind[] = ['far', 'solid', 'leaf'];
/** 一块方块楼自己的材质：数据贴图和淡入程度各块不同，程序是同一份 */
export interface BoxMat { m: THREE.MeshStandardMaterial; tex: THREE.IUniform; fade: THREE.IUniform }
export class CityMaterial {
  readonly uniforms: Record<string, THREE.IUniform>; private sets: Record<Kind, THREE.Material[]> = { solid: [], far: [], leaf: [] }; private spare: BoxMat[] = []; private held: THREE.Material[] = []; private boxes = new Set<BoxMat>(); private arr: THREE.Texture[] = []; private own: TexArray[] = []; loaded = 0; /** 着色器已编译好，可以显示 */ ready = false; compileMs = 0; private begun = 0; private lay: THREE.Vector4[] = [];
  /** extra：场地给自己这一套材质加的改动，key 要能区分不同的改动 */
  constructor(private w: World, private extra?: { key: string; patch(s: THREE.WebGLProgramParametersWithUniforms): void }) {
    SKIP.value = SI.text; const st = new THREE.DataTexture(styleTable(), 5, STYN.length, THREE.RGBAFormat, THREE.FloatType); st.needsUpdate = true;
    const none = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); none.needsUpdate = true; this.arr = [none]; const lay = this.lay = LAYERS.map(() => new THREE.Vector4(.4, .4, .4, 2.4));
    const nz = new Uint8Array(65536), r = rng(0x5eed); for (let i = 0; i < nz.length; i++) nz[i] = r() * 256; const nt = new THREE.DataTexture(nz, 256, 256, THREE.RedFormat); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = nt.magFilter = THREE.LinearFilter; nt.needsUpdate = true; const ft = fbm();
    this.uniforms = { uSty: { value: st }, uNz: { value: nt }, uFb: { value: ft }, uPost: POST, uFont: FONT, uC: { value: none }, uN: { value: none }, uR: { value: none }, uLay: { value: lay }, uReady: { value: 0 }, uDay: { value: 1 }, uGrey: CSU.uCOv, uCityT: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) } };
    for (let i = 0; i <= STEPS * 2; i++) { const f = i === STEPS * 2 ? undefined : (i % STEPS + 1) / (STEPS + 1) * (i < STEPS ? 1 : -1); for (const k of KINDS) this.sets[k].push(this.make(f, k).m); }
    for (const k of KINDS) for (const m of this.sets[k]) Object.defineProperty(m.userData, 'kin', { value: this.sets[k], enumerable: false }); // 剖面打开时一族一起换版本，见 engine/swap.ts
  }
  /** 镜头高度决定准备到哪一步：1500 公里以内编译着色器，300 公里以内读贴图。只看太空时两样都不占内存 */
  near(h: number) { if (h < 1.5e6 && !(this.begun & 1)) { this.begun |= 1; void this.warm(); } if (h < 3e5 && !(this.begun & 2)) { this.begun |= 2; void this.load(); letters(this.w); } if (h < 4e3 && this.ready && !(this.begun & 4)) { this.begun |= 4; setTimeout(() => void this.warm(true), 4000); } }
  /** 显卡上下文恢复后重读贴图 */
  again() { if (this.begun & 2) void this.load(); }
  /** 后台并行编译四个着色器变体：远景、远景方块、近景、枝叶。淡入淡出共用同一份程序，只改一个数。渲染目标的色彩空间要与正式画面一致，否则会得到另一份程序，进城时再卡一次 */
  private async warm(cut = false) {
    const { renderer, scene } = this.w, t0 = performance.now(), g = new THREE.Group(), e = new THREE.BufferGeometry(), a = (n: string, s: number) => e.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * s), s)); a('position', 4); a('normal', 4); a('aN', 4); a('aU', 2); a('aA', 4); a('aB', 4); a('aC', 4); const eb = new THREE.BufferGeometry(); eb.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3), 3)); /* 方块楼没有位置属性，Three.js 把这一点也算进程序的编号；带着位置去编译，得到的是另一份，进城时还要再等七八秒 */
    const bx = cut ? this.make(1, 'box') : this.box(null), all = [...KINDS.map(k => cut ? this.make(undefined, k).m : this.sets[k][STEPS * 2]), bx.m]; if (cut) { for (const m of all) cutMark(m, true); this.held = all; } /* 打开剖面要用的挖空版本，提前编译好放着 */ for (const m of all) g.add(new THREE.Mesh(m === bx.m ? eb : e, m)); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const done = renderer.compileAsync(g, new THREE.PerspectiveCamera(), scene); renderer.setRenderTarget(old);
    try { await done; } catch (e) { console.error('城市着色器', e); } if (!cut) { this.compileMs = Math.round(performance.now() - t0); this.ready = true; this.back(bx); } e.dispose(); eb.dispose(); rt.dispose();
  }
  /** 借一份方块楼材质，用完用 back 还回来 */
  box(tex: THREE.Texture | null): BoxMat { const q = this.spare.pop() ?? this.make(1, 'box'); this.boxes.add(q); q.tex.value = tex; q.fade.value = 1; return q; }
  back(q: BoxMat) { q.tex.value = null; this.spare.push(q); }
  /** 只改一个数：1 完整，0–1 淡入，负数为与之互补的淡出 */
  static fade(q: BoxMat, f: number) { q.fade.value = f >= 1 ? 1 : Math.max(1, Math.min(STEPS, Math.round(Math.abs(f) * (STEPS + 1)))) / (STEPS + 1) * Math.sign(f || 1); }
  private make(fade: number | undefined, kind: Kind | 'box'): BoxMat {
    const leaf = kind === 'leaf', box = kind === 'box', far = kind === 'far' || box, tex = { value: null }, m = new THREE.MeshStandardMaterial({ side: leaf ? THREE.DoubleSide : THREE.FrontSide }), U = this.uniforms; if (far) (m as any).defines = { ...(m as any).defines, CITY_FAR: 1, ...(box ? { BOXES: 1 } : {}) }; const f = { value: fade ?? 1 };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uFade: f }, box ? { uBox: tex } : {});
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n#define SI_ROOF ${SI.roof}\n#define SI_ROOFG ${SI.roofGarden}\n` + VERT_PARS).replace('#include <beginnormal_vertex>', (box ? 'vec3 objectNormal;\n' : '#include <beginnormal_vertex>\n') + VERT_N).replace('#include <begin_vertex>', (box ? 'vec3 transformed;\n' : '#include <begin_vertex>\n') + VERT);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define NLAY ${LAYERS.length}\n#define SI_PANEL ${SI.panel}\n#define SI_PAVE ${SI.pave}\n` + FRAG_PARS).replace('#include <color_fragment>', FRAG)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cMetal;').replace('#include <normal_fragment_maps>', 'normal=cN;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=cEm;')
        // 玻璃上的太阳高光会超出半精度范围变成无穷大，泛光再把它扩散成黑斑，所以输出前限幅
        .replace('#include <opaque_fragment>', 'for(int i=0;i<3;i++){float v=outgoingLight[i];uint q=floatBitsToUint(v);if(q==0x7f800000u)outgoingLight[i]=120.;else if((q&0x7f800000u)==0x7f800000u||v<0.)outgoingLight[i]=diffuseColor[i]*.1;}outgoingLight=min(outgoingLight,vec3(120.));\n#include <opaque_fragment>').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=cAO;reflectedLight.indirectSpecular*=cAO;'); this.extra?.patch(s); };
    if (!leaf && !box) { if (fade === undefined) m.userData.solid = true; else m.userData.fade = fade; } // 顶点不改动，可以参加引擎的深度预绘
    m.customProgramCacheKey = () => 'city' + (leaf ? 'L' : '') + (far ? 'D' : '') + (box ? 'B' : '') + (this.extra?.key ?? '') + cutKey(m); return { m, tex, fade: f };
  }
  /** fade：1 完整；0–1 淡入；负数为与之互补的淡出 */
  get(fade: number, kind: Kind): THREE.Material { const L = this.sets[kind]; if (fade >= 1) return L[STEPS * 2]; const k = Math.max(0, Math.min(STEPS - 1, Math.round(Math.abs(fade) * (STEPS + 1)) - 1)); return L[fade < 0 ? STEPS + k : k]; }
  /** 读贴图、上传。显卡上下文恢复后要重新来一遍 */
  async load() {
    const lay = this.lay; this.uniforms.uReady.value = 0;
    const { assets, jobs } = this.w, info = await assets.json<Record<string, { metres?: number; avg?: number[] }>>('assets/tex/tex.json') ?? {}, bake = await assets.json<{ avg: Record<string, number[]> }>('assets/bake/index.json');
    // 优先用预先压缩好的；没有时现场解码，占用是四倍
    const get = (s: string, kind: 'color' | 'data', aniso: number) => this.w.baked(LAYERS.map(n => s !== 'c' && CUT.includes(n) ? '' : `c_${n}_${s}.bin`), { size: TEX, kind, aniso }), got = bake ? await Promise.all([get('c', 'color', 4), get('n', 'data', 2), get('o', 'data', 2)]) : [], pre = got.length === 3 && got.every(Boolean), U = this.uniforms, use = (a: THREE.Texture[]) => { this.arr = a; U.uC.value = a[0]; U.uN.value = a[1]; U.uR.value = a[2]; };
    // 现场解码的一层一层直接交给显卡，主线程不留整张数组（三张共 69 MB）
    const gl = this.w.renderer.getContext() as WebGL2RenderingContext, mk = (srgb: boolean) => new TexArray(this.w.renderer, { internal: srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, w: TEX, layers: LAYERS.length, levels: Math.log2(TEX) + 1, filter: 'trilinear', repeat: true, aniso: srgb ? 4 : 2, bytes: 4 }), raw = pre ? [] : [mk(true), mk(false), mk(false)];
    await Promise.all(LAYERS.map(async (n, i) => { const q = info[n] ?? {}; if (q.avg) lay[i].set(q.avg[0], q.avg[1], q.avg[2], q.metres ?? 2.4); else lay[i].set(.12, .2, .05, 1); const v = pre && bake?.avg[n]; if (v) lay[i].set(v[0], v[1], v[2], 1); if (pre) return;
      await Promise.all((['c', 'n', 'o'] as const).map(async (s, k) => { if (CUT.includes(n) && k) return; try { const buf = await assets.bytes(`assets/tex/${n}_${s}.webp`), r = await jobs.run<{ px: Uint8Array; avg?: number[] }>('scenes:tex', { buf, cut: CUT.includes(n) ? n : '', size: TEX }, { priority: 70, transfer: [buf] }); jobs.upload(() => raw[k].put(i, r.px), -1); if (r.avg) lay[i].set(r.avg[0], r.avg[1], r.avg[2], 1); this.loaded++; } catch (e) { console.error('城市贴图', n, s, e); } })); }));
    // 三张数组分三帧做缩小图，全部到齐再打开开关
    raw.forEach(t => jobs.upload(() => t.mips(), -2)); jobs.upload(() => { this.own.forEach(t => t.dispose()); this.own = raw; use(pre ? got.map(g => g!.tex) : raw.map(t => t.tex)); this.loaded = LAYERS.length * 3; U.uReady.value = 1; }, -3);
  }
  update(day: number, sunView: THREE.Vector3, time: number) { this.uniforms.uDay.value = day; (this.uniforms.uSunV.value as THREE.Vector3).copy(sunView); this.uniforms.uCityT.value = time; }
  dispose() { for (const k of KINDS) for (const m of this.sets[k]) m.dispose(); for (const q of this.boxes) q.m.dispose(); for (const m of this.held) m.dispose(); for (const t of this.arr) t.dispose(); for (const t of this.own) t.dispose(); (this.uniforms.uSty.value as THREE.Texture).dispose(); (this.uniforms.uNz.value as THREE.Texture).dispose(); (this.uniforms.uFb.value as THREE.Texture).dispose(); }
}
