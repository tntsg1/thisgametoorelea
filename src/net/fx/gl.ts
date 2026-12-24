// 端点云自己的小画布：只有一个 WebGL2 上下文，换页时整块搬到新页面里，里面的画面接着动，不重新来。
export type M4 = Float32Array;
export interface Eye { /** 看向哪里 */ t: [number, number, number]; dist: number; /** 方位角、俯角（弧度） */ yaw: number; pitch: number }
export const persp = (f: number, a: number, n: number, z: number): M4 => { const k = 1 / Math.tan(f / 2); return new Float32Array([k / a, 0, 0, 0, 0, k, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]); };
export const mul = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const eyeAt = (e: Eye): [number, number, number] => [e.t[0] + Math.sin(e.yaw) * Math.cos(e.pitch) * e.dist, e.t[1] + Math.sin(e.pitch) * e.dist, e.t[2] + Math.cos(e.yaw) * Math.cos(e.pitch) * e.dist];
/** 视图矩阵。返回矩阵和镜头的右、上、后三个方向 */
export const look = (e: Eye) => { const p = eyeAt(e), sy = Math.sin(e.yaw), cy = Math.cos(e.yaw), sp = Math.sin(e.pitch), cp = Math.cos(e.pitch), R = [cy, 0, -sy], B = [sy * cp, sp, cy * cp], U = [-sy * sp, cp, -cy * sp], d = (v: number[]) => -(v[0] * p[0] + v[1] * p[1] + v[2] * p[2]); return { p, R, U, B, m: new Float32Array([R[0], U[0], B[0], 0, R[1], U[1], B[1], 0, R[2], U[2], B[2], 0, d(R), d(U), d(B), 1]) as M4 }; };
export const rgb = (c: string): [number, number, number] => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number];

export class GL {
  readonly el = document.createElement('canvas'); readonly g: WebGL2RenderingContext; w = 1; h = 1; r = 1; lost = false; private progs = new Map<string, { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }>();
  constructor() {
    this.g = this.el.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' })!; if (!this.g) throw new Error('没有 WebGL2');
    this.el.addEventListener('webglcontextlost', () => { this.lost = true; });
  }
  /** 跟着外框改大小。大小变了返回 true */
  fit(): boolean { const r = Math.min(2, devicePixelRatio || 1), w = this.el.clientWidth, h = this.el.clientHeight, W = Math.max(1, Math.round(w * r)), H = Math.max(1, Math.round(h * r)); this.w = w; this.h = h; this.r = r; if (this.el.width === W && this.el.height === H) return false; this.el.width = W; this.el.height = H; return true; }
  prog(name: string, vs: string, fs: string) {
    const old = this.progs.get(name); if (old) return old; const g = this.g, p = g.createProgram()!, head = '#version 300 es\nprecision highp float;\n';
    for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]] as const) { const q = g.createShader(t)!; g.shaderSource(q, head + s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) console.error('端点云着色器', name, g.getShaderInfoLog(q)); g.attachShader(p, q); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) console.error('端点云着色器', name, g.getProgramInfoLog(p)); const u: Record<string, WebGLUniformLocation | null> = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number; for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i)!.name.replace(/\[0\]$/, ''); u[a] = g.getUniformLocation(p, a); }
    const q = { p, u }; this.progs.set(name, q); return q;
  }
  /** 一个顶点缓冲。at：[槽位, 几个数, 从第几个数开始]；each 为 1 时每个实例走一格 */
  vao(d: Float32Array, stride: number, at: [number, number, number][], each = 0) { const g = this.g, v = g.createVertexArray()!, b = g.createBuffer()!; g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); for (const [s, n, o] of at) { g.enableVertexAttribArray(s); g.vertexAttribPointer(s, n, g.FLOAT, false, stride * 4, o * 4); if (each) g.vertexAttribDivisor(s, each); } g.bindVertexArray(null); return { v, b, n: d.length / stride }; }
}
