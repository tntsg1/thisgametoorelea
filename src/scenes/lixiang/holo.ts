// 理想城楼面全息屏挂在哪里（在 Worker 里算）。几乎每栋大厦的外墙都是可以租用的屏，光污染很重（420）；入夜后高楼淹没在五彩的光里（421）。
// 屏的位置全部由楼的分段推出来（mega.ts 的 form）：贴着墙面、跟着收分倾斜，挂在前面没有楼挡着的那一段，避开连廊和磁轨环。尺寸、版式和疏密是推测。
import { site } from '../../shared/geo.ts';
import { clamp, mix, rng } from '../../shared/noise.ts';
import { M, type Bld, type Link } from '../city/city.ts';
import { form, type Form, type Seg } from '../city/mega.ts';
import { distLine } from '../city/poly.ts';
import { DECK, LINES, edge } from '../city/sites/lixiang/plan.ts';
import { STY } from '../city/styles.ts';
import { town } from '../city/town.ts';

export const SITE = 'lixiang', KEY = 'lixiang:';
/** 版式 */
export const enum F { /** 竖幅 */ Tall, /** 横幅 */ Wide, /** 整面墙 */ Full, /** 绕楼一圈的滚动字幕 */ Ring, /** 临街小屏 */ Shop, /** 竖着排字的灯牌；临街的垂直于墙面，两面都能看 */ Blade, /** 沿墙角的一条霓虹灯带 */ Neon }
/** 每块屏的数字：底边中心 x、y、z（相对城心，已扣掉地球曲率）；底边方向 x、z（从外面看由左到右）；底、顶半宽；高；顶边比底边往外、往右移多少；版式；种子；绕楼的屏从第几米画起、一共几米；离地高；亮度 */
export const STRIDE = 16;
export interface Holo { d: Float32Array; n: number; /** 露在外面的墙面里屏占的比例 */ share: number; /** 挂了大屏的有几栋 */ big: number; spires: number }
/** 屏离墙多远：近处的结构肋伸出 2.6 米 */
export const OFF = 3.1, SHOP_OFF = 1.3;

const F0 = site(KEY), O = F0.toWorld(0, DECK, 0), B0 = F0.basis(0, 0);
/** 城市坐标 → 相对城心的位置：和各个区块自己的坐标系在同一点上对齐 */
export function spot(x: number, y: number, z: number): [number, number, number] { const w = F0.toWorld(x, y, z), a = w[0] - O[0], b = w[1] - O[1], c = w[2] - O[2]; return [a * B0[0] + b * B0[1] + c * B0[2], a * B0[3] + b * B0[4] + c * B0[5], a * B0[6] + b * B0[7] + c * B0[8]]; }

/** 一面墙在某个高度上：离楼心多远、左右边在哪（沿墙方向的坐标，从外面看由左到右） */
export interface Face { d: number; lo: number; hi: number }
/** 第 i 面墙：0、2 朝长轴两头，1、3 朝短轴两头 */
export function face(g: Seg, i: number, y: number): Face {
  const k = clamp((y - g.y0) / (g.y1 - g.y0)), [s, t, a, b, c] = g.p.map((v, j) => v + (g.q[j] - v) * k), e = c > .5 && g.p[4] > .5 ? c : 0;
  return i === 0 ? { d: s + a, lo: -t - b + e, hi: -t + b - e } : i === 2 ? { d: a - s, lo: t - b + e, hi: t + b - e } : i === 1 ? { d: t + b, lo: s - a + e, hi: s + a - e } : { d: b - t, lo: -s - a + e, hi: -s + a - e };
}
/** 第 i 面墙的外法线 */
export const normal = (b: Bld, i: number): [number, number] => i === 0 ? [b.ux, b.uz] : i === 1 ? [-b.uz, b.ux] : i === 2 ? [-b.ux, -b.uz] : [b.uz, -b.ux];
/** 磁轨环的高度，和 mega.ts 的画法一致 */
export function rails(b: Bld, g: Seg): number[] { const S = STY[b.sty], by = S.band || 15, step = by * S.fh * 4, off = (by - Math.floor(by * .5)) * S.fh, o: number[] = []; for (let y = off + Math.ceil(Math.max(0, g.y0 + 9 - off) / step) * step; y < g.y1 - 12; y += step) o.push(y); return o; }
/** 普通板楼当成一段不收分的楼 */
const slabSeg = (b: Bld): Seg => ({ p: [0, 0, b.a, b.b, 0], q: [0, 0, b.a, b.b, 0], y0: 0, y1: b.h });

/** 查某一点上的楼有多高 */
class Tops {
  private g = new Map<number, number[]>(); private f: number[] = [];
  add(b: Bld, y: number) { const i = this.f.length / 7, R = Math.hypot(b.a, b.b) + 2; this.f.push(b.x, b.z, b.ux, b.uz, b.a + 1.5, b.b + 1.5, y + b.h); for (let p = Math.floor((b.x - R) / 96); p <= (b.x + R) / 96; p++) for (let q = Math.floor((b.z - R) / 96); q <= (b.z + R) / 96; q++) { const k = p * 4096 + q, L = this.g.get(k); if (L) L.push(i); else this.g.set(k, [i]); } return i; }
  /** 楼顶海拔；没有楼是 -1e4 */
  at(x: number, z: number, not: number): number { const f = this.f; let y = -1e4; for (const i of this.g.get(Math.floor(x / 96) * 4096 + Math.floor(z / 96)) ?? []) { if (i === not) continue; const o = i * 7; if (f[o + 6] <= y) continue; const dx = x - f[o], dz = z - f[o + 1]; if (Math.abs(dx * f[o + 2] + dz * f[o + 3]) < f[o + 4] && Math.abs(-dx * f[o + 3] + dz * f[o + 2]) < f[o + 5]) y = f[o + 6]; } return y; }
}
/** 一段能挂屏的墙：第几段、第几面、从多高到多高（离楼脚） */
interface Slot { g: Seg; i: number; y0: number; y1: number; w: number; /** 对着主轴或环线 */ road: boolean }

export function holo(): Holo {
  const T = town(SITE), out: number[][] = [], tops = new Tops(), [x0, z0, x1, z1] = T.def.bounds, box = { x0, z0, x1, z1 }, foot = (b: Bld) => b.y ?? T.y(b.x, b.z);
  const cells = T.cells().filter(c => edge(...c.c) < 0), rim: Bld[] = [], mains = LINES.filter(l => /^(ring|axis)/.test(l.id)).map(l => l.closed ? [...l.pts, l.pts[0]] : l.pts);
  // 先把全城的楼登记一遍，才知道哪面墙前面是空的
  const id = new Map<number, number>(), key = (b: Bld) => ((Math.round(b.x * 8) + 262144) * 524288 + Math.round(b.z * 8) + 262144) * 2048 + Math.round(b.h) % 2048; for (const c of cells) for (const b of T.scan(c, box, false)) id.set(key(b), tops.add(b, foot(b)));
  for (const p of T.s.places) { const wall = p.id.startsWith('lx:rim'); for (const b of p.era(500).blds) { id.set(key(b), tops.add(b, foot(b))); if (wall) rim.push(b); } }
  // 主轴和环线两百米以内的格子：离得远的墙不用细算
  const NEAR = new Set<number>(), gk = (x: number, z: number) => Math.floor(x / 160) * 4096 + Math.floor(z / 160); for (const l of mains) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 70); for (let k = 0; k <= n; k++) for (const p of [-160, 0, 160]) for (const q of [-160, 0, 160]) NEAR.add(gk(mix(ax, bx, k / n) + p, mix(az, bz, k / n) + q)); }
  let big = 0, spires = 0, open = 0, lit = 0;
  /** 挂一块屏。u 是沿墙的中心，h0–h1 是离楼脚的高度；w 不写就铺满整面墙 */
  const hang = (b: Bld, s: Slot, h0: number, h1: number, fmt: F, o: { u?: number; w?: number; seed?: number; from?: number; all?: number; off?: number; lit?: number } = {}) => {
    const Y = foot(b), n = normal(b, s.i), rx = n[1], rz = -n[0], A = face(s.g, s.i, h0), B = face(s.g, s.i, h1), off = o.off ?? OFF, corner = fmt === F.Ring || o.all !== undefined, m = (f: Face): [number, number] => [f.lo + 1, f.hi - 1], [l0, r0] = m(A), [l1, r1] = m(B);
    let c0 = (l0 + r0) / 2, c1 = (l1 + r1) / 2, w0 = (r0 - l0) / 2, w1 = (r1 - l1) / 2; if (o.w !== undefined) { w0 = w1 = Math.min(o.w, w0, w1); const lo = Math.max(l0, l1) + w0, hi = Math.min(r0, r1) - w0; c0 = c1 = hi > lo ? clamp(o.u ?? (lo + hi) / 2, lo, hi) : (lo + hi) / 2; }
    if (corner) { w0 = secHalf(s.g, s.i, h0) + off; w1 = secHalf(s.g, s.i, h1) + off; }
    const d0 = A.d + off, d1 = B.d + off, p = spot(b.x + n[0] * d0 + rx * c0, Y + h0, b.z + n[1] * d0 + rz * c0); out.push([p[0], p[1], p[2], rx, rz, w0, w1, h1 - h0, d1 - d0, c1 - c0, fmt, o.seed ?? 0, o.from ?? 0, o.all ?? 0, Y + h0 - DECK, o.lit ?? 1]);
  };
  /** 楼上每面墙前面没有遮挡的那一段 */
  const slots = (b: Bld, segs: Seg[], links: Link[], least: number, rings: Form['rings']): Slot[] => {
    const me = id.get(key(b)) ?? -1, Y = foot(b), S: Slot[] = [];
    for (const g of segs) { if (g.plain || g.core || g.y1 - g.y0 < least + 8) continue; const ym = (g.y0 + g.y1) / 2; for (let i = 0; i < 4; i++) {
      const f = face(g, i, ym), w = f.hi - f.lo; if (w < 13) continue; const n = normal(b, i), rx = n[1], rz = -n[0], um = (f.lo + f.hi) / 2; let y0 = g.y0 + 6, road = false;
      // 自己的另一段挡在前面（双碑朝里的两面）
      if (segs.some(q => { if (q === g || q.y1 < ym || q.y0 > ym) return false; const s = n[0] * b.ux + n[1] * b.uz, t = -n[0] * b.uz + n[1] * b.ux, us = rx * b.ux + rz * b.uz, ut = -rx * b.uz + rz * b.ux, e = q.p.map((v, j) => (v + q.q[j]) / 2); return [5, 16].some(d => Math.abs(s * (f.d + d) + us * um - e[0]) < e[2] && Math.abs(t * (f.d + d) + ut * um - e[1]) < e[3]); })) continue;
      for (const d of [5, 11, 21, 34, 50]) for (const k of d < 12 ? [-.56, .56] : [-.32, .32]) { const u = um + w * k, D = f.d + d; y0 = Math.max(y0, tops.at(b.x + n[0] * D + rx * u, b.z + n[1] * D + rz * u, me) - Y + 2 - (d - 5) * .9); /* 离得远一点的楼可以略高，从斜上方仍看得见 */ if (y0 > g.y1 - least) break; }
      if (y0 > g.y1 - least - 5) continue; { const x = b.x + n[0] * (f.d + 40), z = b.z + n[1] * (f.d + 40), x2 = b.x + n[0] * (f.d + 110), z2 = b.z + n[1] * (f.d + 110); road = NEAR.has(gk(x, z)) && mains.some(l => distLine(l, x, z) < 46 || distLine(l, x2, z2) < 60); }
      // 连廊和磁轨环把墙切成几截，取最高的一截
      const stop: [number, number][] = rails(b, g).map(y => [y - 3, y + 5.5]); for (const q of rings) stop.push([q.y - 4, q.y + q.h + 4]); for (const l of links) { const a = l.a === b; if (!a && l.b !== b) continue; const e = a ? l.p : l.q, dx = e[0] - b.x, dz = e[1] - b.z, on = [0, 1, 2, 3].reduce((p, j) => { const q = normal(b, j), v = (dx * q[0] + dz * q[1]) / (j % 2 ? b.b : b.a); return v > p[0] ? [v, j] : p; }, [-1, 0])[1]; if (on === i) { const y = a ? l.ya : l.yb; stop.push([y - 5, y + l.h + 5]); } }
      stop.sort((p, q) => p[0] - q[0]); let at = y0; const top = g.y1 - 5; for (const [p, q] of [...stop, [top, top] as [number, number]]) { const e = Math.min(p, top); if (e - at >= least) S.push({ g, i, y0: at, y1: e, w, road }); at = Math.max(at, q); }
    } } return S;
  };
  const dress = (b: Bld, segs: Seg[], links: Link[], much: number, rings: Form['rings'] = []) => {
    const r = rng(b.seed * 7 + Math.round(Math.abs(b.x) * 3 + Math.abs(b.z))), S = slots(b, segs, links, 15, rings), n0 = out.length; if (!S.length) return; for (const s of S) open += (s.y1 - s.y0) * s.w;
    const road = S.some(s => s.road), sd = () => Math.floor(r() * 4096), rank = (s: Slot) => Math.min(s.y1 - s.y0, 240) * s.w * (s.road ? 2.4 : 1) * (.55 + r()), tall = S.filter(s => s.y1 - s.y0 > 42).map(s => [rank(s), s] as [number, Slot]).sort((p, q) => q[0] - p[0]).map(q => q[1]);
    const used = new Set<number>(), main = tall.length > 0 && r() < (road ? .8 : much); if (main) {
      const s = tall[0], H = s.y1 - s.y0, t = r(), ring = [0, 1, 2, 3].map(i => S.filter(q => q.g === s.g && q.i === i).sort((p, q) => q.y1 - p.y1)[0]), up = Math.min(...ring.map(q => q?.y1 ?? -1)), lo = Math.max(...ring.map(q => q?.y0 ?? 1e9)); used.add(s.i);
      const poster = (top = s.y1) => { const e = Math.min(top, s.y1) - s.y0, w = s.w * (.31 + r() * .13), h = Math.min(e, w * 2 * (1.7 + r() * 2)), y = s.y0 + (e - h) * (1 - r() * .5); if (h > 15) hang(b, s, y, y + h, F.Tall, { w, seed: sd() }); }; big++;
      if (t < .24) poster(); else if (t < .46) { const h = Math.min(H, 90 + r() * 190), y = s.y1 - h - (H - h) * r() * .35; hang(b, s, y, y + h, F.Full, { seed: sd() }); }
      else if (t < .6) { const w = s.w * .47, h = Math.min(H, w * 2 * (.45 + r() * .4)), y = s.y1 - h - (H - h) * r() * .4; hang(b, s, y, y + h, F.Wide, { w, seed: sd() }); }
      else if (t < .8) { // 转角屏：相邻两面拼成一幅，只用在直角的楼上
        const nx = s.g.p[4] > .5 ? undefined : tall.find(q => q.g === s.g && q.i === (s.i + 3) % 4 && Math.min(q.y1, s.y1) - Math.max(q.y0, s.y0) > 24); if (nx) { const y1 = Math.min(s.y1, nx.y1), y0 = Math.max(s.y0, nx.y0), h = Math.min(y1 - y0, s.w * (.5 + r() * 1.5)), y = y1 - h - (y1 - y0 - h) * r() * .5, seed = sd(), a = secHalf(s.g, s.i, y + h / 2) * 2 + OFF * 2, c = secHalf(nx.g, nx.i, y + h / 2) * 2 + OFF * 2; hang(b, s, y, y + h, F.Wide, { seed, from: 0, all: a + c }); hang(b, nx, y, y + h, F.Wide, { seed, from: a, all: a + c }); used.add(nx.i); } else poster();
      } else if (up - lo > 16) { // 绕楼字幕，下面再挂一幅海报
        const h = 7 + r() * 8, y = up - h - 2, seed = sd(), L = [0, 1, 2, 3].map(i => secHalf(s.g, i, y + h / 2) * 2 + OFF * 2), all = L[0] + L[1] + L[2] + L[3]; let from = 0; for (const i of [0, 3, 2, 1]) { hang(b, ring[i]!, y, y + h, F.Ring, { seed, from, all }); from += L[i]; } for (const q of S) q.y1 = Math.min(q.y1, y - 5); poster();
      } else poster();
      const o = tall.find(q => !used.has(q.i)); if (o && o.y1 - o.y0 > 30 && r() < (road ? .6 : .4)) { used.add(o.i); const h = Math.min(o.y1 - o.y0, o.w * (.8 + r() * 1.6)); hang(b, o, o.y1 - h, o.y1, F.Tall, { w: o.w * (.3 + r() * .14), seed: sd() }); }
    }
    const sum = () => { for (let k = n0; k < out.length; k++) lit += (out[k][5] + out[k][6]) * out[k][7]; };
    // 霓虹灯带：沿墙角竖着走的一条光，同一栋楼一个颜色（421 写到入夜是一片五彩霓虹）
    if (r() < (road ? .5 : .3)) { const seed = sd(), both = r() < .5, part = .5 + r() * .5, long = S.filter(q => q.y1 - q.y0 > 44).sort((p, q) => q.y1 - q.y0 - p.y1 + p.y0).slice(0, 2); for (const q of long) { const h = Math.min(420, (q.y1 - q.y0) * part), f = face(q.g, q.i, q.y1 - h / 2), w = .55 + (seed % 5) * .09; for (const e of both ? [f.lo + w + .6, f.hi - w - .6] : [seed % 2 ? f.lo + w + .6 : f.hi - w - .6]) hang(b, q, q.y1 - h, q.y1, F.Neon, { w, u: e, seed, off: OFF }); } }
    // 其余朝外的墙挂中小屏：几乎每栋楼都有（420）
    if (r() < .06) return sum(); for (let i = 0; i < 4; i++) {
      const s = S.filter(q => q.i === i).sort((p, q) => q.y1 - q.y0 - p.y1 + p.y0)[0]; if (!s || s.y1 - s.y0 < 14) continue; if (used.has(i) || r() > (main ? .7 : .86)) continue;
      // 墙高就分几截，每截一块，大小不一
      const n = Math.max(1, Math.min(4, Math.round((s.y1 - s.y0) / 105 + r() - .5))); for (let k = 0; k < n; k++) { if (k && r() < .2) continue; const a = s.y1 - (s.y1 - s.y0) * (k + 1) / n + (k + 1 < n ? 4 : 0), H = s.y1 - (s.y1 - s.y0) * k / n - a, slim = r() < .26, w = slim ? 3 + r() * 3.4 : s.w * (.2 + .27 * Math.sqrt(r())), h = Math.min(H, slim ? 40 + r() * 80 : w * 2 * (.5 + r() * 1.5)), y = a + (H - h) * (.2 + .8 * Math.sqrt(r())); if (h > 8) hang(b, s, y, y + h, slim ? F.Blade : h > w * 2 ? F.Tall : F.Wide, slim ? { ...flank(s, w, r()), seed: sd() } : { w, u: (r() - .5) * s.w * .6, seed: sd() }); }
    } sum();
  };
  /** 细长的竖条屏靠着墙的一侧 */ const flank = (s: Slot, w: number, t: number) => { const f = face(s.g, s.i, (s.y0 + s.y1) / 2); return { w, u: t < .5 ? f.lo + w + 1.5 : f.hi - w - 1.5, off: OFF }; };
  for (const c of cells) {
    const L = T.links(c), at = new Map<number, Link[]>(); for (const l of L) for (const b of [l.a, l.b]) { const k = key(b), q = at.get(k); if (q) q.push(l); else at.set(k, [l]); }
    for (const b of T.scan(c, box, false)) {
      if (b.tag === 'spire') { spires++; const near = at.get(key(b)) ?? [], mine = near.map(l => key(l.a) === key(b) ? { ...l, a: b } : { ...l, b }), e = -edge(b.x, b.z); const f = form(b); dress(b, f.segs, mine, e < 620 ? .42 : mix(.2, .34, clamp((e - 3000) / 6000)), f.rings); }
      else if (b.m === M.Podium) street(b);
    }
  }
  for (const b of rim) if (b.h > 90) { const seg = b.tag === 'spire' ? form(b).segs : [slabSeg(b)]; dress(b, seg, [], .5); }
  /** 裙房是一层层圆角的露台（sites/lixiang/terrace.ts，下面的层高、圆角、退台和它同一算法）：小屏立在露台的玻璃前面，竖招牌挂在楼板外沿 */
  function street(b: Bld) {
    if (b.tag !== 'neat' || b.h < 18) return; const q = rng(b.seed * 131 + 5), m = Math.min(b.a, b.b), R = m * (.3 + q() * .5), N = Math.max(1, Math.round((b.h - 8) / 7.6)), lh = (b.h - 8) / N, ph = q() * 6.28, fr = .7 + q() * 1.1, amp = Math.min(6.5, m * .16), back = (i: number) => i <= 1 ? 0 : amp * (.5 + .5 * Math.sin(i * fr + ph)) + (i > N ? 1.2 : .6);
    const r = rng(b.seed * 11 + 5), me = id.get(key(b)) ?? -1, Y = foot(b); for (let i = 0; i < 4; i++) {
      const D = i % 2 ? b.b : b.a, w = (i % 2 ? b.a : b.b) - R, n = normal(b, i), rx = n[1], rz = -n[0]; if (w < 6) continue; const free = (u: number) => [5, 11, 18].every(d => tops.at(b.x + n[0] * (D + d) + rx * u, b.z + n[1] * (D + d) + rz * u, me) < Y + 4); if (!free(-w * .5) || !free(w * .5)) continue;
      const put = (d: number, u: number, y: number, hw: number, h: number, side: boolean) => { /* 高楼的墙有时比裙房还靠外 */ if ([-.8, 0, .8].some(e => tops.at(b.x + n[0] * d + rx * (u + e * hw), b.z + n[1] * d + rz * (u + e * hw), me) > Y + y)) return; const p = spot(b.x + n[0] * d + rx * u, Y + y, b.z + n[1] * d + rz * u); out.push([p[0], p[1], p[2], side ? n[0] : rx, side ? n[1] : rz, hw, hw, h, 0, 0, side ? F.Blade : F.Shop, Math.floor(r() * 4096), 0, side ? -1 : 0, Y + y - DECK, 1]); };
      for (let k = 1; k <= N; k++) { if (r() > .2) continue; const h = Math.min(lh - 2.8, 5), hw = Math.min(w * .85, h * (.6 + r() * .9)); if (h < 2.4) continue; put(D - Math.max(back(k), back(k + 1)) - 2.4 + SHOP_OFF, (r() * 2 - 1) * (w - hw), 8 + (k - 1) * lh + 1.3, hw, h, false); }
      if (r() < .3 && N > 1) { const k = 1 + Math.floor(r() * (N - 1)), t = Math.min(N + 1, k + 1 + Math.floor(r() * 3)), y0 = 8 + (k - 1) * lh + .4, h = (t - k) * lh - 1.6, hw = 1 + Math.min(1.2, h * .06); let e = 1e9; for (let j = k; j <= t; j++) e = Math.min(e, back(j)); if (h > 4.5) put(D - e + .35 + hw, (r() * 2 - 1) * w * .95, y0, hw, h, true); }
    }
  }
  // 大的排前面：离得远时只画前面一段
  out.sort((p, q) => size(q) - size(p)); const d = new Float32Array(out.length * STRIDE); out.forEach((q, k) => d.set(q, k * STRIDE)); return { d, n: out.length, share: lit / open, big, spires };
}
const size = (q: number[]) => Math.sqrt((q[5] + q[6]) * q[7]);
/** 不算切角的半宽：绕楼的屏在拐角处要接上 */
function secHalf(g: Seg, i: number, y: number): number { const k = clamp((y - g.y0) / (g.y1 - g.y0)), j = i % 2 ? 2 : 3; return g.p[j] + (g.q[j] - g.p[j]) * k; }
/** 按大小排好以后，边长不小于 m 米的有多少块 */
export function upTo(d: Float32Array, m: number): number { let a = 0, b = d.length / STRIDE; while (a < b) { const c = (a + b) >> 1, o = c * STRIDE; if (Math.sqrt((d[o + 5] + d[o + 6]) * d[o + 7]) >= m) a = c + 1; else b = c; } return a; }
