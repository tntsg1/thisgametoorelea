// 城市材质：标准 PBR 材质加上城市着色器。贴图数组在 Worker 里解码缩放，没到之前用平均色，亮度一致，不会跳。
import * as THREE from 'three';
import type { World } from '../../../contracts/world.ts';
import { FRAG, FRAG_PARS, VERT, VERT_PARS } from './glsl.ts';
import { rng } from '../../shared/noise.ts';
import { LAYERS, SI, STYN, styleTable } from './styles.ts';

export const TEX = 512, STEPS = 16;
const CUT = ['leaf_a', 'leaf_b', 'foliage'];
/** 三层值噪声叠加，512 见方，首尾相接。着色器里原来每次要查三次，现在查一次 */
function fbm(): THREE.DataTexture {
  const N = 512, h = new Float32Array(N * N); for (const [P, a, s] of [[64, .5, 1], [128, .3, 2], [320, .2, 3]]) { const r = rng(0xfb00 + s), g = new Float32Array(P * P).map(() => r()), ix = new Int32Array(N), ix1 = new Int32Array(N), f = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i + .5) / N * P, k = Math.floor(x), t = x - k; ix[i] = k; ix1[i] = (k + 1) % P; f[i] = t * t * (3 - 2 * t); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const A = g[ix[j] * P + ix[i]], B = g[ix[j] * P + ix1[i]], C = g[ix1[j] * P + ix[i]], D = g[ix1[j] * P + ix1[i]], u = A + (B - A) * f[i]; h[j * N + i] += a * (u + (C + (D - C) * f[i] - u) * f[j]); } }
  const t = new THREE.DataTexture(Uint8Array.from(h, v => v * 255), N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export class CityMaterial {
  readonly uniforms: Record<string, THREE.IUniform>; private solid: THREE.Material[] = []; private far: THREE.Material[] = []; private leaves: THREE.Material[] = []; private arr: THREE.DataArrayTexture[] = []; loaded = 0; /** 着色器已编译好，可以显示 */ ready = false; compileMs = 0; private begun = false;
  constructor(private w: World) {
    const st = new THREE.DataTexture(styleTable(), 5, STYN.length, THREE.RGBAFormat, THREE.FloatType); st.needsUpdate = true;
    const mk = (srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(TEX * TEX * 4 * LAYERS.length), TEX, TEX, LAYERS.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = srgb ? 4 : 2; return t; };
    this.arr = [mk(true), mk(false), mk(false)]; const lay = LAYERS.map(() => new THREE.Vector4(.4, .4, .4, 2.4));
    const nz = new Uint8Array(65536), r = rng(0x5eed); for (let i = 0; i < nz.length; i++) nz[i] = r() * 256; const nt = new THREE.DataTexture(nz, 256, 256, THREE.RedFormat); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = nt.magFilter = THREE.LinearFilter; nt.needsUpdate = true; const ft = fbm();
    this.uniforms = { uSty: { value: st }, uNz: { value: nt }, uFb: { value: ft }, uC: { value: this.arr[0] }, uN: { value: this.arr[1] }, uR: { value: this.arr[2] }, uLay: { value: lay }, uReady: { value: 0 }, uDay: { value: 1 }, uCityT: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) } };
    for (let i = 0; i <= STEPS * 2; i++) { const f = i === STEPS * 2 ? undefined : (i % STEPS + 1) / (STEPS + 1) * (i < STEPS ? 1 : -1); this.solid.push(this.make(f, false)); this.far.push(this.make(f, false, true)); this.leaves.push(this.make(f, true)); }
  }
  /** 编译着色器、读贴图。和引擎启动错开，免得两边的内存峰值叠在一起 */
  start() { if (this.begun) return; this.begun = true; void this.load(); void this.warm(); }
  /** 后台并行编译四个着色器变体。渲染目标的色彩空间要与正式画面一致，否则会得到另一份程序，进城时再卡一次 */
  private async warm() {
    const { renderer, scene } = this.w, t0 = performance.now(), g = new THREE.Group(), e = new THREE.BufferGeometry(), a = (n: string, s: number) => e.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * s), s)); a('position', 3); a('normal', 4); a('aU', 2); a('aA', 4); a('aB', 4); a('aC', 4);
    for (const m of [this.far[STEPS * 2], this.far[0], this.solid[STEPS * 2], this.solid[0], this.leaves[STEPS * 2], this.leaves[0]]) g.add(new THREE.Mesh(e, m)); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const done = renderer.compileAsync(g, new THREE.PerspectiveCamera(), scene); renderer.setRenderTarget(old);
    try { await done; } catch (e) { console.error('城市着色器', e); } this.compileMs = Math.round(performance.now() - t0); this.ready = true; e.dispose(); rt.dispose();
  }
  private make(fade: number | undefined, leaf: boolean, far = false) {
    const m = new THREE.MeshStandardMaterial({ side: leaf ? THREE.DoubleSide : THREE.FrontSide }), U = this.uniforms; if (fade !== undefined) (m as any).defines = { ...(m as any).defines, CITY_FADE: 1 }; if (far) (m as any).defines = { ...(m as any).defines, CITY_FAR: 1 }; const f = { value: fade ?? 1 };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uFade: f });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define NLAY ${LAYERS.length}\n#define SI_PANEL ${SI.panel}\n` + FRAG_PARS).replace('#include <color_fragment>', FRAG)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cMetal;').replace('#include <normal_fragment_maps>', 'normal=cN;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=cEm;')
        // 玻璃上的太阳高光会超出半精度范围变成无穷大，泛光再把它扩散成黑斑，所以输出前限幅
        .replace('#include <opaque_fragment>', 'for(int i=0;i<3;i++){float v=outgoingLight[i];uint q=floatBitsToUint(v);if(q==0x7f800000u)outgoingLight[i]=120.;else if((q&0x7f800000u)==0x7f800000u||v<0.)outgoingLight[i]=diffuseColor[i]*.1;}outgoingLight=min(outgoingLight,vec3(120.));\n#include <opaque_fragment>').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=cAO;reflectedLight.indirectSpecular*=cAO;'); };
    m.customProgramCacheKey = () => 'city' + (fade !== undefined ? 'F' : '') + (leaf ? 'L' : '') + (far ? 'D' : ''); return m;
  }
  /** fade：1 完整；0–1 淡入；负数为与之互补的淡出 */
  get(fade: number, leaf = false, far = false): THREE.Material { const L = leaf ? this.leaves : far ? this.far : this.solid; if (fade >= 1) return L[STEPS * 2]; const k = Math.max(0, Math.min(STEPS - 1, Math.round(Math.abs(fade) * (STEPS + 1)) - 1)); return L[fade < 0 ? STEPS + k : k]; }
  /** 读贴图、上传，然后放掉内存里的副本（约 70 MB）。显卡上下文恢复后要重新来一遍 */
  async load(lay: THREE.Vector4[] = this.uniforms.uLay.value) {
    this.uniforms.uReady.value = 0; for (const t of this.arr) t.image.data ??= new Uint8Array(TEX * TEX * 4 * LAYERS.length); const { assets, jobs } = this.w, info = await assets.json<Record<string, { metres?: number; avg?: number[] }>>('assets/tex/tex.json') ?? {}; await Promise.all(LAYERS.map(async (n, i) => { const q = info[n] ?? {}; if (q.avg) lay[i].set(q.avg[0], q.avg[1], q.avg[2], q.metres ?? 2.4); else lay[i].set(.12, .2, .05, 1);
      await Promise.all((['c', 'n', 'o'] as const).map(async (s, k) => { if (CUT.includes(n) && k) return; try { const buf = await assets.bytes(`assets/tex/${n}_${s}.webp`), r = await jobs.run<{ px: Uint8Array; avg?: number[] }>('scenes:tex', { buf, cut: CUT.includes(n) ? n : '', size: TEX }, { priority: 70, transfer: [buf] }); (this.arr[k].image.data as Uint8Array).set(r.px, i * TEX * TEX * 4); if (r.avg) lay[i].set(r.avg[0], r.avg[1], r.avg[2], 1); this.loaded++; } catch (e) { console.error('城市贴图', n, s, e); } })); }));
    // 三张数组分三帧上传，全部到齐再打开开关
    this.arr.forEach(t => jobs.upload(() => { t.needsUpdate = true; this.w.renderer.initTexture(t); (t.image as { data: Uint8Array | null }).data = null; }, -1)); jobs.upload(() => { this.uniforms.uReady.value = 1; }, -2);
  }
  update(day: number, sunView: THREE.Vector3, time: number) { this.uniforms.uDay.value = day; (this.uniforms.uSunV.value as THREE.Vector3).copy(sunView); this.uniforms.uCityT.value = time; }
  dispose() { for (const m of [...this.solid, ...this.far, ...this.leaves]) m.dispose(); for (const t of this.arr) t.dispose(); (this.uniforms.uSty.value as THREE.Texture).dispose(); (this.uniforms.uNz.value as THREE.Texture).dispose(); (this.uniforms.uFb.value as THREE.Texture).dispose(); }
}
