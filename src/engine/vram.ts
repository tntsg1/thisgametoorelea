// 显存登记：截获所有分配和释放显存的 WebGL 调用，按真实尺寸和格式累计。引擎、场景、标注、Three.js 自己建的都算在内。
// 驱动和浏览器的额外开销（着色器、命令缓冲、对齐）不在其中，所以显卡进程的总内存会比这里大。
export interface Alloc { kind: 'tex' | 'rb' | 'buf'; w: number; h: number; d: number; levels: number; fmt: number; bytes: number }
/** 每像素字节数；压缩格式按 4×4 块折算 */
const BPP: Record<number, number> = {
  0x8229: 1, 0x822B: 2, 0x8051: 4, 0x8058: 4, 0x8C43: 4, 0x8C41: 4, 0x8D62: 2, 0x8056: 2, 0x8057: 2, 0x8059: 4, 0x8C3A: 4, 0x8C3D: 4, 0x822D: 2, 0x822F: 4, 0x881A: 8, 0x881B: 8, 0x822E: 4, 0x8230: 8, 0x8814: 16, 0x8F98: 2, 0x822A: 2,
  0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x8232: 1, 0x8234: 2, 0x8236: 4, 0x8238: 2, 0x823A: 4, 0x823C: 8, 0x8D7C: 4, 0x8D76: 8, 0x8D70: 16, 0x8F97: 4, 0x8F9B: 8, 0x1908: 4, 0x1907: 4, 0x1903: 1, 0x8227: 2,
  0x83F0: .5, 0x83F1: .5, 0x8C4C: .5, 0x8C4D: .5, 0x83F2: 1, 0x83F3: 1, 0x8C4E: 1, 0x8C4F: 1, 0x8DBB: .5, 0x8DBC: .5, 0x8DBD: 1, 0x8DBE: 1, 0x8E8C: 1, 0x8E8D: 1, 0x8E8E: 1, 0x8E8F: 1,
};
const BLOCK = (f: number) => (BPP[f] ?? 4) <= 1 && f >= 0x83F0 && f !== 0x8C43 && f !== 0x8C41 && !(f >= 0x8D00 && f < 0x8DBB);
export const sizeOf = (f: number, w: number, h: number, d: number, levels: number, array = false) => { let s = 0; for (let i = 0; i < levels; i++) { const a = Math.max(1, w >> i), b = Math.max(1, h >> i), c = array ? d : Math.max(1, d >> i); s += (BLOCK(f) ? Math.ceil(a / 4) * Math.ceil(b / 4) * 16 : a * b) * c * (BPP[f] ?? 4); } return s; };
export class Vram {
  readonly live = new Map<object, Alloc>(); total = 0; peak = 0;
  constructor(gl: WebGL2RenderingContext) {
    const g = gl as any, bindT: Record<number, number> = { [gl.TEXTURE_2D]: gl.TEXTURE_BINDING_2D, [gl.TEXTURE_2D_ARRAY]: gl.TEXTURE_BINDING_2D_ARRAY, [gl.TEXTURE_3D]: gl.TEXTURE_BINDING_3D, [gl.TEXTURE_CUBE_MAP]: gl.TEXTURE_BINDING_CUBE_MAP }, cube = (t: number) => t >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && t <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z;
    const set = (o: object | null, a: Alloc) => { if (!o) return; const p = this.live.get(o); this.total += a.bytes - (p?.bytes ?? 0); this.live.set(o, a); if (this.total > this.peak) this.peak = this.total; }, del = (o: object | null) => { const p = o && this.live.get(o); if (p) { this.total -= p.bytes; this.live.delete(o); } };
    const wrap = (n: string, f: (a: any[]) => void) => { const o = g[n]; if (o) g[n] = (...a: any[]) => { const r = o.apply(gl, a); f(a); return r; }; };
    const tex = (t: number, levels: number, fmt: number, w: number, h: number, d: number) => set(gl.getParameter(bindT[t] ?? gl.TEXTURE_BINDING_2D), { kind: 'tex', w, h, d: t === gl.TEXTURE_CUBE_MAP ? 6 : d, levels, fmt, bytes: sizeOf(fmt, w, h, t === gl.TEXTURE_CUBE_MAP ? 6 : d, levels, t !== gl.TEXTURE_3D) });
    wrap('texStorage2D', ([t, l, f, w, h]) => tex(t, l, f, w, h, 1)); wrap('texStorage3D', ([t, l, f, w, h, d]) => tex(t, l, f, w, h, d));
    // 不定型贴图：第 0 级决定大小，之后每一级累加
    const image = (t: number, l: number, f: number, w: number, h: number, d: number) => { const k = cube(t) ? gl.TEXTURE_CUBE_MAP : t, o = gl.getParameter(bindT[k] ?? gl.TEXTURE_BINDING_2D), b = sizeOf(f, w, h, d, 1, true), p = this.live.get(o); set(o, l || (cube(t) && t !== gl.TEXTURE_CUBE_MAP_POSITIVE_X) ? { ...(p ?? { kind: 'tex', w, h, d, fmt: f }), levels: l + 1, bytes: (p?.bytes ?? 0) + b } as Alloc : { kind: 'tex', w, h, d, levels: 1, fmt: f, bytes: b }); };
    wrap('texImage2D', a => { const [t, l, f] = a, s = a.length > 6 ? undefined : a[5]; image(t, l, f, s ? s.videoWidth ?? s.width ?? 1 : a[3], s ? s.videoHeight ?? s.height ?? 1 : a[4], 1); });
    wrap('texImage3D', ([t, l, f, w, h, d]) => image(t, l, f, w, h, d)); wrap('compressedTexImage2D', ([t, l, f, w, h]) => image(t, l, f, w, h, 1)); wrap('compressedTexImage3D', ([t, l, f, w, h, d]) => image(t, l, f, w, h, d));
    wrap('generateMipmap', ([t]) => { const o = gl.getParameter(bindT[t] ?? gl.TEXTURE_BINDING_2D), p = this.live.get(o); if (p && p.levels === 1) { const n = Math.floor(Math.log2(Math.max(p.w, p.h))) + 1; set(o, { ...p, levels: n, bytes: sizeOf(p.fmt, p.w, p.h, p.d, n, t !== gl.TEXTURE_3D) }); } });
    const rb = (f: number, w: number, h: number, s: number) => set(gl.getParameter(gl.RENDERBUFFER_BINDING), { kind: 'rb', w, h, d: s, levels: 1, fmt: f, bytes: sizeOf(f, w, h, s, 1, true) });
    wrap('renderbufferStorage', ([, f, w, h]) => rb(f, w, h, 1)); wrap('renderbufferStorageMultisample', ([, s, f, w, h]) => rb(f, w, h, Math.max(1, s)));
    const bindB: Record<number, number> = { [gl.ARRAY_BUFFER]: gl.ARRAY_BUFFER_BINDING, [gl.ELEMENT_ARRAY_BUFFER]: gl.ELEMENT_ARRAY_BUFFER_BINDING, [gl.UNIFORM_BUFFER]: gl.UNIFORM_BUFFER_BINDING, [gl.PIXEL_PACK_BUFFER]: gl.PIXEL_PACK_BUFFER_BINDING, [gl.PIXEL_UNPACK_BUFFER]: gl.PIXEL_UNPACK_BUFFER_BINDING, [gl.COPY_WRITE_BUFFER]: gl.COPY_WRITE_BUFFER_BINDING };
    wrap('bufferData', a => { const n = typeof a[1] === 'number' ? a[1] : a[4] ? a[4] * a[1].BYTES_PER_ELEMENT : a[1]?.byteLength ?? 0; set(bindB[a[0]] ? gl.getParameter(bindB[a[0]]) : null, { kind: 'buf', w: n, h: 1, d: 1, levels: 1, fmt: 0, bytes: n }); });
    for (const n of ['deleteTexture', 'deleteBuffer', 'deleteRenderbuffer']) wrap(n, ([o]) => del(o));
  }
  /** 按尺寸和格式归并后的清单，大的在前，供调试 */
  list() { const m = new Map<string, { n: number; bytes: number }>(); for (const a of this.live.values()) { const k = a.kind === 'buf' ? 'buf' : `${a.kind} ${a.w}x${a.h}x${a.d} L${a.levels} 0x${a.fmt.toString(16)}`, p = m.get(k) ?? { n: 0, bytes: 0 }; p.n++; p.bytes += a.bytes; m.set(k, p); } return [...m].sort((a, b) => b[1].bytes - a[1].bytes).map(([k, v]) => `${(v.bytes / 1048576).toFixed(1)}MB ×${v.n} ${k}`); }
}
