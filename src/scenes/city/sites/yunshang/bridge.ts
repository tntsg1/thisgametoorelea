// 跨江大桥：六车道斜拉桥，战争里断了两跨，南北两岸从此只能坐船来往。书里只写云上市是大江入海口的大都市废墟（145、519），桥的样子和怎么断的是推测。
// 两座钻石形索塔立在江里，主跨 500 米：南半边的梁还挂在索上，断头垂进水里；北塔外侧的边跨整个掉了，断索从塔上垂下来，塔身往江心歪了一点。
import type { P } from '../../poly.ts';
import { LV } from './plan.ts';
import { GW, H, K, Pen, Site, abs, brush, cable, car, girder, hash3, jig, make, mx, oct, old, pose, rng, whip, type Mesh } from './bits.ts';

/** 桥头和引桥接上的高度、塔的位置、河床 */
const Y0 = 23.4, TW = 250, END = 500, BED = -10.9, TOP = 206, JOIN = 132;
/** 桥面的高度 */
const yd = (s: number) => Y0 + 5.5 * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(s) / END)));
/** 塔身往江心歪：每高一米偏多少 */
const lean = (n: number) => n < 0 ? .021 : 0;
/** 索在塔上的高度，k 从 0（最靠塔）到 1（最远） */
const anchor = (n: number, k: number, e: number): [number, number, number] => { const y = 137 + 58 * k; return [n * TW + (y - 30) * lean(n), y, e * (4.6 - 1.6 * k)]; };

/** 一座塔：承台、斜腿、横梁、合拢段、塔柱。broken 是塔顶折断的高度 */
function pylon(m: Mesh, lod: number, S: Site, n: number, broken: number): void {
  const [x, z] = S.w(n * TW, 0), st = old(41 + n, .1, .14), leg = (y: number) => y < 25 ? 20 + 7.4 * (y - 4) / 21 : 27.4 - 20.6 * Math.max(0, (y - 32) / (JOIN - 32)), sh = (y: number) => (y - 30) * (y > 30 ? lean(n) : 0);
  pose(m, [x, 0, z], S.a); m.mat('panelwall', 'concrete_worn', H.conc, st);
  // 承台和防撞墩
  m.mat('panelwall', 'concrete_worn', jig(H.conc, .9), { ...st, green: .45 }); m.loft(oct(17, 34, .42), oct(17, 34, .42), BED - 2, 3.4, { flat: true }); m.cap(oct(17, 34, .42), 3.4); m.mat('panelwall', 'concrete_worn', H.conc, st); m.loft(oct(13, 30, .4), oct(12, 28.5, .4), 3.4, 6); m.cap(oct(12, 28.5, .4), 6);
  if (lod > 0) { m.mat('metal', 'rust', H.rusty, st); for (const e of [-1, 1]) for (let i = 0; i < 8; i++) m.box(-13 + i * 3.7, -.6, e * 34.2, .5, 2.7, .3, { bottom: true }); }
  // 两条腿：桥面以下往外张，桥面以上往里收
  const Ys = [6, 24, 32, 65, 99, JOIN]; for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const y0 = Ys[i], y1 = Ys[i + 1], w = (y: number) => 5.2 - 1.6 * y / JOIN, d = (y: number) => 3.5 - .9 * y / JOIN, q = (y: number) => oct(w(y), d(y), .2, sh(y), e * leg(y)); m.mat('panelwall', 'concrete_worn', H.conc, { ...st, green: i < 1 ? .35 : .08 }); m.loft(q(y0), q(y1), y0, y1); }
  // 桥面下的横梁和腿上部的横梁
  m.mat('panelwall', 'concrete_worn', jig(H.conc, .95), st); m.box(0, 18.4, 0, 3.4, 24.6, 25, { bottom: true }); m.box(sh(104), 101, 0, 2.7, 105.5, 13.2, { bottom: true });
  // 合拢段、塔柱
  const col = (y: number) => oct(4.2 - .9 * (y - JOIN) / 74, 6.6 - 3.4 * (y - JOIN) / 74, .24, sh(y), 0); m.mat('panelwall', 'concrete_worn', H.conc, st); const yb = Math.min(TOP, broken); m.loft(oct(4.6, 9.2, .24, sh(JOIN - 7), 0), oct(4.6, 9.2, .24, sh(JOIN), 0), JOIN - 7, JOIN); m.cap(oct(4.6, 9.2, .24, sh(JOIN), 0), JOIN); m.loft(col(JOIN), col((JOIN + yb) / 2), JOIN, (JOIN + yb) / 2); m.loft(col((JOIN + yb) / 2), col(yb), (JOIN + yb) / 2, yb); m.cap(col(yb), yb);
  m.mat('metal', 'rust', H.paint, st); for (const e of [-1, 1]) m.box(sh(166), 136, 0, 4.35, Math.min(yb, 196), .9, { top: false }), void e; // 塔壁上嵌的钢锚箱，一条竖缝
  if (broken < TOP) { const r = rng(7); m.mat('panelwall', 'concrete_worn', jig(H.conc, .85), st); for (let i = 0; i < 6; i++) { const w = i * 1.05; m.loft(oct(.9 + r(), .8 + r(), .3, sh(yb) + Math.cos(w) * 2, Math.sin(w) * 2), oct(.3, .3, .3, sh(yb) + Math.cos(w) * 2.2, Math.sin(w) * 2.3), yb, yb + 1 + r() * 4); } if (lod > 0) { m.mat('metal', 'rust', H.rust, st); for (let i = 0; i < 26; i++) { const w = i * .2417, a = sh(yb) + Math.cos(w) * 2.9, b = Math.sin(w) * 3; m.limb([[a, yb - .5, b], [a + (r() - .5), yb + 2 + r() * 2, b + (r() - .5)], [a + (r() - .3) * 4, yb + 3 + r() * 4, b + (r() - .5) * 4]], [.09, .08, .05], 3); } } }
  else { m.mat('metal', 'rust', H.steel, st); m.box(sh(yb), yb, 0, 2.2, yb + 2.4, 1.8); m.limb([[sh(yb), yb + 2.4, 0], [sh(yb), yb + 15, 0]], [.3, .1], 5); if (lod > 1) for (const [a, h] of [[.9, 6], [-.9, 8]]) m.limb([[sh(yb) + a, yb + 2.4, .6], [sh(yb) + a, yb + h, .6]], [.08, .05], 4); }
  if (lod < 2) return;
  // 近处：检修门、爬梯、腿上的检修平台、泄水孔、模板对拉孔由材质画
  for (const e of [-1, 1]) { m.mat('metal', 'rust', H.rusty, st); m.box(5.1, 6, e * 21.2, .12, 8.2, .55); for (let y = 6; y < 23; y += 1) m.bar([5.35, y + .5, e * (leg(y) - .3)], [5.35, y + .5, e * (leg(y) + .3)], .04); for (const k of [-.35, .35]) m.bar([5.35, 6, e * (leg(6) + k)], [5.35, 23.5, e * (leg(23) + k)], .06); for (const y of [45, 75, 105]) { const t = e * leg(y), a = sh(y); m.box(a, y, t, 5.4, y + .12, 3.9, { bottom: true }); for (const k of [-1, 1]) { m.bar([a - 5.3, y + 1.1, t + k * 3.8], [a + 5.3, y + 1.1, t + k * 3.8], .06); m.bar([a + k * 5.3, y + 1.1, t - 3.8], [a + k * 5.3, y + 1.1, t + 3.8], .06); for (let i = -2; i < 3; i++) m.bar([a + i * 2.6, y, t + k * 3.8], [a + i * 2.6, y + 1.1, t + k * 3.8], .05); } } }
}
/** 水里和岸上的桥墩：两根墩柱加盖梁，top 是梁底 */
function pier(m: Mesh, lod: number, S: Site, s: number, top: number, base: number, stub = false): void {
  const [x, z] = S.w(s, 0), st = old(17 + s, .25, .1); pose(m, [x, 0, z], S.a); m.mat('panelwall', 'concrete_worn', H.conc, st); for (const e of [-1, 1]) { m.loft(oct(2.2, 3, .3, 0, e * 9.5), oct(1.9, 2.6, .3, 0, e * 9.5), base - 3, top - 2.6); m.loft(oct(3.2, 4.4, .3, 0, e * 9.5), oct(3.2, 4.4, .3, 0, e * 9.5), base - 3, Math.max(base, 0) + 1.2); m.cap(oct(3.2, 4.4, .3, 0, e * 9.5), Math.max(base, 0) + 1.2); }
  if (!stub) { m.box(0, top - 2.6, 0, 2.3, top - .4, 14, { bottom: true }); m.mat('metal', 'rust', H.rusty, st); for (const e of [-1, 0, 1]) m.box(0, top - .4, e * 9.5, 1, top, 1.4); } else { m.box(0, top - 2.6, -6, 2.3, top - .6, 7.8, { bottom: true }); if (lod > 1) { const r = rng(9); m.mat('metal', 'rust', H.rust, st); for (let i = 0; i < 16; i++) m.bar([(r() - .5) * 3.6, top - 1.6 + r(), 1.5], [(r() - .5) * 5, top - 3.5 + r() * 2.6, 2.4 + r() * 3], .07); } }
}

export const bridge = make('bridge', [], (S, _ch, e) => {
  const W = (s: number, t: number, y: number): number[] => { const q = S.w(s, t); return [q[0], y, q[1]]; }, put = (s: number, t: number, r: number, min: number, f: (m: Mesh, lod: number) => void, max?: number) => { const q = S.w(s, t); abs(e, q[0], q[1], r, min, f, max); e.items[e.items.length - 1].wet = true; };
  /** 一段还架着的梁，从 a 到 b；每 25 米一折，跟着桥面的弧线走 */
  const run = (a: number, b: number, ea = false, eb = false, sag: (s: number) => number = () => 0) => { const n = Math.max(1, Math.round((b - a) / 50)); for (let i = 0; i < n; i++) { const s0 = a + (b - a) * i / n, s1 = a + (b - a) * (i + 1) / n; put((s0 + s1) / 2, 0, 34, 0, (m, lod) => { const k = 2, y = (s: number) => yd(s) - sag(s); for (let j = 0; j < k; j++) { const u0 = s0 + (s1 - s0) * j / k, u1 = s0 + (s1 - s0) * (j + 1) / k, L = Math.hypot(u1 - u0, y(u1) - y(u0)); pose(m, W(u0, 0, y(u0)), S.a, Math.atan2(y(u1) - y(u0), u1 - u0)); girder(m, lod, L + .02, { seed: 300 + Math.round(u0), v0: (u0 + 1000) % 72, ea: ea && !i && !j, eb: eb && i === n - 1 && j === k - 1 }); } });
    // 桥面上的旧车、灯杆、裂缝里长出来的草木
    put((s0 + s1) / 2, 0, 34, 1, (m, lod) => { const r = rng(Math.round(s0) * 13 + 5), y = (s: number) => yd(s) - sag(s); for (let j = 0; j < 7; j++) { const u = s0 + 3 + r() * (s1 - s0 - 6), lane = Math.floor(r() * 10) - 4.5, t = lane * 3.6, q = W(u, t, y(u)); if (r() < .72) car(m, q[0], q[1], q[2], S.a + (t > 0 ? 0 : Math.PI) + (r() - .5) * (r() < .25 ? 1.8 : .22), r, lod, .5); }
      m.mat('metal', 'rust', H.rusty, old(5)); for (let u = Math.ceil(s0 / 32) * 32; u < s1; u += 32) for (const k of [-1, 1]) if (hash3(u, k, 3) < .7) { pose(m, W(u, k * (GW + .6), y(u)), S.a); m.mat('metal', 'rust', H.rusty, old(5)); const h = hash3(u, k, 4) < .2 ? 5 : 11; m.limb([[0, -.4, 0], [0, h, 0]], [.17, .1], lod > 1 ? 7 : 4); if (h > 6) { m.bar([0, h, 0], [0, h + .5, -k * 3.2], .1); if (lod > 1) m.box(0, h + .38, -k * 3.2, .16, h + .56, .5, { bottom: true }); } } });
    { const q = S.w((s0 + s1) / 2, 0), a0 = S.a; e.items.push({ x: q[0], z: q[1], r: 34, min: 2, wet: true, build(m, _y, lod, gy, lf) { const p = new Pen(m, lf, lod, gy, q[0], q[1], a0), r = rng(Math.round(s0) + 77), mid = (s0 + s1) / 2; for (let j = 0; j < 16; j++) { const u = s0 + r() * (s1 - s0), edge = r() < .7; brush(p, [[u - mid, edge ? (r() < .5 ? -1 : 1) * (GW - .9 - r() * 1.4) : (r() - .5) * 2, .5 + r() * 1.1]], j + Math.round(s0), yd(u) - sag(u)); } } }); } } };
  const droopN = (s: number) => s > -230 ? ((s + 230) / 110) ** 2 * 3.2 : 0, droopS = (s: number) => s < 170 ? ((170 - s) / 130) ** 2 * 2.6 : 0;
  // 北岸引桥、北边跨的两截断头、主跨北段
  run(-END, -441, false, true); run(-292, -120, true, true, droopN); run(36, TW, true, false, droopS); run(TW, END);
  // 南段的断头：梁折在 36 米处，后面 46 米挂着垂进江里
  const yb = yd(36) - droopS(36), pitch = -.86; put(16, 0, 48, 0, (m, lod) => { pose(m, W(35.4, 0, yb - 1.4), S.a + Math.PI, pitch, .05); girder(m, lod, 47, { seed: 911, v0: 20, ea: true, eb: true }); });
  // 掉进江里的几截：一头翘出水面，或者侧着露出半边
  for (const [s, t, y, a, pt, rl, L, seed] of [[-30, 5, 7.5, .12, -.36, .1, 46, 921], [-94, -7, -4.6, -.3, .05, .47, 40, 922], [-333, 3, -2.8, .1, .06, -.33, 36, 923], [-436, 0, 18.6, 0, -.6, -.04, 48, 924]] as number[][]) put(s, t, 40, 0, (m, lod) => { pose(m, W(s, t, y), S.a + a, pt, rl); girder(m, lod, L, { seed, ea: true, eb: true }); });
  for (const s of [-345, 345]) put(s, 0, 16, 0, (m, lod) => pier(m, lod, S, s, yd(s) - 3.6, BED, s < 0)); for (const s of [-442, 442]) put(s, 0, 16, 0, (m, lod) => pier(m, lod, S, s, yd(s) - 3.6, -5)); for (const s of [-END, END]) put(s, 0, 16, 0, (m, lod) => pier(m, lod, S, s, yd(s) - 3.6, 4));
  put(-TW, 0, 110, 0, (m, lod) => pylon(m, lod, S, -1, 188)); put(TW, 0, 110, 0, (m, lod) => pylon(m, lod, S, 1, 999));
  // 拉索：每塔两个索面、前后各 13 对
  const N = 13; for (const n of [-1, 1]) for (const f of [-1, 1]) { const out = f * n > 0; put(n * TW + f * 60, 0, 130, 0, (m, lod) => { const r = rng(n * 7 + f * 3 + 50); for (let i = 0; i < N; i++) for (const g of [-1, 1]) { const u = n * TW + f * (22 + i * (out ? 13.4 : 15.6)), q = anchor(n, i / (N - 1), g), a = W(q[0], q[2], q[1]), gone = n < 0 ? out ? u < -291 : u > -123 : !out && u < 38, lost = !gone && hash3(i, g * 3 + n, f + 9) < .1, y = yd(u) - (n < 0 ? out ? 0 : droopN(u) : out ? 0 : droopS(u)) + .1; if (!gone && !lost) cable(m, lod, a, W(u, g * (GW + .9), y)); else if (hash3(i, g + 5, n + f) < .72) { const d = S.w(f, g * .25), L = 60 + r() * 105; whip(m, lod, a, L, d[0] - S.o[0], d[1] - S.o[1], r); } } }); }
  // 桥下的浮木和油桶堆在承台上，水鸟落在横梁上留下的白印由材质画
  for (const n of [-1, 1]) put(n * TW, n * 30, 12, 2, (m, lod) => { const r = rng(n + 60), q = S.w(n * TW, -30); pose(m, [q[0], 3.4, q[1]], S.a); for (let i = 0; i < 9; i++) { const a = r() * 3, x = (r() - .5) * 20, L = 1.5 + r() * 3; m.mat('plain', 'bark', K.old, old(i)); m.limb([[x, .2, -2], [x + Math.cos(a) * L, .3 + r() * .5, -2 + Math.sin(a) * L]], [.16, .1], lod > 2 ? 7 : 4, true); } });
  void mx; void (0 as unknown as P);
});
