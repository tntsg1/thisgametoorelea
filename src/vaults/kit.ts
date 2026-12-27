// 避难所建模工具（在 Worker 里运行）：合并网格、墙体开洞、重复设备的实例、灯具和遮挡登记（光照在 bake.ts 里算）。坐标单位米，y 向上，x 向东，z 向南。
import { rng } from '../shared/noise.ts';
import type { Light, Region } from './bake.ts';

/** 贴图层，顺序与 view.ts 里载入的贴图一致 */
export const enum M { Panel, Concrete, Worn, Tile, Plaster, Metal, Rust, Rock, Dirt, Asphalt, Wood, Plain, Leaf, Gravel, Sign, Floor, Fabric, /** 菌体：湿滑、有脉络，颜色由顶点色定，见 view.ts */ Flesh, /** 实拍的砖墙，一皮砖 7.5 厘米 */ Brick }
export type RGB = [number, number, number];
/** 人物的头、颈、手：时装店模特的浅灰白，全世界一致（用户要求：人和仿生人都不画五官） */ export const PALE: RGB = [.77, .765, .75];
/** 细节级别：0 结构，1 家具设备，2 管线小件 */
export type Lod = 0 | 1 | 2;
export interface Chunk { key: string; lod: Lod; /** 只在这些章号之间存在 */ when?: [number, number]; pos: Float32Array; nor: Int8Array; uv: Float32Array; col: Uint8Array; /** 遮蔽、是否朝向岩体、动画种类、动画相位 */ ext: Uint8Array; idx: Uint32Array; /** 索引的前 base 个是主体，后面是只在近处画的倒角，再往后是很远时代替主体的几级简形，见 far */ base: number; /** 各级简形：[索引个数, 单件半径小于多少像素时用]，从最粗的开始 */ far: [number, number][]; centre: [number, number, number]; radius: number; /** 用哪一份光照 */ region: number; /** 透明的面：玻璃和全息影像 */ glass?: boolean; /** 重复摆放的设备：每件一个 4×4 矩阵（列主序）；几何以设备自己为原点 */ inst?: Float32Array; /** 单件的半径，远处按它决定画不画 */ size: number; /** 几何内容的指纹：指纹相同的实例，不管在哪一层都共用一份显存 */ same?: string }
interface Buf { p: number[]; n: number[]; u: number[]; c: number[]; f: number[]; i: number[]; j: number[]; /** 远处的简形和它的第一个顶点 */ q?: number[]; q0?: number; when?: [number, number]; lod: Lod; key: string; glass?: boolean }
interface Proto { bufs: Map<string, Buf>; occ: number[]; lights: Light[]; glow: number[]; tally: [string, number][] }
/** 动画种类：1 状态灯慢闪，2 数据灯乱闪，3 缓慢起伏的辉光，4 传送带，5 炉火，6 滚动的屏幕，7 扫描线，8 流动的液体，9 竖井里各层各间的灯（亮不亮由 Level.lamps 定），10 虫壳的虹彩，11 电弧焊，12 地下城市的窗（窗后画出一间屋子），13 标本罐里发光的培养液，只画朝里的一面，14 触须蠕动（贴图纵坐标是离根部的米数，根部不动），15 菌壁一起一伏，16 心跳（冠军研究所的伪母巢）。14–16 移动的是顶点，菌体枯死后停下 */
export type Anim = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16;
/** 简形的级别：[单件半径分成几格, 半径小于多少像素时用]。一格约合一个像素，换上去看不出来 */
const FAR = [[7, 8], [16, 18], [34, 38]] as const;
/** 把落在同一格里的顶点并成一个，去掉缩没了的、翻了面的和重复的三角形。只换索引，不加顶点；朝向、材质、颜色不同的不并 */
export function shrink(b: { p: number[]; n: number[]; c: number[]; i: number[] }, cell: number): number[] {
  const n = b.p.length / 3, P = b.p, C = new Int32Array(n), ids = new Map<number, number>(), sum: number[] = []; for (let v = 0; v < n; v++) { const k = ((Math.floor(P[v * 3] / cell) + 65536) * 131072 + Math.floor(P[v * 3 + 1] / cell) + 65536) * 131072 + Math.floor(P[v * 3 + 2] / cell) + 65536; let c = ids.get(k); if (c === undefined) { ids.set(k, c = ids.size); sum.push(0, 0, 0, 0); } C[v] = c; for (let a = 0; a < 3; a++) sum[c * 4 + a] += P[v * 3 + a]; sum[c * 4 + 3]++; }
  // 每格选离平均位置最近的顶点作代表，格里各个朝向再各取离代表最近的，棱上不会裂开
  const m = ids.size, best = new Int32Array(m).fill(-1), bd = new Float64Array(m).fill(1e30), d2 = (v: number, x: number, y: number, z: number) => (P[v * 3] - x) ** 2 + (P[v * 3 + 1] - y) ** 2 + (P[v * 3 + 2] - z) ** 2; for (let v = 0; v < n; v++) { const c = C[v], w = sum[c * 4 + 3], d = d2(v, sum[c * 4] / w, sum[c * 4 + 1] / w, sum[c * 4 + 2] / w); if (d < bd[c]) { bd[c] = d; best[c] = v; } }
  const kind = new Map<string, number>(), key: string[] = [], dist = new Map<string, number>(); for (let v = 0; v < n; v++) { const x = b.n[v * 4], y = b.n[v * 4 + 1], z = b.n[v * 4 + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), f = ax > ay && ax > az ? x > 0 ? 0 : 1 : ay > az ? y > 0 ? 2 : 3 : z > 0 ? 4 : 5, k = key[v] = `${C[v]},${f},${b.n[v * 4 + 3]},${Math.round(b.c[v * 4] * 5)},${Math.round(b.c[v * 4 + 1] * 5)},${Math.round(b.c[v * 4 + 2] * 5)},${Math.round(b.c[v * 4 + 3] * 4)}`, q = best[C[v]], d = d2(v, P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); if (d < (dist.get(k) ?? 1e30)) { dist.set(k, d); kind.set(k, v); } }
  const out: number[] = [], seen = new Set<string>(), N = (a: number, c: number, d: number) => { const u = [0, 1, 2].map(i => P[c * 3 + i] - P[a * 3 + i]), w = [0, 1, 2].map(i => P[d * 3 + i] - P[a * 3 + i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
  for (let i = 0; i < b.i.length; i += 3) { const a = b.i[i], c = b.i[i + 1], d = b.i[i + 2]; if (C[a] === C[c] || C[c] === C[d] || C[a] === C[d]) continue; const A = kind.get(key[a])!, B = kind.get(key[c])!, D = kind.get(key[d])!, o = N(a, c, d), q = N(A, B, D), dot = o[0] * q[0] + o[1] * q[1] + o[2] * q[2]; if (dot <= 0 || q[0] ** 2 + q[1] ** 2 + q[2] ** 2 < 1e-14) continue; const t = [A, B, D].sort((x, y) => x - y).join(); if (seen.has(t)) continue; seen.add(t); out.push(A, B, D); }
  return out;
}
const cl = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;
/** 半径小于这个数的设备（人、椅子、台灯）在七层全貌里不画 */
export const SMALL = 1.1;

export class Kit {
  /** 图纸专用：落地的方盒、圆柱平时不带底面，从上往下剖开就什么都不剩；打开后在离地几厘米处补一个底，剖到的才是实心的 */ static solid = false;
  private bufs = new Map<string, Buf>(); private b!: Buf; /** 灯具，交给 bake.ts */ lights: Light[] = []; /** 遮挡盒，格式见 bake.ts */ occ: number[] = []; private protos = new Map<string, Proto>(); private uses = new Map<string, { name: string; when?: [number, number]; m: number[] }>(); private rec = false;
  /** 当前变换：前 9 个是旋转缩放（按行），后 3 个是平移，最后 3 个是各轴缩放平方的倒数（法线用） */ private T = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1]; private stack: number[][] = [];
  /** 灯罩的位置：[中心 x, 中心 z, 半宽, 半深, 宽度方向 x, 宽度方向 z]，给光滑地面算倒影 */ glow: number[] = [];
  /** 要单独显示或隐藏的分区：里面的重复设备也不和别处合并 */ apart: string[] = [];
  /** 省内存：近处的大件（人、整组工位）哪怕一块里只有一件也用实例，不展开进网格。只多几次绘制，给人多、工位多的大楼用 */ lean = false;
  /** share 为真时，少量重复的小件并进网格的门槛放大几倍：放大能省绘制次数，多占一点显存 */ heap = 1; /** 朝向岩体、不受室内灯光照亮的外壳 */ outer = false; /** 动画种类和相位，见 Anim */ anim: Anim = 0; phase = -1;
  /** 方块的倒角宽度，家具层默认打开 */ bev = 0;
  /** 各类设备的件数，用来和原文核对 */ tally: Record<string, number> = {}; count(n: string) { this.tally[n] = (this.tally[n] ?? 0) + 1; }
  mat: M = M.Panel; tint: RGB = [1, 1, 1]; emi = 0; rnd: () => number; zone = 'c'; when?: [number, number];
  constructor(readonly name: string, seed: number) { this.rnd = rng(seed); this.lod(0); }
  /** 发光件带动画。phase 不给就随机 */
  live(a: Anim, fn: () => void, phase = -1) { const s = [this.anim, this.phase] as const; this.anim = a; this.phase = phase < 0 ? this.rnd() : phase; fn(); [this.anim, this.phase] = s; }
  /** 外壳：背对房间、朝向岩体的面 */
  shell(fn: () => void) { const o = this.outer; this.outer = true; fn(); this.outer = o; }
  /** 重复摆放的设备。draw 只在第一次用到这个名字时执行，画出来的几何、灯和遮挡在每个位置复用；同名的必须长得一样 */
  inst(name: string, x: number, y: number, z: number, rot: number, draw: () => void, s = 1) {
    if (this.rec) return this.pose([x, y, z], [0, rot, 0], draw, s); let p = this.protos.get(name);
    if (!p) { const { T, stack, bufs, b, bev, mat, tint, emi, zone, when, occ, lights, glow, tally, outer, rnd } = this; this.T = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1]; this.stack = []; this.bufs = new Map(); this.occ = []; this.lights = []; this.glow = []; this.tally = {}; this.outer = false; this.zone = '*'; this.when = undefined; this.rec = true; let h = 7; for (const c of name) h = h * 31 + c.charCodeAt(0) | 0; this.rnd = rng(h); this.lod(1); draw();
      this.protos.set(name, p = { bufs: this.bufs, occ: this.occ, lights: this.lights, glow: this.glow, tally: Object.entries(this.tally) }); Object.assign(this, { T, stack, bufs, b, bev, mat, tint, emi, zone, when, occ, lights, glow, tally, outer, rnd, rec: false }); }
    const q = p; for (const [n, c] of q.tally) this.tally[n] = (this.tally[n] ?? 0) + c;
    this.pose([x, y, z], [0, rot, 0], () => { const t = this.T, N = this.apart.includes(this.zone) ? `${name}@${this.zone}` : name, k = `${N}|${this.when ?? ''}`; let u = this.uses.get(k); if (!u) this.uses.set(k, u = { name: N, when: this.when, m: [] }); u.m.push(t[0], t[3], t[6], 0, t[1], t[4], t[7], 0, t[2], t[5], t[8], 0, t[9], t[10], t[11], 1); const l = Math.hypot(t[0], t[6]) || 1, c = t[0] / l, e = -t[6] / l, dir = (a: number, b: number): [number, number] => [a * c + b * e, -a * e + b * c];
      if (this.gone) return; if (!this.zone.startsWith('ceil')) for (let i = 0; i < q.occ.length; i += 8) { const o = q.occ, [X, , Z] = this.w(o[i], 0, o[i + 1]), [a, b] = dir(o[i + 4], o[i + 5]); this.occ.push(X, Z, o[i + 2] * l, o[i + 3] * l, a, b, t[10] + o[i + 6] * l, t[10] + o[i + 7] * l); } for (let i = 0; i < q.glow.length; i += 6) { const o = q.glow, [X, , Z] = this.w(o[i], 0, o[i + 1]), [a, b] = dir(o[i + 4], o[i + 5]); this.glow.push(X, Z, o[i + 2], o[i + 3], a, b); }
      for (const g of q.lights) { const [X, Y, Z] = this.w(g.x, g.y, g.z), [a, b] = dir(g.ax, g.az); this.lights.push({ ...g, x: X, y: Y, z: Z, ax: a * l, az: b * l }); } }, s);
  }
  /** 灯光按哪一章的样子烘焙：那时已经搬走或还没出现的东西不挡光、不发光。层里有几种状态时各烘一份，见 spec.ts 的 Level.lit */ state = 630;
  private get gone() { const w = this.when; return !!w && (this.state < w[0] || this.state > w[1]); }
  lod(l: Lod) { const k = `${this.name}|${this.zone}|${l}|${this.when ?? ''}`; let b = this.bufs.get(k); if (!b) this.bufs.set(k, b = { p: [], n: [], u: [], c: [], f: [], i: [], j: [], when: this.when, lod: l, key: k }); this.b = b; this.bev = l === 1 ? .012 : 0; return this; }
  /** 临时换到别的区域、级别、时期去画，画完回到原来的状态 */
  aside(fn: () => void) { const o = [this.zone, this.when, this.b, this.bev, this.mat, this.tint, this.emi] as const; fn(); [this.zone, this.when, this.b, this.bev, this.mat, this.tint, this.emi] = o; }
  /** 只在近处画的小件：临时切到第 2 级 */
  near(fn: () => void) { const b = this.b, e = this.bev, s = [this.mat, this.tint, this.emi] as const; this.lod(2); fn(); this.b = b; this.bev = e; [this.mat, this.tint, this.emi] = s; }
  /** 远到只剩几个像素时代替主体的简形，用在成千上万件的设备上。要在主体之后写，之后这一级不能再加东西 */
  far(fn: () => void) { const b = this.b, e = this.bev, n = this.occ.length, s = [this.mat, this.tint, this.emi] as const; b.q0 = b.p.length / 3; this.b = { ...b, i: b.q = [], j: [] }; this.bev = 0; fn(); this.b = b; this.bev = e; this.occ.length = n; [this.mat, this.tint, this.emi] = s; }
  /** 透明的面：在里面画的四边形都是玻璃（emi 为 0，颜色是玻璃的底色）或全息影像（emi 大于 0，只加亮、不遮挡）。不挡灯光 */
  clear(fn: () => void) { const b = this.b, e = this.bev, n = this.occ.length, s = [this.mat, this.tint, this.emi] as const, k = `${b.key}|透`; let g = this.bufs.get(k); if (!g) this.bufs.set(k, g = { p: [], n: [], u: [], c: [], f: [], i: [], j: [], when: b.when, lod: b.lod, key: k, glass: true }); this.b = g; this.bev = 0; this.mat = M.Plain; fn(); this.b = b; this.bev = e; this.occ.length = n; [this.mat, this.tint, this.emi] = s; }
  /** 标准层：把 fn 画的东西抬高 y 米，归到 wing 这一块；顶棚单独成块 */ private wing = '';
  storey(y: number, wing: string, fn: () => void) { const w = this.wing, T = this.T; this.wing = wing; this.zone = wing; this.lod(0); this.mul([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, y, 0], fn); this.wing = w; this.T = T; }
  /** 切到另一个区块。区块是裁剪和分级加载的单位 */
  /** during 里没写章节的部件，都按这一段算 */ private era?: [number, number];
  /** fn 里画的东西只在这些章之间存在 */ during(w: [number, number], fn: () => void) { const e = this.era, q = this.when; this.era = this.when = w; this.lod(1); fn(); this.era = e; this.when = q; this.lod(1); }
  at(zone: string, l: Lod = 0, when: [number, number] | undefined = this.era) { this.zone = this.wing ? zone.startsWith('ceil') ? 'ceil' + this.wing.slice(1) : this.wing : zone; this.when = when; return this.lod(l); }
  m(mat: M, tint: RGB | number = 1, emi = 0) { this.mat = mat; this.tint = typeof tint === 'number' ? [tint, tint, tint] : tint; this.emi = emi; return this; }
  /** 在平移、绕竖轴旋转后的坐标系里画 */
  put(x: number, y: number, z: number, rot: number, fn: () => void) { const c = Math.cos(rot), s = Math.sin(rot); this.mul([c, 0, s, 0, 1, 0, -s, 0, c, x, y, z], fn); }
  /** 任意姿态：先缩放，再依次绕 x、y、z 轴转，最后平移 */
  pose(p: number[], r: number[], fn: () => void, k: number | number[] = 1) {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0] ?? 0), Math.sin(r[0] ?? 0), Math.cos(r[1] ?? 0), Math.sin(r[1] ?? 0), Math.cos(r[2] ?? 0), Math.sin(r[2] ?? 0)], [a, b, c] = typeof k === 'number' ? [k, k, k] : k;
    this.mul([cy * cz * a, (sx * sy * cz - cx * sz) * b, (cx * sy * cz + sx * sz) * c, cy * sz * a, (sx * sy * sz + cx * cz) * b, (cx * sy * sz - sx * cz) * c, -sy * a, sx * cy * b, cx * cy * c, p[0], p[1], p[2]], fn);
  }
  private mul(b: number[], fn: () => void) { const a = this.T; this.stack.push(a); const t: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) t.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); for (let i = 0; i < 3; i++) t.push(a[i * 3] * b[9] + a[i * 3 + 1] * b[10] + a[i * 3 + 2] * b[11] + a[9 + i]); for (let i = 0; i < 3; i++) t.push(1 / (t[i] ** 2 + t[3 + i] ** 2 + t[6 + i] ** 2 || 1)); this.T = t; fn(); this.T = this.stack.pop()!; }
  w(x: number, y: number, z: number): [number, number, number] { const t = this.T; return [t[0] * x + t[1] * y + t[2] * z + t[9], t[3] * x + t[4] * y + t[5] * z + t[10], t[6] * x + t[7] * y + t[8] * z + t[11]]; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, dark = 1): number {
    const b = this.b, k = b.p.length / 3, t = this.T; b.p.push(t[0] * x + t[1] * y + t[2] * z + t[9], t[3] * x + t[4] * y + t[5] * z + t[10], t[6] * x + t[7] * y + t[8] * z + t[11]); nx *= t[12]; ny *= t[13]; nz *= t[14];
    b.n.push(t[0] * nx + t[1] * ny + t[2] * nz, t[3] * nx + t[4] * ny + t[5] * nz, t[6] * nx + t[7] * ny + t[8] * nz, this.mat); b.u.push(u, v); b.c.push(this.tint[0], this.tint[1], this.tint[2], this.emi); b.f.push(dark * 255, this.outer ? 255 : 0, this.anim, this.anim ? Math.max(0, this.phase) * 255 : 0); return k;
  }
  /** 登记遮挡：以 (x, y, z) 为底面中心、绕竖轴转 rot 的盒子。太细的和只在近处画的不算 */
  mark(x: number, y: number, z: number, hw: number, hd: number, h: number, rot = 0) {
    if (this.b.lod > 1 || this.outer || this.gone || this.zone.startsWith('ceil') || this.mat === M.Leaf && hw < .3 || Math.max(hw, hd, h / 2) < .08 || Math.min(hw, hd) < .006 && h < .3) return; const t = this.T, [X, Y, Z] = this.w(x, y, z);
    if (Math.abs(t[4]) > .97 * Math.hypot(t[1], t[4], t[7])) { const l = Math.hypot(t[0], t[6]) || 1, c0 = t[0] / l, s0 = -t[6] / l, c = Math.cos(rot), s = Math.sin(rot), H = h * Math.abs(t[4]); this.occ.push(X, Z, hw * l, hd * l, c0 * c - s0 * s, -s0 * c - c0 * s, t[4] > 0 ? Y : Y - H, t[4] > 0 ? Y + H : Y); return; }
    // 倾斜的：取八个角的外包盒，略收一点
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9, e = 1e9, f = -1e9; for (const u of [-hw, hw]) for (const v of [0, h]) for (const w of [-hd, hd]) { const p = this.w(x + u, y + v, z + w); a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); e = Math.min(e, p[2]); f = Math.max(f, p[2]); } this.occ.push((a + b) / 2, (e + f) / 2, (b - a) * .4, (f - e) * .4, 1, 0, c + (d - c) * .1, d - (d - c) * .1);
  }
  /** 四边形网格：o 起点，a、b 两条边，按 step 米细分以便承接灯光 */
  quad(o: number[], a: number[], b: number[], step = 99, dark0 = 1) {
    const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]), na = 1, nb = 1; void step; let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; let base = -1;
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const s = i / na, t = j / nb, k = this.v(o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t, o[2] + a[2] * s + b[2] * t, n[0], n[1], n[2], s * la, t * lb, j ? 1 : dark0); if (base < 0) base = k; if (i < na && j < nb) { const q = base + j * (na + 1) + i; this.b.i.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); } }
  }
  /** 一片叶子：根、左、右、尖四个点，法线朝上偏外 */
  leaf(a: number[], b: number[], c: number[], d: number[]) { const n = [d[0] - a[0], (d[1] - a[1]) * 1.4 + .1, d[2] - a[2]], l = Math.hypot(n[0], n[1], n[2]), q = [a, b, c, d].map((p, i) => this.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, p[0] + p[2], p[1] + i * .03, i ? 1 : .55)); this.b.i.push(q[0], q[1], q[2], q[1], q[3], q[2]); }
  /** 直接按顶点号加三角形 */
  tris(...i: number[]) { for (const q of i) this.b.i.push(q); }
  tri(a: number[], b: number[], c: number[]) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, k = this.v(a[0], a[1], a[2], n[0] / l, n[1] / l, n[2] / l, a[0] + a[2], a[1]); this.v(b[0], b[1], b[2], n[0] / l, n[1] / l, n[2] / l, b[0] + b[2], b[1]); this.v(c[0], c[1], c[2], n[0] / l, n[1] / l, n[2] / l, c[0] + c[2], c[1]); this.b.i.push(k, k + 1, k + 2); }
  /** 长方体，(x, y, z) 是底面中心。top、bottom 控制要不要顶面和底面；b 是倒角宽度，倒角面共用六个面的顶点，靠法线插值显得圆润，只在近处画 */
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: { rot?: number; step?: number; bottom?: boolean; top?: boolean; b?: number } = {}) {
    this.mark(x, y, z, w / 2, d / 2, h, o.rot);
    this.put(x, y, z, o.rot ?? 0, () => {
      if (Kit.solid && h > .1 && !(o.bottom ?? y > .3)) this.quad([-w / 2, Math.min(.06, h * .3), -d / 2], [w, 0, 0], [0, 0, d]);
      const X = w / 2, Z = d / 2, s = o.step ?? 99, k = y < .06 && h > .1 ? .7 : 1, bot = o.bottom ?? y > .3, top = o.top !== false, e = o.step && o.b === undefined ? 0 : Math.min(o.b ?? this.bev, Math.min(w, h, d) * .3);
      if (e < .002) { this.quad([-X, 0, Z], [w, 0, 0], [0, h, 0], s, k); this.quad([X, 0, -Z], [-w, 0, 0], [0, h, 0], s, k); this.quad([X, 0, Z], [0, 0, -d], [0, h, 0], s, k); this.quad([-X, 0, -Z], [0, 0, d], [0, h, 0], s, k); if (top) this.quad([-X, h, Z], [w, 0, 0], [0, 0, -d], s); if (bot) this.quad([-X, 0, -Z], [w, 0, 0], [0, 0, d], s); return; }
      const y0 = bot ? e : 0, y1 = top ? h - e : h, a = X - e, c = Z - e, q = (P: number[][], n: number[], uv: (p: number[]) => [number, number]) => { const f = this.b.p.length / 3; for (const p of P) this.v(p[0], p[1], p[2], n[0], n[1], n[2], ...uv(p), p[1] < .02 ? k : 1); this.b.i.push(f, f + 1, f + 2, f, f + 2, f + 3); return f; };
      // 四个侧面，顶点顺序：左下、右下、右上、左上（从外面看）
      const S = [q([[-a, y0, Z], [a, y0, Z], [a, y1, Z], [-a, y1, Z]], [0, 0, 1], p => [p[0] + X, p[1]]), q([[X, y0, c], [X, y0, -c], [X, y1, -c], [X, y1, c]], [1, 0, 0], p => [Z - p[2], p[1]]), q([[a, y0, -Z], [-a, y0, -Z], [-a, y1, -Z], [a, y1, -Z]], [0, 0, -1], p => [X - p[0], p[1]]), q([[-X, y0, -c], [-X, y0, c], [-X, y1, c], [-X, y1, -c]], [-1, 0, 0], p => [p[2] + Z, p[1]])], J = this.b.j, U = top ? q([[-a, h, c], [a, h, c], [a, h, -c], [-a, h, -c]], [0, 1, 0], p => [p[0] + X, p[2] + Z]) : -1, B = bot ? q([[-a, 0, -c], [a, 0, -c], [a, 0, c], [-a, 0, c]], [0, -1, 0], p => [p[0] + X, p[2] + Z]) : -1;
      for (let i = 0; i < 4; i++) { const p = S[i], n = S[(i + 1) % 4]; J.push(p + 1, n, n + 3, p + 1, n + 3, p + 2); if (U >= 0) { const u0 = U + i, u1 = U + (i + 1) % 4; J.push(p + 3, p + 2, u1, p + 3, u1, u0, p + 2, n + 3, u1); } if (B >= 0) { const v0 = B + [3, 2, 1, 0][i], v1 = B + [2, 1, 0, 3][i]; J.push(p, v0, v1, p, v1, p + 1, p + 1, v1, n); } }
    });
  }
  /** 立柱、罐体、圆台。r1 是顶面半径 */
  cyl(x: number, y: number, z: number, r: number, h: number, o: { r1?: number; n?: number; cap?: boolean; bottom?: boolean; step?: number } = {}) {
    const n = o.n ?? 12, r1 = o.r1 ?? r, e = o.cap === false || r1 < .02 ? 0 : Math.min(this.bev, r1 * .3, h * .3), sl = (r - r1) / Math.hypot(h, r - r1 || 1e-9), m = 1; this.mark(x, y, z, r * .89, r * .89, h); this.put(x, y, z, 0, () => {
      const b = this.b.p.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = r + (r1 - r) * j / m; this.v(c * R, h * j / m - (j === m ? e : 0), s * R, c, sl, s, a * r, h * j / m); if (i < n && j < m) { const q = b + j * (n + 1) + i; this.b.i.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
      const under = Kit.solid && !o.bottom && h > .1; for (const top of [true, false]) { if (top ? o.cap === false || r1 < .001 : !o.bottom && !under) continue; const R = top ? r1 - e : r, Y = top ? h : under ? Math.min(.06, h * .3) : 0, rim = this.b.p.length / 3 - n - 1, c = this.v(0, Y, 0, 0, top ? 1 : -1, 0, 0, 0); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; this.v(Math.cos(a) * R, Y, Math.sin(a) * R, 0, top ? 1 : -1, 0, Math.cos(a) * R, Math.sin(a) * R); if (top && e && i < n) this.b.j.push(rim + i, c + i + 1, rim + i + 1, rim + i + 1, c + i + 1, c + i + 2); if (i < n) top ? this.b.i.push(c, c + i + 2, c + i + 1) : this.b.i.push(c, c + i + 1, c + i + 2); } } });
  }
  /** 不规则圆丘：底面贴地的半球，表面起伏，法线平滑 */
  dome(x: number, y: number, z: number, rx: number, ry: number, rz: number, n = 14, m = 6) {
    const f = [0, 1, 2, 3].map(() => this.rnd() * 6.28), base = this.b.p.length / 3; this.put(x, y, z, 0, () => {
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const b = j / m * Math.PI / 2, a = i / n * Math.PI * 2, cb = Math.cos(b), q = 1 + cb * (.16 * Math.sin(a * 2 + f[0]) + .12 * Math.sin(a * 3 + f[1] + b * 2) + .07 * Math.sin(a * 5 + f[2])) + .1 * Math.sin(b * 5 + f[3]) * cb, X = Math.cos(a) * cb, Z = Math.sin(a) * cb, Y = Math.sin(b), nx = X / rx, ny = (Y + .12) / ry, nz = Z / rz, l = Math.hypot(nx, ny, nz); this.v(X * rx * q, Y * ry * q, Z * rz * q, nx / l, ny / l, nz / l, a * (rx + rz) / 2, b * ry, j ? 1 : .5); if (i < n && j < m) { const k = base + j * (n + 1) + i; this.b.i.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } } });
  }
  /** 沿折线的圆管 */
  /** 沿折线的圆管。截面随拐弯转过去，相邻两段在角平分面上对齐，弯头不会断开 */
  pipe(pts: number[][], r: number, n = 6) {
    const P = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) > 1e-4); if (P.length < 2) return; const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], T = P.slice(1).map((b, i) => { const d = [0, 1, 2].map(q => b[q] - P[i][q]), l = Math.hypot(d[0], d[1], d[2]); return [d[0] / l, d[1] / l, d[2] / l, l]; });
    const X = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], t0 = T[0]; let e = X(t0, Math.abs(t0[1]) > .9 ? [1, 0, 0] : [0, 1, 0]); const l0 = Math.hypot(e[0], e[1], e[2]); e = e.map(v => v / l0); const E = [e]; for (let k = 1; k < T.length; k++) { const a = T[k - 1], b = T[k], c = dot(a, b); if (c > -.98) { const w = dot(e, b) / (1 + c), v = e; e = [0, 1, 2].map(q => v[q] - w * (a[q] + b[q])); } E.push(e); }
    const N = T.map((t, k) => { const f = X(t, E[k]); return Array.from({ length: n + 1 }, (_, i) => { const A = i / n * Math.PI * 2, c = Math.cos(A), s = Math.sin(A); return [0, 1, 2].map(q => E[k][q] * c + f[q] * s); }); });
    for (let k = 0; k < T.length; k++) { const a = P[k], b = P[k + 1], t = T[k], L = t[3], base = this.b.p.length / 3; if (r > .11) { const h = Math.hypot(b[0] - a[0], b[2] - a[2]); if (h < .1) this.mark(a[0], Math.min(a[1], b[1]), a[2], r, r, Math.abs(b[1] - a[1])); else if (Math.abs(b[1] - a[1]) < .2) this.mark((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - r, (a[2] + b[2]) / 2, h / 2, r, r * 2, Math.atan2(a[2] - b[2], b[0] - a[0])); }
      for (let j = 0; j < 2; j++) { const o = j ? k + 1 : k - 1, u = T[o], c = u ? dot(t, u) : -1, mit = c > -.5, m = mit ? [0, 1, 2].map(q => t[q] + u[q]) : t, tm = dot(t, m), q0 = j ? b : a; for (let i = 0; i <= n; i++) { const v = N[k][i], sh = mit ? Math.max(-L * .5, Math.min(L * .5, -dot(v, m) / tm * r)) : 0; let w = v; if (mit && c > .6) { const z = N[o][i], g = [v[0] + z[0], v[1] + z[1], v[2] + z[2]], l = Math.hypot(g[0], g[1], g[2]) || 1; w = g.map(x => x / l); } this.v(q0[0] + v[0] * r + t[0] * sh, q0[1] + v[1] * r + t[1] * sh, q0[2] + v[2] * r + t[2] * sh, w[0], w[1], w[2], i / n * Math.PI * 2 * r, j * L); if (i < n && !j) { const z = base + i; this.b.i.push(z, z + 1, z + n + 1, z + 1, z + n + 2, z + n + 1); } } } }
  }
  /** 环形或扇形平板。角度从正北起顺时针，弧度。up 朝上为地面，朝下为天花板 */
  ring(r0: number, r1: number, a0: number, a1: number, y: number, up: boolean, step = 2.2) {
    const nr = 1, na = Math.max(2, Math.ceil((a1 - a0) / .055 - .01)); void step; const b = this.b.p.length / 3;
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const r = r0 + (r1 - r0) * j / nr, a = a0 + (a1 - a0) * i / na, x = r * Math.sin(a), z = -r * Math.cos(a); this.v(x, y, z, 0, up ? 1 : -1, 0, x, z); if (i < na && j < nr) { const q = b + j * (na + 1) + i; up ? this.b.i.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1) : this.b.i.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } }
  }
  floor(x: number, z: number, w: number, d: number, y = 0, up = true, step = 2.2) { up ? this.quad([x - w / 2, y, z + d / 2], [w, 0, 0], [0, 0, -d], step) : this.quad([x - w / 2, y, z - d / 2], [w, 0, 0], [0, 0, d], step); }
  /** 直墙，可开门洞。doors 的 at 是洞口中心离起点的米数。墙会挡住烘焙灯光 */
  wall(x0: number, z0: number, x1: number, z1: number, o: { h?: number; t?: number; y?: number; doors?: { at: number; w: number; h?: number; /** 门扇颜色；不给就只有门洞 */ leaf?: RGB | false; /** 门套颜色，false 不要门套 */ frame?: RGB | false }[]; step?: number; glass?: boolean } = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), h = o.h ?? 3.4, t = o.t ?? .12, y = o.y ?? 0, rot = -Math.atan2(z1 - z0, x1 - x0), ds = [...o.doors ?? []].sort((a, b) => a.at - b.at); let c = 0;
    const seg = (a: number, b: number, yy: number, hh: number) => { if (b - a < .02 || hh < .02) return; const m = this.occ.length; this.box((a + b) / 2, yy, 0, b - a, hh, t, { step: 1, bottom: yy > y + .1 }); if (o.glass) this.occ.length = m; };
    this.put(x0, 0, z0, rot, () => { for (const d of ds) { const a = d.at - d.w / 2, b = d.at + d.w / 2, dh = d.h ?? 2.2; seg(c, a, y, h); seg(a, b, y + dh, h - dh); c = b; this.portal(a, d.w, y, dh, t, d.leaf, d.frame); } seg(c, L, y, h); });
  }
  /** 门套和门扇：窄门是平开门，多数关着；宽门是推拉门，收在洞口两侧 */
  private portal(a: number, w: number, y: number, h: number, t: number, leaf?: RGB | false, frame?: RGB | false) {
    const s = [this.mat, this.tint, this.emi] as const, b0 = this.b, F = frame ?? [.4, .41, .42], T = t + .07; if (F) { this.m(M.Metal, F); for (const x of [a + .035, a + w - .035]) this.box(x, y, 0, .07, h, T, { b: 0 }); this.box(a + w / 2, y + h - .07, 0, w - .14, .07, T, { bottom: true, top: false, b: 0 }); }
    if (leaf) {
      const near = (fn: () => void) => this.near(fn), plate = (W: number, side: number) => near(() => { this.m(M.Metal, [.62, .63, .63]); for (const z of [-1, 1]) { this.box(side * (W / 2 - .09), .98, z * .035, .035, .16, .02, { bottom: true, b: .004 }); this.box(side * (W / 2 - .13), 1.05, z * .055, .12, .02, .02, { bottom: true, b: .005 }); this.box(0, .02, z * .024, W - .08, .2, .006, { bottom: true, b: 0 }); } });
      if (w <= 1.35) { const W = w - .15, open = this.rnd() < .3 ? 1.1 + this.rnd() * .6 : 0; this.put(a + .075, y, open ? T / 2 : 0, -open, () => { this.put(W / 2, 0, 0, 0, () => { this.m(M.Metal, leaf); this.box(0, .01, 0, W, h - .09, .044, { bottom: true, b: 0 }); plate(W, 1); }); near(() => { this.m(M.Metal, [.5, .51, .52]); for (const q of [.25, h / 2, h - .35]) this.cyl(0, q, .02, .014, .12, { n: 6 }); }); }); }
      else { const W = w / 2 - .02; for (const e of [-1, 1]) this.put(a + w / 2 + e * (W * 1.36), y, T / 2 + .035, 0, () => { this.m(M.Metal, leaf); this.box(0, .015, 0, W, h - .02, .05, { bottom: true, b: 0 }); this.m(M.Metal, [.3, .31, .32]); for (const q of [.32, .7]) this.box(0, h * q, .027, W - .16, .014, .006, { bottom: true, b: 0 }); plate(W, -e); }); this.m(M.Metal, [.4, .41, .42]); this.box(a + w / 2, y + h, T / 2 + .05, w * 1.9, .1, .1, { bottom: true, b: 0 }); }
    } [this.mat, this.tint, this.emi] = s; this.b = b0;
  }
  /** 弧墙。gaps 是开口的角度区间 */
  arc(r: number, a0: number, a1: number, o: { h?: number; t?: number; y?: number; gaps?: [number, number][]; seg?: number; step?: number; lintel?: number } = {}) {
    const cuts = [a0, ...(o.gaps ?? []).filter(g => g[1] > a0 && g[0] < a1).sort((a, b) => a[0] - b[0]).flatMap(g => [Math.max(a0, g[0]), Math.min(a1, g[1])]), a1], p = (a: number) => [r * Math.sin(a), -r * Math.cos(a)];
    for (let k = 0; k < cuts.length - 1; k++) { const n = Math.max(1, Math.round((cuts[k + 1] - cuts[k]) * r / (o.seg ?? 2.4))); for (let i = 0; i < n; i++) { const a = p(cuts[k] + (cuts[k + 1] - cuts[k]) * i / n), b = p(cuts[k] + (cuts[k + 1] - cuts[k]) * (i + 1) / n); if (k % 2 === 0) this.wall(a[0], a[1], b[0], b[1], o); else if (o.lintel) this.wall(a[0], a[1], b[0], b[1], { ...o, y: (o.y ?? 0) + o.lintel, h: (o.h ?? 3.4) - o.lintel }); } }
  }
  /** 灯具：金属灯箱，只有底面的灯罩发光；同时登记光源。y 是灯罩的高度。p 是朝下集中的程度（1 灯盘，4 筒灯） */
  lamp(x: number, y: number, z: number, o: { w?: number; d?: number; rot?: number; c?: RGB; i?: number; r?: number; hide?: boolean; p?: number; /** 灯箱的颜色，给了就是白漆一类的素面 */ shell?: RGB } = {}) {
    const c = o.c ?? [1, .96, .9], w = o.w ?? 1.2, d = o.d ?? .16; if (!o.hide) { const s = [this.mat, this.tint, this.emi] as const, m0 = this.occ.length; this.put(x, y, z, o.rot ?? 0, () => { this.m(o.shell ? M.Plain : M.Metal, o.shell ?? [.42, .43, .44]); this.box(0, 0, 0, w + .1, .11, d + .1, { bottom: false, b: 0 }); this.m(M.Plain, c, .9); this.quad([-w / 2, .004, -d / 2], [w, 0, 0], [0, 0, d]); this.m(o.shell ? M.Plain : M.Metal, o.shell ?? [.36, .37, .38]); for (const e of [-1, 1]) { this.quad([-w / 2 - .05, 0, e * (d / 2 + .025) - .025], [w + .1, 0, 0], [0, 0, .05]); this.quad([e * (w / 2 + .025) - .025, 0, -d / 2], [.05, 0, 0], [0, 0, d]); } }); [this.mat, this.tint, this.emi] = s; this.occ.length = m0; /* 灯箱不挡自己的光 */ }
    const t = this.T, l = Math.hypot(t[0], t[6]) || 1, r = o.rot ?? 0, c0 = t[0] / l, s0 = t[6] / l, C = Math.cos(r), S = Math.sin(r), ax = c0 * C + t[2] / l * -S, az = s0 * C + t[8] / l * -S, p = this.w(x, y - .06, z), long = Math.max(w, d) > .7, k = w >= d; if (this.gone) return; if (!o.hide && y > 2) this.glow.push(p[0], p[2], w / 2, d / 2, ax, az);
    const h = long ? Math.max(w, d) / 2 : 0; this.lights.push({ x: p[0], y: p[1], z: p[2], c, i: (o.i ?? 7) * 2.6, r: (o.r ?? 11) * 1.15, p: o.p ?? 1, ax: (k ? ax : -az) * h, az: (k ? az : ax) * h });
  }
  /** 不带灯具的光源：屏幕、炉口、反应堆、指示灯。默认向四周发光 */
  shine(x: number, y: number, z: number, c: RGB, i: number, r: number, p = 0) { if (this.gone) return; const q = this.w(x, y, z); this.lights.push({ x: q[0], y: q[1], z: q[2], c, i, r, p, ax: 0, az: 0 }); }
  /** 墙上的印刷字，正面朝 +z。size 是字高（米） */
  text(t: string, x: number, y: number, z: number, size: number, tint: RGB, rot = 0) {
    const adv = (c: string) => (c.charCodeAt(0) > 255 ? 1.02 : .6) * size, W = [...t].reduce((a, c) => a + adv(c), 0), s = [this.mat, this.tint, this.emi] as const; this.m(M.Sign, tint); this.put(x, y, z, rot, () => { let q = -W / 2; for (const c of t) { const k = GLYPHS.indexOf(c), w = adv(c); if (k < 0 && c !== ' ') MISSING.add(c); if (k >= 0) { const h = size / .74, cx = q + w / 2, u = k % SIGN_C / SIGN_C, v = Math.floor(k / SIGN_C) / (SIGN_C * 2), f = this.b.p.length / 3; for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) this.v(cx + a * h, b * h, 0, 0, 0, 1, u + (a + .5) / SIGN_C, v + (.5 - b) / (SIGN_C * 2)); this.b.i.push(f, f + 1, f + 2, f, f + 2, f + 3); } q += w; } }); [this.mat, this.tint, this.emi] = s;
  }
  /** 点阵曲面：P[j][i]，i 方向可闭合。法线由相邻点算出，夹角超过 crease 度的地方断开成硬边。dye 逐点给颜色和遮蔽 [r, g, b, 遮蔽] */
  grid(P: number[][][], o: { /** 贴图按俯视的 x、z 铺：贴地的斑、土坑用，不然圆心一圈圈地拉长 */ plan?: boolean; /** 贴图按侧面的 x、y 铺：头几列收成一点的船壳用，不然整片被拉长 */ side?: boolean; close?: boolean; crease?: number; flip?: boolean; near?: boolean; dye?: (j: number, i: number) => number[] } = {}) {
    const m = P.length - 1, n = P[0].length - (o.close ? 0 : 1), N = P[0].length, cc = Math.cos((o.crease ?? 38) * Math.PI / 180), F: number[][][] = [], g = o.flip ? -1 : 1; let ul = 0;
    for (let j = 0; j < m; j++) { F.push([]); for (let i = 0; i < n; i++) { const a = P[j][i], b = P[j][(i + 1) % N], c = P[j + 1][(i + 1) % N], d = P[j + 1][i], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], x = (u[1] * v[2] - u[2] * v[1]) * g, y = (u[2] * v[0] - u[0] * v[2]) * g, z = (u[0] * v[1] - u[1] * v[0]) * g, l = Math.hypot(x, y, z); F[j].push(l > 1e-12 ? [x / l, y / l, z / l] : [0, 0, 0]); } }
    const U = P[0].map((p, i) => i ? ul += Math.hypot(p[0] - P[0][i - 1][0], p[1] - P[0][i - 1][1], p[2] - P[0][i - 1][2]) || .02 : 0); U.push(ul + .05); const V = [0]; for (let j = 1; j <= m; j++) V.push(V[j - 1] + Math.hypot(P[j][0][0] - P[j - 1][0][0], P[j][0][1] - P[j - 1][0][1], P[j][0][2] - P[j - 1][0][2]));
    const memo = new Map<number, number>(), J = o.near ? this.b.j : this.b.i, vert = (j: number, i: number, fj: number, fi: number) => { const f = F[fj][fi]; let mask = 0, x = 0, y = 0, z = 0, bit = 1; for (const dj of [-1, 0]) for (const di of [-1, 0]) { let q = i + di; if (o.close) q = (q + n) % n; const h = F[j + dj]?.[q]; if (h && h[0] * f[0] + h[1] * f[1] + h[2] * f[2] > cc) { mask |= bit; x += h[0]; y += h[1]; z += h[2]; } bit *= 2; } const key = (j * (n + 1) + i) * 16 + mask; let k = memo.get(key); if (k === undefined) { const p = P[j][i % N], l = Math.hypot(x, y, z) || 1; let ao = 1; if (o.dye) { const d = o.dye(j, i % N); this.tint = [d[0], d[1], d[2]]; ao = d[3] ?? 1; } memo.set(key, k = this.v(p[0], p[1], p[2], x / l, y / l, z / l, o.plan || o.side ? p[0] : U[i], o.plan ? p[2] : o.side ? p[1] : V[j], ao)); } return k; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (!F[j][i][0] && !F[j][i][1] && !F[j][i][2]) continue; const a = vert(j, i, j, i), b = vert(j, i + 1, j, i), c = vert(j + 1, i + 1, j, i), d = vert(j + 1, i, j, i); g > 0 ? J.push(a, b, c, a, c, d) : J.push(a, c, b, a, d, c); }
  }
  /** 旋转体：轮廓 [半径, 高度] 从下往上，绕 y 轴 */
  lathe(pts: number[][], n = 20, o: { a0?: number; a1?: number; crease?: number; foot?: boolean } = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, close = o.a0 === undefined; if (o.foot !== false) { const R = Math.max(...pts.map(p => p[0])), y = Math.min(...pts.map(p => p[1])); this.mark(0, y, 0, R * .89, R * .89, Math.max(...pts.map(p => p[1])) - y); }
    this.grid(pts.map(([r, y]) => Array.from({ length: close ? n : n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * r, y, -Math.sin(a) * r]; })), { close, crease: o.crease });
  }
  /** 轮廓拉伸：poly 是 x-y 平面上逆时针的轮廓，沿 z 从 z0 到 z1，两端带倒角 */
  extrude(poly: number[][], z0: number, z1: number, o: { b?: number; crease?: number; caps?: boolean } = {}) {
    { let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (const [x, y] of poly) { a = Math.min(a, x); c = Math.max(c, x); d = Math.min(d, y); e = Math.max(e, y); } this.mark((a + c) / 2, d, (z0 + z1) / 2, (c - a) / 2, (z1 - z0) / 2, e - d); }
    const n = poly.length, b = Math.min(o.b ?? this.bev, (z1 - z0) * .3), cc = Math.cos((o.crease ?? 38) * Math.PI / 180), E = poly.map((p, i) => { const q = poly[(i + 1) % n], x = q[1] - p[1], y = p[0] - q[0], l = Math.hypot(x, y) || 1; return [x / l, y / l, l]; }), inn = poly.map((p, i) => { const a = E[(i + n - 1) % n], c = E[i], x = a[0] + c[0], y = a[1] + c[1], k = Math.min(2.2, 2 / Math.max(.2, x * x + y * y)) * b; return [p[0] - x * k, p[1] - y * k]; }), top: number[] = [], bot: number[] = []; let u = 0;
    if (o.caps !== false) { for (const p of inn) top.push(this.v(p[0], p[1], z1, 0, 0, 1, p[0], p[1])); for (const p of inn) bot.push(this.v(p[0], p[1], z0, 0, 0, -1, p[0], p[1])); for (const [i, j, k] of ears(inn)) this.b.i.push(top[i], top[j], top[k], bot[i], bot[k], bot[j]); }
    for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], e = E[i], A = E[(i + n - 1) % n], B = E[(i + 1) % n], sm = (o2: number[]) => { if (e[0] * o2[0] + e[1] * o2[1] < cc) return e; const x = e[0] + o2[0], y = e[1] + o2[1], l = Math.hypot(x, y); return [x / l, y / l]; }, na = sm(A), nb = sm(B), a = this.v(p[0], p[1], z0 + b, na[0], na[1], 0, u, z0), c = this.v(q[0], q[1], z0 + b, nb[0], nb[1], 0, u + e[2], z0), d = this.v(q[0], q[1], z1 - b, nb[0], nb[1], 0, u + e[2], z1), f = this.v(p[0], p[1], z1 - b, na[0], na[1], 0, u, z1); u += e[2]; this.b.i.push(a, c, d, a, d, f); if (b > .001 && top.length) { const j = (i + 1) % n; this.b.j.push(f, d, top[j], f, top[j], top[i], a, bot[i], bot[j], a, bot[j], c); } }
  }
  /** 沿曲线扫掠的圆管。r 可以随进度变化；smooth 是每段再细分的数目 */
  sweep(pts: number[][], r: number | ((t: number) => number), n = 8, o: { smooth?: number; cap?: boolean; flat?: number; dye?: (j: number, i: number) => number[] } = {}) {
    const q = o.smooth ?? 0, L: number[][] = []; for (let k = 0; k + 1 < pts.length; k++) { const a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(pts.length - 1, k + 2)]; for (let i = 0; i <= q; i++) { const t = i / (q + 1), t2 = t * t, t3 = t2 * t; L.push([0, 1, 2].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3))); } } L.push(pts.at(-1)!);
    const nz = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, X = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], R = typeof r === 'number' ? () => r : r; let e: number[] | undefined; const P: number[][][] = [];
    for (let k = 0; k < L.length; k++) { const a = L[Math.max(0, k - 1)], b = L[Math.min(L.length - 1, k + 1)], t = nz([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (!e) e = nz(X(Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], t)); else { const d = e[0] * t[0] + e[1] * t[1] + e[2] * t[2]; e = nz([e[0] - d * t[0], e[1] - d * t[1], e[2] - d * t[2]]); } const f = X(t, e), w = R(k / (L.length - 1)), ring = (s: number) => Array.from({ length: n }, (_, i) => { const A = i / n * Math.PI * 2, c = Math.cos(A) * s, d = Math.sin(A) * s * (o.flat ?? 1); return [0, 1, 2].map(j => L[k][j] + e![j] * c + f[j] * d); }); if (o.cap && !k) P.push(ring(1e-5)); P.push(ring(w)); if (o.cap && k === L.length - 1) P.push(ring(1e-5)); }
    this.grid(P, { close: true, crease: 50, dye: o.dye });
  }
  /** 第 2 级小件的分块边长。大楼一层人多、种类也多，块大一些，同一种人才凑得够数用实例，不必一人存一份。一定按原点分四块；写 Infinity 就整层一块 */ cell = 18;
  /** 几层楼共用同一份实例几何（见 Chunk.same）。这时一件也值得用实例，只有很小的件才并进网格 */ share = false;
  /** 五种装束各换成哪一种，不给就原样。人很多的楼只用三种，省显存 */ cast?: number[];
  /** 收尾：返回各区块。regions 用来决定每个区块取哪一份光照；tall 是竖井，重复的设备按 42 米一段、每段按方位分块 */
  finish(regions: Region[], tall = false): Chunk[] {
    const out: Chunk[] = [], pick = (x: number, z: number, y = 1.5) => { let b = 0, bd = 1e9; regions.forEach((r, i) => { const d = Math.max(Math.abs(x - r.x0 - r.w / 2) / r.w, Math.abs(z - r.z0 - r.d / 2) / r.d, r.rep ? .5 : Math.abs(y - (r.y ?? 0) - r.h / 2) / r.h - .01); if (d < bd) { bd = d; b = i; } }); return b; };
    const pack = (b: Buf, /** 单件的半径，给了才生成简形；-1 按整块算 */ size = 0) => { const n = b.p.length / 3, pos = new Float32Array(b.p), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < n; k++) { const l = Math.hypot(b.n[k * 4], b.n[k * 4 + 1], b.n[k * 4 + 2]) || 1; for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k * 3 + a]); hi[a] = Math.max(hi[a], pos[k * 3 + a]); nor[k * 4 + a] = Math.round(b.n[k * 4 + a] / l * 127); } nor[k * 4 + 3] = b.n[k * 4 + 3]; for (let a = 0; a < 4; a++) col[k * 4 + a] = cl(b.c[k * 4 + a]) * 255; }
      const all = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2, small = size < 0 ? all : size, q: [number[], number][] = b.q?.length ? [[b.q, 9]] : []; if (small && !b.glass && b.lod < 2 && b.i.length > 360) for (const [cut, px] of FAR) { if (b.q && px < 10) continue; const t = shrink(b, small / cut), last = q[q.length - 1]?.[0].length ?? 0; if (t.length && t.length < b.i.length * .7 && t.length > last * 1.3) q.push([t, px]); }
      const near = b.i.length + b.j.length, idx = new Uint32Array(near + q.reduce((n, e) => n + e[0].length, 0)); idx.set(b.i); idx.set(b.j, b.i.length); let at = near; for (const [t] of q) { idx.set(t, at); at += t.length; } return { far: q.map(([t, px]) => [t.length, px] as [number, number]), pos, nor, col, uv: new Float32Array(b.u), ext: new Uint8Array(b.f), idx, base: b.i.length, lo, hi, centre: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2] as [number, number, number], radius: all }; };
    for (const b of this.bufs.values()) { if (!b.p.length) continue; const { lo: _l, hi: _h, ...g } = pack(b); out.push({ key: b.key, lod: b.lod, when: b.when, ...g, ...b.glass && { glass: true }, region: pick(g.centre[0], g.centre[2], g.centre[1]), size: g.radius }); }
    // 件数少的设备直接并进网格，省绘制次数；大量重复的才用实例
    const few = new Map<string, Buf & { size: number; region: number }>(), merge = (b: Buf, m: number[], at: number[], key: string, region: number, when?: [number, number]) => { let o = few.get(key); if (!o) few.set(key, o = { p: [], n: [], u: [], c: [], f: [], i: [], j: [], when, lod: b.lod, key, size: 0, region, ...b.glass && { glass: true } }); let R = 0; const n = b.q0 ?? b.p.length / 3; for (const q of at) { const v0 = o.p.length / 3, M = m.slice(q, q + 16), S = Math.hypot(M[0], M[1], M[2]); for (let v = 0; v < n; v++) { const x = b.p[v * 3], y = b.p[v * 3 + 1], z = b.p[v * 3 + 2], e = b.n[v * 4], f = b.n[v * 4 + 1], g = b.n[v * 4 + 2]; R = Math.max(R, (x * x + y * y + z * z) * S * S); o.p.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]); o.n.push(M[0] * e + M[4] * f + M[8] * g, M[1] * e + M[5] * f + M[9] * g, M[2] * e + M[6] * f + M[10] * g, b.n[v * 4 + 3]); } for (const [a, t, w] of [[b.u, o.u, 2], [b.c, o.c, 4], [b.f, o.f, 4]] as const) for (let v = 0; v < n * w; v++) t.push(a[v]); for (const v of b.i) o.i.push(v + v0); for (const v of b.j) o.j.push(v + v0); } o.size = Math.max(o.size, /小透?$/.test(key) ? Math.min(SMALL - .01, Math.sqrt(R)) : Math.sqrt(R)); };
    // 重复的设备：第 1 级整层一起画，小件按 cell 米见方分块，只画镜头附近的
    for (const { name, when, m } of this.uses.values()) for (const b of this.protos.get(name.split('@')[0])!.bufs.values()) { if (!b.p.length) continue; const { lo, hi, ...g } = pack(b, -1), sm = g.radius < SMALL ? '小' : '', cells = new Map<string, number[]>(); for (let i = 0; i < m.length; i += 16) { const x = m[i + 12], z = m[i + 14], r = pick(x, z, m[i + 13] + .5), Y = m[i + 13], k = b.lod === 2 ? `${r},${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}${Y > 25 ? ',' + Math.floor(Y / 25) : ''}` : tall ? `${r},,,${Math.floor((Y + 4.2) / 42)}${b.lod ? ',' + Math.floor((Math.atan2(x, z) / Math.PI + 1) * 3.999) : ''}` : `${r}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
      let first = true; const same = this.share ? { same: print(g) } : {}; for (const [k, l] of cells) { if (this.share ? l.length * b.i.length <= (b.lod === 2 ? 1800 : 3600) * this.heap : !(this.lean && b.lod === 2 && b.i.length > 1500) && (l.length < 2 || l.length * b.i.length <= (tall ? b.lod === 2 ? 900 : 3000 : b.lod === 2 ? 9000 : 12000) * (this.lean ? .3 : 1))) { merge(b, m, l, `${this.name}|${name.split('@')[1] ?? '*'}|${b.lod}|${when ?? ''}|并${k}${sm}${b.glass ? '透' : ''}`, +k.split(',')[0], when); continue; } const inst = new Float32Array(l.length * 16), a = [1e9, 1e9, 1e9], c = [-1e9, -1e9, -1e9], rad = Math.hypot(...[0, 1, 2].map(e => Math.max(Math.abs(lo[e]), Math.abs(hi[e])))); l.forEach((i, q) => { for (let e = 0; e < 16; e++) inst[q * 16 + e] = m[i + e]; const s = rad * Math.hypot(m[i], m[i + 1], m[i + 2]); for (let e = 0; e < 3; e++) { a[e] = Math.min(a[e], m[i + 12 + e] - s); c[e] = Math.max(c[e], m[i + 12 + e] + s); } });
        out.push({ key: `${this.name}|*${name}|${b.lod}|${when ?? ''}|${k}${b.glass ? '透' : ''}`, ...b.glass && { glass: true }, lod: b.lod, when, ...(first ? g : { ...g, pos: new Float32Array(0), nor: new Int8Array(0), uv: new Float32Array(0), col: new Uint8Array(0), ext: new Uint8Array(0), idx: new Uint32Array(0) }), centre: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], radius: Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) / 2, region: +k.split(',')[0], inst, size: g.radius, ...same }); first = false; } }
    for (const b of few.values()) { const { lo: _l, hi: _h, ...g } = pack(b, b.size); out.push({ key: b.key, lod: b.lod, when: b.when, ...g, ...b.glass && { glass: true }, region: b.region, size: b.size }); }
    return out;
  }
}
/** 几何内容的指纹：两个 32 位散列加上长度 */
function print(g: { pos: Float32Array; nor: Int8Array; uv: Float32Array; col: Uint8Array; ext: Uint8Array; idx: Uint32Array; base: number }) { let a = 2166136261, b = 5381; for (const q of [g.pos, g.nor, g.uv, g.col, g.ext, g.idx]) { const w = new Uint32Array(q.buffer, q.byteOffset, q.byteLength >> 2); for (let i = 0; i < w.length; i++) { a = Math.imul(a ^ w[i], 16777619); a ^= a >>> 15; b = Math.imul(b, 33) + w[i] | 0; b ^= b >>> 13; } } return `${g.pos.length},${g.idx.length},${g.base},${a >>> 0},${b >>> 0}`; }
/** 简单多边形的耳切三角化，轮廓逆时针 */
function ears(p: number[][]): number[][] {
  const V = p.map((_, i) => i), out: number[][] = [], area = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
  while (V.length > 3 && guard++ < 2000) { let cut = false; for (let i = 0; i < V.length; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (area(p[a], p[b], p[c]) <= 1e-12) continue; if (V.some(k => k !== a && k !== b && k !== c && area(p[a], p[b], p[k]) > 0 && area(p[b], p[c], p[k]) > 0 && area(p[c], p[a], p[k]) > 0)) continue; out.push([a, b, c]); V.splice(i, 1); cut = true; break; } if (!cut) V.splice(0, 1); }
  if (V.length === 3) out.push([V[0], V[1], V[2]]); return out;
}
/** 印刷字的字表，8×8 排在一张贴图里 */
/** 字牌里用到、字库里没有的字，测试用 */
export const MISSING = new Set<string>();
/** 字库贴图每行几个字；行数是它的两倍，最多 800 个字 */ export const SIGN_C = 20;
export const GLYPHS = '0123456789BACD-·居民大厅食堂淋浴诊所仓库种植动力实验隔离机房医疗械出口整备浏览健身终端办公室接待熔炼←→↑↓禁入EFGHIJKLMNOPQRSTUVWXYZ%/+.:货梯客安全通道电站台花园街地铁四新区号避难管理者生活娱乐研究中心培养舱反应堆水处空气换循环配信指挥控制缓冲冷暖氧危险高压小勿进样品母巢羽加工原料成输送维修储能源线往方向市图书馆农林业保护展服务器虚拟世界请触摸运行正常重要设施广场菜单今日餐具收告时早晚汤饭面包肉鱼豆节约用产喧哗回给营沼净意识上载止内低温开关柜无尘物北南售票车篮球绝与东登记体检值班合学标本解剖测序央枪装外骨骼黑箱洗衣型辆兑教资裁缝铺发杂吧影泳池酒龄戏冰果子可咖啡液育苗共鸣档案鞋更伪作疫笼舍饲兽滑间手泵孵化馈员游院树议藏茶药病休息会卫巨石城菱湖湿曙光坡断防淹封锁闲人免速限希望镇火山田土=肥门风井网供致远交事过打集码头清主滤沉淀墙塔聚变厂调度抢救厦点银翼长戈想康茂云证券易如月骷髅夜之宴窗同传贵宾智脑团坊建部规划板报续租投迎楼准到前李航蓝起轨达飞鲸候商店海港湾河谷费退层有位二饮肯鸡吉取家桶腿堡香辣翅薯条第一卸训牛马快便超数乘三下枢纽菌未污染永寄存婴问讯剧左右席舞音队判船甲驾驶锅炉汽轮讲礼观景联盟旅五六带西灶任男女闸桥索缆坝哨卡粮布米油盐庙祠佛灯坞吊舵锚渡看径幕后妆操磨煤灰硫除凝栈照相尖碑欢来境次状态停江卖去命贸华律师零领里没了，别敲睡眠税亲仿神经试穿印量材复评审芯片厨术秘像盾雷冬象陆名录舰洁转辐射波导竖校绘天荷氦扫描椅功率假负罐灌流吨诵守宿住细胞显微计算查埋废槽察十珊瑚豚淡鲜潮汐警泊播黏庭兵武炮弹屏蔽强磁燃蓄支战爆连分放性军已置窖核掩仙掌金驼币弃乡执政官太代结步路激和总';
export const buffers = (c: Chunk[]): Transferable[] => c.flatMap(k => [k.pos.buffer, k.nor.buffer, k.uv.buffer, k.col.buffer, k.ext.buffer, k.idx.buffer, ...(k.inst ? [k.inst.buffer] : [])] as Transferable[]);
