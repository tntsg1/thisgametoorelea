// 门前台地上的旧防线：一道道横在河岸和崖脚之间，路从缺口里穿过去。依据：门前要有谷底道路、旧的防御工事、车辙（主会话第三次答复）；
// 整体陈旧、萧条（652 章，转述）。防线的道数、位置、样式都是推测。
import { Surf, type TerrainPatch } from '../../../contracts/world.ts';
import { MAT } from '../../shared/style.ts';
import { mix, noise2, rng, smooth } from '../../shared/noise.ts';
import { COL, Pen, blend, pick, seeded, type C3, type Out, type Rnd } from './kit.ts';
import { SITE, frontW, frontX, riverAt, talus } from './plan.ts';
import { road, type Spot } from './track.ts';
import { lampPost, truck } from './town.ts';

/** 每道防线离门的南北距离；正的在南。越靠外的打得越烂 */
const LINES = [{ z: 2420, ruin: .55 }, { z: 1640, ruin: .35 }, { z: 900, ruin: .18 }, { z: -900, ruin: .2 }, { z: -1750, ruin: .45 }] as const;
const lineZ = (i: number, x: number) => LINES[i].z + 34 * Math.sin(x / 140 + i * 1.7) + 12 * Math.sin(x / 47 + i);
/** 台地在 z 处的东西边界：河岸、崖脚 */
const banks = (z: number): [number, number] => { const [c, h] = riverAt(z); return [c + h + 46, frontX(z) - frontW(z) - 34]; };
const roadX = (z: number) => z > 0 ? road(z)[0] : 1e9;
export const PART = 120;
export interface Fort extends Spot { line: number; seed: number }
let all: Fort[] | undefined;
/** 防线一百二十米一段；防线之间另有零散的废墟 */
export function forts(): Fort[] {
  if (all) return all; all = []; LINES.forEach((L, i) => { const [a, b] = banks(L.z), n = Math.max(1, Math.round((b - a) / PART)); for (let k = 0; k < n; k++) { const x = a + (b - a) * (k + .5) / n; all!.push({ id: all!.length, x, z: lineZ(i, x), line: i, seed: i * 50 + k }); } });
  const r = rng(4470); for (let i = 0; i < 60 && all.length < 46; i++) { const z = -2300 + r() * 5000, [a, b] = banks(z), x = mix(a, b, .08 + .84 * r()); if (Math.abs(z) < 380 || Math.abs(x - roadX(z)) < 52 || all.some(q => Math.hypot(q.x - x, q.z - z) < 120)) continue; all.push({ id: all.length, x, z, line: -1, seed: 500 + i }); } return all;
}
/** 小弹坑：靠外的防线前面最密 */
interface Hole { x: number; z: number; r: number }
let pits: Hole[] | undefined; const GR = 60, grid = new Map<number, Hole[]>(), gk = (i: number, j: number) => (i + 200) * 1000 + j + 200;
function holes(): Hole[] { if (pits) return pits; const r = rng(6520), o: Hole[] = []; for (let i = 0; i < 260 && o.length < 120; i++) { const L = LINES[Math.floor(r() * LINES.length)], z = L.z + Math.sign(L.z) * (60 + r() * 330) * (r() < .8 ? 1 : -.6), [a, b] = banks(z), x = mix(a, b, r()), q = 2.5 + r() ** 3 * 13; if (r() > L.ruin * 1.8 || Math.abs(x - roadX(z)) < 16 + q * 2) continue; o.push({ x, z, r: q }); }
  for (const h of o) for (let i = Math.floor((h.x - h.r * 2) / GR); i <= Math.floor((h.x + h.r * 2) / GR); i++) for (let j = Math.floor((h.z - h.r * 2) / GR); j <= Math.floor((h.z + h.r * 2) / GR); j++) (grid.get(gk(i, j)) ?? grid.set(gk(i, j), []).get(gk(i, j))!).push(h); return pits = o; }
/** 反坦克壕、小弹坑、被碾过的起伏 */
export const fortPatch: TerrainPatch = { id: 'rift:fort', siteKey: SITE, order: 7, bounds: [-1000, -2700, 0, 3000], apply(x, z, _c, g) {
  if (g.water > g.h) return; if (!pits) holes(); const [a, b] = banks(z), w = smooth(a - 26, a + 14, x) * (1 - smooth(b - 6, b + 22, x)) * (1 - smooth(2700, 3000, z)) * smooth(-2700, -2400, z); if (w <= 0) return; let h = noise2(x / 23, z / 23, 31) * .35 + noise2(x / 7, z / 7, 32) * .1, bare = 0; const off = Math.abs(x - roadX(z)), k = smooth(12, 30, off) * smooth(330, 460, Math.abs(z));
  LINES.forEach((L, i) => { if (Math.abs(z - L.z) > 90) return; const s = Math.sign(L.z), d = (z - lineZ(i, x)) * s - 25 - 4 * noise2(x / 40, 2, 33), e = Math.abs(d); if (e < 16) { const fill = 1 - .75 * smooth(.1, .5, noise2(x / 55, i * 9, 34) + L.ruin * .5); h += (-3.9 * (1 - smooth(2.6, 7.6, e)) + 1.1 * Math.exp(-((e - 10) ** 2) / 9)) * fill; bare = Math.max(bare, 1 - smooth(8, 16, e)); } });
  for (const c of grid.get(gk(Math.floor(x / GR), Math.floor(z / GR))) ?? []) { const t = Math.hypot(x - c.x, z - c.z) / c.r; if (t < 2) { h += c.r * (t < 1 ? -.3 + .38 * t * t : .08 * Math.exp(-(t - 1) * 4)); bare = Math.max(bare, 1 - smooth(1.2, 2, t)); } }
  g.h += h * w * k; if (bare > 0 && k > .5) { g.surf = Surf.Gravel; g.surfW = Math.max(g.surfW, .5 * bare * w); } } };

// ───────── 地面上的痕迹 ─────────
type P2 = [number, number]; interface Rut { p: P2[]; a: number }
let stones: [number, number, number, number][] = [];
let ruts: Rut[] | undefined, spots: [number, number, number, number, number, string, number][] | undefined;
const bend = (a: P2, b: P2, k: number): P2[] => { const o: P2[] = [], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; for (let i = 0; i <= 14; i++) { const t = i / 14, e = Math.sin(Math.PI * t) * k + Math.sin(t * 9 + k) * 2.2; o.push([a[0] + dx * t - dz / L * e, a[1] + dz * t + dx / L * e]); } return o; };
/** 车辙：从大路岔出去，绕到各道防线、废墟和门前空场；空场上还有掉头压出的圈 */
function marks() { const r = rng(4472); ruts = []; spots = []; const at = (z: number): P2 => z > 0 ? [road(z)[0], z] : [-380 + r() * 60, -260];
  for (const f of forts()) for (let n = 0; n < (f.line < 0 ? 2 : 1); n++) { const s = f.z > 0 ? Math.max(20, f.z - 120 - r() * 300) : 0; ruts.push({ p: bend(at(s), [f.x + (r() - .5) * 60, f.z - Math.sign(f.z) * (18 + r() * 20)], (r() - .5) * 110), a: .3 + r() * .5 }); }
  for (let i = 0; i < 20; i++) { const x = -640 + r() * 420, z = (r() - .5) * 620, q = 11 + r() * 26, a = r() * 6.28, p: P2[] = []; for (let k = 0; k <= 16; k++) { const e = a + k / 16 * (1.6 + r() * .1) * 2.4; p.push([x + Math.cos(e) * q * (1 + k * .03), z + Math.sin(e) * q]); } ruts.push({ p, a: .25 + r() * .4 }); }
  for (let i = 0; i < 26; i++) { const z = (r() - .5) * 700; ruts.push({ p: bend([-485 + (r() - .5) * 90, z], [-190 + r() * 30, (r() - .5) * 170], (r() - .5) * 60), a: .3 + r() * .5 }); }
  for (let i = 0; i < 190; i++) { const z = -2400 + r() * 5100, [a, b] = banks(z), x = mix(a, b, r()), R = 8 + r() ** 2 * 62; spots.push([x, z, R, R * (.3 + r() * .5), r() * 3.14, pick(r, [MAT.soil, MAT.concrete, MAT.sand, MAT.graphite, MAT.soil]), .05 + r() * .13]); } for (const h of holes()) spots.push([h.x, h.z, h.r * 1.9, h.r * 1.8, 0, MAT.graphite, .2]);
  // 崖脚的碎石坡：灰褐色的底子，上面撒满大小石块
  stones = []; for (const s of [1, -1]) for (let k = 0; k < 9000; k++) { const Z = 625 + r() * 1900, z = Z * s, d = r() ** 1.5 * 125 - 6, h = talus(Z, Math.max(0, d), s * 3); if (h < .3 || r() > .25 + h / 9) continue; const q = r(); stones.push([frontX(z) - frontW(z) - d, z, .2 + q ** 5 * 1.3, Math.floor(r() * 4)]); if (k % 9 === 0) spots.push([frontX(z) - frontW(z) - d, z, 9 + r() * 9, 6 + r() * 6, r() * 3, r() < .6 ? MAT.concrete : MAT.soil, .16]); }
}
/** 由 track.ts 的贴图层调用：先铺深浅不一的土色，再画车辙 */
export function drawMarks(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, v: { minX: number; maxX: number; minZ: number; maxZ: number; pxPerM: number }) {
  if (v.maxX < -1000 || v.minX > 0 || v.maxZ < -2700 || v.minZ > 3000 || v.pxPerM < .05) return; if (!ruts) marks(); c.save(); c.lineCap = c.lineJoin = 'round';
  for (const [x, z, a, b, e, col, al] of spots!) { if (x + a < v.minX || x - a > v.maxX || z + a < v.minZ || z - a > v.maxZ) continue; for (const k of [1, .74, .45]) { c.globalAlpha = al * .55; c.fillStyle = col; c.beginPath(); c.ellipse(x, z, a * k, b * k, e, 0, 6.2832); c.fill(); } }
  /* 贴着看时淡掉，免得石头变成一块块斑点 */ const near = 1 - smooth(1.4, 3.6, v.pxPerM); if (v.pxPerM > .3 && near > 0) { const cs = [MAT.graphite, MAT.concrete, MAT.soil, MAT.ceramic]; for (const [x, z, a, k] of stones) { if (x < v.minX - 3 || x > v.maxX + 3 || z < v.minZ - 3 || z > v.maxZ + 3) continue; c.globalAlpha = (k === 3 ? .28 : .5) * near; c.fillStyle = cs[k]; const w = Math.max(a, .5 / v.pxPerM); c.beginPath(); c.ellipse(x, z, w, w * .7, k + x, 0, 6.2832); c.fill(); } }
  for (const q of ruts!) { const side = (d: number) => { c.beginPath(); q.p.forEach((p, i) => { const n = q.p[Math.min(q.p.length - 1, i + 1)], m = q.p[Math.max(0, i - 1)], L = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1, x = p[0] - (n[1] - m[1]) / L * d, z = p[1] + (n[0] - m[0]) / L * d; if (i) c.lineTo(x, z); else c.moveTo(x, z); }); }; side(0); c.strokeStyle = MAT.sand; c.globalAlpha = q.a * .3; c.lineWidth = 4.6; c.stroke(); if (v.pxPerM < .4) continue; c.strokeStyle = MAT.soil; for (const [d, k] of [[-1.05, .9], [1.05, .9], [-1.6, .45], [1.7, .4]]) { side(d); c.globalAlpha = q.a * k * .8; c.lineWidth = Math.max(.42, .8 / v.pxPerM); c.stroke(); } } c.restore();
}

// ───────── 构件 ─────────
const oct = (R: number, n = 8, q = 0): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 6.2832 + q; return [Math.cos(a) * R, Math.sin(a) * R]; });
const con = (r: Rnd): C3 => blend(COL.concrete, COL.sand, .25 + r() * .3, .8 + r() * .16);
/** 碉堡：八角形厚墙，前面一道横射孔，顶上压着厚板；塌了的只剩歪倒的墙和露筋 */
function bunker(p: Pen, r: Rnd, broken: boolean) {
  const m = p.m, lod = p.lod, c = con(r), seed = r() * 200; p.mat('bigwall', 'concrete_worn', c, { seed, wear: .95, soot: broken ? .5 : .15 });
  if (broken) { m.loft(oct(6.4), oct(6.1), -2, .9 + r(), { flat: true }); m.cap(oct(5.2), .5); for (let i = 0; i < 6; i++) { const a = r() * 6.28, q = p.world(Math.cos(a) * (3 + r() * 5), 0, Math.sin(a) * (3 + r() * 5)); m.frame(q[0], q[1], q[2], Math.cos(a), Math.sin(a), .3 + r() * .7, r() * 6.28); m.box(0, -.6, 0, 1 + r() * 2, .3 + r() * .5, .8 + r() * 1.6, { bottom: true }); } p.at(p.x, p.y, p.z, p.ux, p.uz); if (lod > 1) { p.mat('plain', 'rust', COL.rust, { wear: 1 }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; m.bar([Math.cos(a) * 6, .8, Math.sin(a) * 6], [Math.cos(a) * (6 + r()), 1.6 + r() * 1.2, Math.sin(a) * (6 + r())], .05); } } return; }
  m.loft(oct(6.4), oct(5.7), -2, 2.9, { flat: true }); m.loft(oct(6.3), oct(6), 2.9, 3.8, { flat: true }); m.cap(oct(6), 3.8, 1); if (lod > 1) for (const [y0, y1, w] of [[.7, 1.45, 3], [2.05, 2.75, 3.2]]) m.box(5.6, y0, 0, 1.1, y1, w, { bottom: true }); if (lod > 1) for (const s of [-1, 1]) m.box(5.6, 1.4, s * 2.7, 1.1, 2.1, .3); p.mat('plain', 'concrete_worn', blend(COL.graphite, COL.soil, .1, .25), { wear: .2 }); m.box(5.55, 1.45, 0, .45, 2.05, 2.4); m.box(-5.9, -.3, 0, .25, 1.9, .7);
  if (lod < 2) return; p.mat('plain', 'rust', blend(COL.rust, COL.graphite, .4), { wear: .9 }); m.tube(-1.5, 3.8, 2, .28, 4.7, .28, 8); m.bar([-2.5, 3.8, -2], [-2.5, 7.5 + r() * 2, -2], .06); for (let i = 0; i < 4; i++) m.bar([-6.4, .3 + i * .5, 1.6], [-6.4, .3 + i * .5, 2.2], .05); if (r() < .6) { p.mat('metal', 'rust', blend(COL.graphite, COL.rust, .5), { wear: .9 }); m.limb([[5.5, 1.75, .4], [8.2, 1.8, .55]], [.13, .09], 8, true); }
}
/** 旧炮塔：钢圈、斜面炮罩、两根长炮管 */
function gun(p: Pen, r: Rnd) { const m = p.m, c = blend(COL.olive, COL.rust, .35 + r() * .4, .8), up = .08 + r() * .25; p.mat('bigwall', 'concrete_worn', con(r), { seed: r() * 99, wear: .95 }); m.loft(oct(7.5, 12), oct(7, 12), -2, .7); m.cap(oct(7, 12), .7); p.mat('metal', 'rust', c, { wear: 1, seed: r() * 99 }); m.tube(0, .7, 0, 4.1, 1.3, 3.9, 14); m.loft([[-3.6, -2.7], [2.6, -2.7], [3.9, -1.2], [3.9, 1.2], [2.6, 2.7], [-3.6, 2.7]], [[-3, -2.1], [1.4, -2.1], [2.2, -.9], [2.2, .9], [1.4, 2.1], [-3, 2.1]], 1.3, 3.6, { flat: true }); m.cap([[-3, -2.1], [1.4, -2.1], [2.2, -.9], [2.2, .9], [1.4, 2.1], [-3, 2.1]], 3.6);
  for (const s of [-1, 1]) { const L = r() < .25 ? 3.5 : 11, y = 2.4; m.limb([[2.4, y, s * .75], [4.6, y + up * 2.2, s * .75], [2.4 + L, y + up * L, s * .75]], [.34, .27, .19], p.lod > 1 ? 10 : 6, true); } if (p.lod > 1) { m.box(-1.2, 3.6, 1, .5, 4, .5); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; m.box(Math.cos(a) * 5.4, .7, Math.sin(a) * 5.4, .14, .95, .14); } } }
/** 一段防线，或一处废墟。at 给出相对中心的地面高 */
export function fortPiece(o: Out, id: number, at: (x: number, z: number) => number) {
  const f = forts()[id], p = new Pen(o), m = p.m, lod = o.lod, r = seeded('旧防线', f.seed), g = (x: number, z: number) => at(x, z); if (f.line < 0) return ruin(p, r, f, at);
  const L = LINES[f.line], dir = Math.sign(L.z), Z = (x: number, out: number) => lineZ(f.line, f.x + x) - f.z + out * dir, gap = (x: number, w = 13) => Math.abs(f.x + x - roadX(L.z)) < w, H = PART / 2;
  // 反坦克桩：三排错开，倒的、缺的随破坏程度增加
  p.at(0, 0, 0); for (let k = 0; k < 3; k++) for (let x = -H + (k & 1) * 1.6; x < H; x += 3.2) { const q = r(), t = r(); if (gap(x) || q < L.ruin * .4) continue; const z = Z(x, 44 + k * 3), y = g(x, z), fall = q > 1 - L.ruin * .3; if (k + x === 0 || t < .2) p.mat('plain', 'concrete_worn', con(r), { seed: t * 250, wear: 1 }); m.frame(x, y, z, Math.cos(t * 6), Math.sin(t * 6), fall ? 1.1 : (t - .5) * .12, t * 6); const a = .85, b = .3; m.loft([[-a, -a], [a, -a], [a, a], [-a, a]], [[-b, -b], [b, -b], [b, b], [-b, b]], -.5, 1.25, { flat: true }); m.cap([[-b, -b], [b, -b], [b, b], [-b, b]], 1.25); }
  // 胸墙：一条土埂，背后是踩实的交通壕
  p.at(0, 0, 0); p.mat('plain', 'dirt', blend(COL.sand, COL.soil, .3, .95), { wear: .8 }); const n = lod > 1 ? 30 : 10; for (let i = 0; i < n; i++) { const a = -H + PART * i / n, b = a + PART / n; if (gap(a) || gap(b)) continue; const hh = (x: number) => (1.5 - 1.2 * L.ruin * smooth(.1, .6, noise2((f.x + x) / 17, f.line, 41) + .3)), pt = (x: number, e: number, y: number) => { const z = Z(x, e); return [x, g(x, z) + y, z]; }, prof: [number, number][] = [[-2.6, -.4], [-1.1, 1], [.4, 1.02], [5.2, -.4]]; for (let k = 0; k < 3; k++) { const [e0, h0] = prof[k], [e1, h1] = prof[k + 1], q = [pt(a, e0, h0 > 0 ? h0 * hh(a) : h0), pt(b, e0, h0 > 0 ? h0 * hh(b) : h0), pt(b, e1, h1 > 0 ? h1 * hh(b) : h1), pt(a, e1, h1 > 0 ? h1 * hh(a) : h1)]; m.poly(dir > 0 ? [q[3], q[2], q[1], q[0]] : q); } }
  if (lod > 2) { p.mat('plain', 'dirt', blend(COL.canvas, COL.soil, .4), { wear: .9 }); for (let x = -H; x < H; x += .82) { if (gap(x) || noise2((f.x + x) / 11, 7, 42) < .05) continue; const z = Z(x, -.4), y = g(x, z) + 1.35 - .9 * L.ruin; for (let k = 0; k < 2; k++) if (r() < .85) m.limb([[x + k * .4 - .36, y + k * .24, z + (r() - .5) * .3], [x + k * .4 + .36, y + k * .24 + (r() - .5) * .08, z + (r() - .5) * .3]], [.2, .2], 6, true); } }
  // 铁丝网：歪歪扭扭的桩和垂下来的线
  if (lod > 1) { p.mat('plain', 'rust', blend(COL.rust, COL.graphite, .3), { wear: 1 }); for (const e of [58, 61]) { let q: number[] | undefined; for (let x = -H; x <= H; x += 4) { if (gap(x, 16) || r() < L.ruin * .3) { q = undefined; continue; } const z = Z(x, e), y = g(x, z), t = [x + (r() - .5) * .5, y + 1.3, z + (r() - .5) * .5]; m.bar([x, y - .3, z], t, .07); if (q && lod > 2) for (const k of [.05, .5, .9]) m.bar([q[0], q[1] - k, q[2]], [t[0], t[1] - k, t[2]], .022); q = t; } } }
  // 碉堡、炮位
  for (const x of [-H * .5, H * .5]) { if (gap(x, 20)) continue; const z = Z(x, -9), k = r(); p.at(x, g(x, z), z, (r() - .5) * .5, dir); if (k < .28) gun(p, r); else if (k < .86) bunker(p, r, r() < L.ruin); else ruinWalls(p, r); }
  // 路口的哨卡：错开的水泥墩、岗亭、抬起的栏杆、坏了的探照灯杆
  const rx = roadX(L.z + dir * 30) - f.x; if (Math.abs(rx) < H) { for (const [e, s] of [[14, -1], [32, 1], [50, -1]] as const) for (let k = 0; k < 3; k++) { const x = rx + s * (6.6 + k * 2.1), z = Z(rx, e); p.at(x, g(x, z), z, 1, (r() - .5) * .3); p.mat('plain', 'concrete_worn', con(r), { seed: k * 31, wear: .95 }); m.box(0, -.4, 0, .95, 1.1, .6); if (k === 0) { p.mat('plain', 'rust', blend(COL.rust, COL.ceramic, .35), { wear: .7 }); m.box(0, .45, -.62, .8, .75, .02); } }
    const z = Z(rx, -14), x = rx + 14; p.at(x, g(x, z), z, 0, dir); p.mat('flatOld', 'concrete_worn', con(r), { seed: 3, wear: .95 }); p.block(-2.4, 2.4, -2, 2, -1, 2.9); p.mat('roof', 'corrugated', blend(COL.alloy, COL.rust, .6), { wear: .9 }); p.top(-2.9, 3.1, -2.6, 2.6, 2.95); m.box(0, 2.9, 0, 3, 3.02, 2.6, { bottom: true }); p.mat('plain', 'rust', blend(COL.rust, COL.ceramic, .3), { wear: .8 }); m.bar([1, 1, -4.2], [1.2, 7.4, -6.5], .16); m.tube(1, -.2, -4.2, .22, 1.2, .2, 8); const px = rx - 14; p.at(px, g(px, z), z, 0, dir); if (f.line === 2) lampPost(p, 0, 0, false, r, 1, 10); else { p.mat('plain', 'rust', COL.graphite, { wear: .9 }); m.bar([0, 0, 0], [1.2, 9, .8], .2); m.box(1.2, 8.8, .8, .5, 9.5, .7, { bottom: true }); } }
  if (r() < .6) { const x = (r() - .5) * 80, z = Z(x, -30 - r() * 12); if (!gap(x, 14)) { p.at(x, g(x, z) - .3, z, r() - .5, r() - .5); truck(p, 0, 0, r); } }
}
/** 塌了一半的营房墙 */
function ruinWalls(p: Pen, r: Rnd) { const m = p.m, w = 5 + r() * 5, d = 3.5 + r() * 2, c = con(r); p.mat('bigwall', 'concrete_worn', c, { seed: r() * 99, wear: 1, soot: .3 }); const run = (s0: number, t0: number, s1: number, t1: number) => { const L = Math.hypot(s1 - s0, t1 - t0), n = Math.ceil(L / 1.5); for (let i = 0; i < n; i++) { const a = (i + .5) / n, h = Math.max(.2, 2.9 * (.5 + noise2(a * L / 3, s0 + t0 * 3 + w, 43) * 1.1)), s = mix(s0, s1, a), t = mix(t0, t1, a); m.box(s, -.8, t, s0 === s1 ? .16 : L / n / 2, Math.min(2.9, h), s0 === s1 ? L / n / 2 : .16); } }; run(-w, -d, w, -d); run(-w, d, w, d); run(-w, -d, -w, d); run(w, -d, w, d); p.mat('plain', 'gravel', blend(COL.concrete, COL.sand, .5, .8), { wear: .9 }); m.flat(-w, -d, w, d, .06);
  if (p.lod > 1) for (let i = 0; i < 16; i++) { const s = (r() - .5) * w * 2.6, t = (r() - .5) * d * 3, k = .2 + r() * .5; m.box(s, -.1, t, k, k * (.4 + r() * .6), k * (.5 + r())); } }
/** 防线之间的零散废墟：营房、废车、油桶、倒下的灯杆 */
function ruin(p: Pen, r: Rnd, f: Fort, at: (x: number, z: number) => number) { const m = p.m, n = 1 + Math.floor(r() * 3), a = r() * 3.14, put = (x: number, z: number, e = a, dy = 0) => p.at(x, at(x, z) + dy, z, Math.cos(e), Math.sin(e)); void f;
  for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 24; put(Math.cos(a) * s, Math.sin(a) * s); if (r() < .75) ruinWalls(p, r); else bunker(p, r, r() < .5); }
  for (let i = 0; i < 2; i++) if (r() < .6) { const e = r() * 6.28, d = 20 + r() * 25; put(Math.cos(e) * d, Math.sin(e) * d, r() * 6.28, -.35); truck(p, 0, 0, r); }
  if (p.lod > 1) { for (let i = 0; i < 12; i++) { const e = r() * 6.28, d = 6 + r() * 30; put(Math.cos(e) * d, Math.sin(e) * d, r() * 6); p.mat('metal', 'rust', blend(COL.rust, pick(r, [COL.olive, COL.graphite, COL.canvas]), r() * .7), { wear: 1, seed: i * 19 }); if (r() < .5) m.tube(0, -.05, 0, .3, .85, .3, 9); else m.limb([[-.43, .27, 0], [.43, .27, 0]], [.3, .3], 9, true); } put(12, -9); p.mat('plain', 'rust', COL.graphite, { wear: .9 }); m.bar([0, .2, 0], [8, .35, 1.5], .16); }
}
