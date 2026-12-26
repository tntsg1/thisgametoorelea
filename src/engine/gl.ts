// 直接管理的纹理数组和全屏通道。Three.js 不方便逐层更新带分级的数组，所以这里自己建，再用 ExternalTexture 交给材质。
import * as THREE from 'three';
export interface ArrSpec { internal: number; format: number; type: number; w: number; h?: number; layers: number; levels?: number; filter: 'nearest' | 'linear' | 'trilinear'; repeat?: boolean; aniso?: number; bytes: number; /** 压缩格式：每个 4×4 块的字节数，此时 format、type 不用 */ block?: number }
export class TexArray {
  readonly tex: THREE.ExternalTexture; readonly bytes: number; readonly t: WebGLTexture;
  constructor(private r: THREE.WebGLRenderer, readonly s: ArrSpec) {
    const gl = r.getContext() as WebGL2RenderingContext, A = gl.TEXTURE_2D_ARRAY, L = s.levels ?? 1; this.t = gl.createTexture()!; r.state.bindTexture(A, this.t as any);
    gl.texStorage3D(A, L, s.internal, s.w, s.h ?? s.w, s.layers); const f = s.filter === 'nearest' ? gl.NEAREST : gl.LINEAR, w = s.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, s.filter === 'trilinear' ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(A, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(A, gl.TEXTURE_WRAP_S, w); gl.texParameteri(A, gl.TEXTURE_WRAP_T, w);
    if (s.aniso) { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(A, e.TEXTURE_MAX_ANISOTROPY_EXT, s.aniso); }
    this.tex = new THREE.ExternalTexture(this.t as any); let b = s.w * (s.h ?? s.w) * s.layers * s.bytes; this.bytes = L > 1 ? b * 4 / 3 : b;
  }
  /** 压缩格式：data 依次存放各级缩小图，一次放好一整层 */
  putAll(layer: number, data: Uint8Array) { const { s, r } = this, gl = r.getContext() as WebGL2RenderingContext, st = r.state as any; st.bindTexture(gl.TEXTURE_2D_ARRAY, this.t); st.pixelStorei(gl.UNPACK_ALIGNMENT, 1); st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); for (let i = 0, o = 0; i < (s.levels ?? 1); i++) { const w = Math.max(1, s.w >> i), n = Math.ceil(w / 4) ** 2 * s.block!; gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, layer, w, w, 1, s.internal, data.subarray(o, o + n)); o += n; } }
  put(layer: number, data: ArrayBufferView, level = 0) { const { s, r } = this, gl = r.getContext() as WebGL2RenderingContext, st = r.state as any, w = Math.max(1, s.w >> level), h = Math.max(1, (s.h ?? s.w) >> level); st.bindTexture(gl.TEXTURE_2D_ARRAY, this.t); st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layer, w, h, 1, s.format, s.type, data as any); }
  mips() { const gl = this.r.getContext() as WebGL2RenderingContext; this.r.state.bindTexture(gl.TEXTURE_2D_ARRAY, this.t as any); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  /** 换成另一个层数的数组：from 里列出的旧层在显卡上依次复制到第 0、1、2… 层，不给就全部照搬。返回新数组并释放旧的 */
  grown(layers: number, from = Array.from({ length: Math.min(this.s.layers, layers) }, (_, i) => i)): TexArray {
    const { r, s } = this, gl = r.getContext() as WebGL2RenderingContext, n = new TexArray(r, { ...s, layers }), fb = gl.createFramebuffer(), old = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, n.t as any);
    for (let l = 0; l < (s.levels ?? 1); l++) for (let i = 0; i < from.length; i++) { gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.t, l, from[i]); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, i, 0, 0, Math.max(1, s.w >> l), Math.max(1, (s.h ?? s.w) >> l)); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old); gl.deleteFramebuffer(fb); this.dispose(); return n;
  }
  dispose() { (this.r.getContext() as WebGL2RenderingContext).deleteTexture(this.t); this.tex.dispose(); }
}
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), VS = 'out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
/** 全屏通道。片元着色器用 v（0–1）和自己声明的输出。 */
export class Pass {
  readonly mat: THREE.ShaderMaterial; private scene = new THREE.Scene(); private static all: Pass[] = [];
  /** 把建好的全屏步骤都先编译完，避免飞行途中第一次用到时卡住 */
  static warm(r: THREE.WebGLRenderer) { return Promise.all(Pass.all.map(p => r.compileAsync(p.scene, cam))); }
  constructor(fs: string, readonly u: Record<string, THREE.IUniform>, opt: THREE.ShaderMaterialParameters = {}, defines: Record<string, unknown> = {}) {
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float;precision highp sampler2DArray;precision highp sampler3D;in vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, defines: defines as any, ...opt });
    const m = new THREE.Mesh(tri, this.mat); m.frustumCulled = false; this.scene.add(m); Pass.all.push(this);
  }
  private static list: string[] = [];
  /** 登记启动时就要当场算完的着色器，返回原样。ahead() 会把它们一起提交编译；逐个当场编译的话，主线程要干等好几秒 */
  static once(fs: string) { Pass.list.push(fs); return fs; }
  /** 一起提交，全部编译好才完成。返回的函数在用完以后释放。程序按源码共用，之后用同样源码建的通道不用再编译 */
  static ahead(r: THREE.WebGLRenderer): Promise<() => void> { const t = target(4, 4), old = r.getRenderTarget(); r.setRenderTarget(t); const ps = Pass.list.map(s => new Pass(s, {})), all = Pass.warm(r); r.setRenderTarget(old); return all.then(() => () => { for (const p of ps) p.dispose(); t.dispose(); }); }
  /** 一次写好几张图的着色器：Chrome 预编译时只按一张图准备，第一次真画的时候要在显卡主线程上重编一遍，画面停三四秒。所以加载时等它编译好，就往一张小图上先画一次。o 是全屏通道或者一个网格，n 是几张图 */
  static async prime(r: THREE.WebGLRenderer, o: Pass | THREE.Object3D, n: number) { const s = o instanceof Pass ? o.scene : new THREE.Scene().add(o); await r.compileAsync(s, cam); const old = r.getRenderTarget(), t = new THREE.WebGLRenderTarget(4, 4, { count: n, depthBuffer: false }); const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined, c = g?.instanceCount; if (g && !c) g.instanceCount = 1; /* 一个都不画的话不算数 */ Pass.now(() => { r.setRenderTarget(t); r.render(s, cam); }); if (g && !c) g.instanceCount = c!; r.setRenderTarget(old); t.dispose(); }
  /** 只用一次的通道用完后释放，也不再参加预编译 */
  dispose() { this.mat.dispose(); const i = Pass.all.indexOf(this); if (i >= 0) Pass.all.splice(i, 1); }
  /** 全屏通道的结果会被别的步骤用到，必须当场画出来，不走闸门 */ static gate?: { on: boolean; waiting: number; ready(m: THREE.Material): boolean };
  /** 一次性的计算（环境光、预算贴图）必须当场画完：闸门开着会把还没编译好的那一步跳过去，结果是全黑，而且不会再算第二次 */
  static now<T>(f: () => T): T { const g = Pass.gate, on = g?.on; if (g) g.on = false; try { return f(); } finally { if (g) g.on = on!; } }
  run(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null, layer = 0, level = 0) { const g = Pass.gate, on = g?.on; if (g) g.on = false; r.setRenderTarget(to, layer, level); r.render(this.scene, cam); if (g) g.on = on!; }
}
/** 只带颜色的帧缓冲，指向主画面的颜色贴图。这样叠加时可以读主画面的深度 */
export class Paint {
  readonly out = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); private fb?: WebGLFramebuffer; private last?: WebGLTexture;
  constructor(private r: THREE.WebGLRenderer) {}
  bind(rt: THREE.WebGLRenderTarget): THREE.WebGLRenderTarget {
    const { r, out } = this, gl = r.getContext() as WebGL2RenderingContext, t = (r.properties.get(rt.texture) as any).__webglTexture as WebGLTexture; if (t === this.last && out.width === rt.width && out.height === rt.height) return out; this.last = t; this.fb ??= gl.createFramebuffer()!; const old = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, old);
    out.width = rt.width; out.height = rt.height; out.viewport.set(0, 0, rt.width, rt.height); out.scissor.set(0, 0, rt.width, rt.height); (r as any).setRenderTargetFramebuffer(out, this.fb); return out;
  }
}
/** 建一个 2D 渲染目标，默认半浮点、线性、不带深度 */
export const target = (w: number, h: number, o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });

type Item = { groupOrder: number; renderOrder: number; z: number; id: number; material: { id: number } };
/**
 * 绘制顺序：先按 renderOrder，再不透明由近到远、透明由远到近。
 * Three.js 在反向深度下会把排好的列表整个倒过来，renderOrder 也跟着倒；这里预先取反抵消掉。
 */
export function sorts(reversed: boolean) {
  const s = reversed ? -1 : 1, order = (a: Item, b: Item) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder, near = (a: Item, b: Item) => (a.z - b.z) * s;
  return { opaque: (a: Item, b: Item) => s * (order(a, b) || a.material.id - b.material.id || near(a, b) || a.id - b.id), transparent: (a: Item, b: Item) => s * (order(a, b) || near(b, a) || a.id - b.id) };
}
