// 亚文特城打仗时留下的：城南被炮火打烂的街区、摔下来的飞艇、烟。
// 写到的：炮火从南边打进来，城南浓烟滚滚（964、965）；一艘飞艇的炮舱殉爆，慢慢坠在一片废墟上（965）；天亮时到处是冒烟的混凝土残骸（967）。
// 推测的：打烂的范围和轻重，飞艇落在哪一格、断成几截，每根烟柱的位置。后来修没修没有写到，所以一直留着。
import { STEAM } from './cast.ts';
import { place, type Era as KitEra } from '../../kit.ts';
import { M, type Bld } from '../../city.ts';
import type { Fire } from '../../fx.ts';
import { pile } from '../../north/kit.ts';
import { hullAt, hullPart, tailPart, wingPart } from '../luoye/airship.ts';
import { COAL, CONC, CONCS, IRON, MC, PI, Site, SOOT, TAU, cos, face, hypot, jig, max, min, mix, mx, pl, rng, sin, st, type Mesh, type P, type Pen, type RGB } from './kit.ts';
import { A, L, PADS, T, U, lot, mid, padD, smooth, wn } from './plan.ts';

/** 飞艇落在这一格的正中（街网坐标） */
const SHIP = { s: -2400, t: 6400, a: .42 } as const, PL = Object.values(PADS);
/** 离飞艇残骸多远（顺着艇身的长条），米 */
const shipD = (s: number, t: number): number => { const u = s - SHIP.s, v = t - SHIP.t, c = cos(SHIP.a), d = sin(SHIP.a), a = u * c + v * d, b = -u * d + v * c; return max(Math.abs(a) - 268, Math.abs(b) - 92); };
/** 一个地方被打得多烂，0–1：越往南越重，一片一片的 */
export const hurt = (x: number, z: number): number => { const [s, t] = L(x, z); if (t < 3700) return 0; const n = wn(x, z, 760, 61) + .5 * wn(x, z, 260, 62), k = smooth(3900, 8300, t) * (1 - smooth(4200, 7600, Math.abs(s - 700))); return max(k * smooth(-.55, .4, n), 1.4 * (1 - smooth(-10, 60, shipD(s, t)))); };
/** 逐栋改楼 */
export function storm(q: Bld): void {
  const h = hurt(q.x, q.z); if (h < .07 || q.m === M.Rubble || PL.some(p => padD(p, q.x, q.z) < 12)) return; const [s, t] = L(q.x, q.z), v = (q.seed * 7919 & 1023) / 1023, w = (q.seed * 104729 & 255) / 255, under = shipD(s, t) < 14; q.soot = max(q.soot, min(1, h * (.35 + .6 * w))); q.lit *= .15;
  if (under || v < h * .42) { q.h = under ? 1.4 + w * 1.6 : min(9, 2.2 + q.h * .1 + w * 2.4); Object.assign(q, { m: M.Rubble, sty: 'plain', mat: 'rubble', roof: 'rubble', tint: jig(CONCS[q.seed % 6], .84), keep: 1, lean: 0, fallen: false, green: 0, tag: undefined }); q.rtint = q.tint; }
  else if (v < h * 1.15 && q.h > 7) { q.keep = .22 + .62 * w; q.tag = undefined; if (q.m === M.Box) q.sty = 'panel'; }
}

/** 断口：烧黑的隔舱壁，一层层甲板的断边，翘出来的肋骨。s 是断口的位置，e 是断口朝哪边 */
function torn(m: Mesh, L: number, s: number, e: number, seed: number): void {
  const r = rng(seed), N = L > 1 ? 24 : 12, ring = (q: number, o = 0): number[][] => Array.from({ length: N }, (_, i) => hullAt(q, i / N * TAU, o)); pl(m, COAL, 5, .9); face(m, ring(s - e * 5, -1.2), [e, 0, 0]); if (L < 1) return;
  /* 断口往里五米的内壁 */ const a = ring(s, -.5), b = ring(s - e * 5, -.5); st(m, SOOT, 6, .95); for (let i = 0; i < N; i++) { const j = (i + 1) % N, n = a[i].map((_, k) => -(a[i][k] + a[j][k]) / 2); face(m, [a[i], a[j], b[j], b[i]], [0, n[1], n[2]]); }
  for (const y of [-20, -10, 0, 10, 20, 29]) { const w = hullAt(s, Math.asin(max(-1, min(1, y / 40))))[2] - 2.4; pl(m, jig(IRON, 1.1), y & 7, .9); m.box(s - e * (1 - r() * 3), y, 0, 4.6, y + .7, w, { bottom: true }); if (L > 1) { st(m, IRON, 2, .9); for (let k = 0; k < 7; k++) { const t = -w + (k + .5) * w * 2 / 7, l = 2 + r() * 7; m.bar([s, y + .3, t], [s + e * l, y - r() * 3.4, t + (r() - .5) * 3], .4); } } }
  st(m, jig(IRON, .85), 3, .95); for (let i = 0; i < (L > 1 ? 18 : 8); i++) { const a0 = r() * TAU, l = 4 + r() * 13, p = hullAt(s, a0), q = hullAt(s, a0, -3 - r() * 7); m.limb([p, [s + e * l * .5, p[1], p[2]], [s + e * l, q[1], q[2]]], [.7, .5, .3], L > 1 ? 5 : 3, true); }
}
/** 光剩骨架的一段：一圈圈肋、几根纵梁，下半截还挂着蒙皮 */
function bones(m: Mesh, L: number, s0: number, s1: number): void {
  const r = rng(9651), N = L > 1 ? 20 : 10, n = L > 1 ? 7 : 4; st(m, jig(IRON, .9), 4, .95); for (let i = 0; i < n; i++) { const s = mix(s0, s1, (i + .5) / n), from = -.9 + r() * .5, to = PI + .9 - r() * (i % 2 ? 1.9 : .6), pts = Array.from({ length: N + 1 }, (_, k) => hullAt(s, mix(from, to, k / N), -.4)); m.limb(pts, pts.map(() => .75), L > 1 ? 5 : 3, true); }
  for (const a of [-.6, -.1, .5, 1.1, PI - 1, PI - .4, PI + .2, PI + .7]) { const l = r() < .3 ? .55 : 1, pts = [0, .33, .66, 1].map(u => hullAt(mix(s0, mix(s0, s1, l), u), a, -.8)); m.limb(pts, pts.map(() => .55), L > 1 ? 5 : 3, true); }
}
const wreckShip = place('yw:wreckship', [], [T.flesh, T.fall], (ch, e: KitEra) => {
  if (ch < T.flesh) return; const O = U(SHIP.s, SHIP.t), a0 = A + SHIP.a, S = new Site(e, O, a0), r = rng(9650);
  S.area([[-262, -58], [-120, -84], [60, -78], [250, -40], [262, 26], [120, 82], [-90, 86], [-250, 50]], mx(MC.soil, MC.graphite, .55, .62), .95); for (let i = 0; i < 26; i++) S.spot((r() - .5) * 520, (r() - .5) * 170, 14 + r() * 26, i % 3 ? SOOT : mx(MC.graphite, MC.concrete, .3, .8), .8, .5, i);
  /** 一截残骸：位置、转角、离地多高、往哪边歪多少 */ const part = (s: number, t: number, da: number, H: number, lean: number, dir: number, R: number, at: number, f: (m: Mesh, lod: number) => void): void => S.put(s, t, da, R, 0, p => { const m = p.f(), y = p.y, c = cos(p.a), d = sin(p.a), o = m.frame(p.x, y + H, p.z, c, d, lean, dir); void o; const back = m.sub(-at, 0, 0, 1, 0), mat = m.mat; /* 烧过的船壳不反光，灯全灭 */ m.mat = (q, l, k, v) => q === 'armor' ? mat.call(m, 'plain', 'concrete_worn', mx(jig(k as RGB, 1.15), SOOT, .45), { ...v, wear: .5, soot: .9 }) : q === 'lamp' ? mat.call(m, 'plain', 'concrete', COAL, {}) : mat.call(m, q, l, k, v); try { f(m, p.lod); } finally { m.mat = mat; } back(); });
  /* 前半截：艇首栽在地里，尾巴一头翘着 */ part(128, -14, .06, 24, .05, a0, 136, 146, (m, L) => { hullPart(m, L, 46, 146, 1); hullPart(m, L, 146, 248, 2); torn(m, L, 46, -1, 11); });
  /* 炸空了的中段 */ part(-18, 4, -.05, 19, .06, a0 + PI / 2, 60, -10, (m, L) => bones(m, L, -52, 34));
  /* 后半截：侧着躺下，尾翼支在地上 */ part(-168, 22, .24, 22, .3, a0 + PI / 2 + .24, 120, -160, (m, L) => { hullPart(m, L, -250, -168, 3); hullPart(m, L, -168, -76, 4); torn(m, L, -76, 1, 12); tailPart(m, L); });
  /* 翅膀：左边的连着前半截、搭在地上，右边的整片甩出去 */ part(62, -96, .12, 1.5, .1, a0 + PI / 2, 80, 45, (m, L) => { const b = m.sub(0, 0, 86, 1, 0); wingPart(m, -1, L); b(); }); part(-40, 118, 2.2, -3.4, .07, a0 + 1, 80, 45, (m, L) => { const b = m.sub(0, 0, -96, 1, 0); wingPart(m, 1, L); b(); });
  /* 碎片：蒙皮、炮管、压塌的墙 */ for (let i = 0; i < 90; i++) { const s = (r() + r() - 1) * 300, t = (r() + r() - 1) * 130, l = 1.5 + r() * r() * 8; S.put(s, t, r() * TAU, l + 1, i % 3 ? 2 : 1, (p: Pen) => { const m = p.f(), q = rng(i * 7 + 3); if (i % 5 === 0) return pile(p, 3 + l * .5, 1.2 + q(), 'rubble', jig(CONC, .8), i); st(m, i % 2 ? IRON : mx(MC.graphite, MC.alloy, .16, .8), i, .95); m.bar([-l, -.2, 0], [l, .4 + q() * 2.6, (q() - .5) * 3], .8 + q() * 3, .12); if (p.lod > 1) for (let k = -2; k <= 2; k++) m.bar([k * l * .36, 0, -.8], [k * l * .36, .7 + q(), .8], .22); }); }
});
/** 残骸不清地面：底下的街坊已经是废墟。编号上只登记这一片范围 */
export const wreck965 = { ...wreckShip, poly: [] as P[], b: (() => { const q = lot(SHIP.s - 340, SHIP.t - 260, SHIP.s + 340, SHIP.t + 260), xs = q.map(p => p[0]), zs = q.map(p => p[1]); return { x0: min(...xs), z0: min(...zs), x1: max(...xs), z1: max(...zs) }; })() };

const at = (s: number, t: number, h: number, k: number, up = 1): [number, number, number, number, number] => { const [x, z] = U(s, t); return [x, z, h, k, up]; }, STEEL = mid(PADS.steel), sp = (s: number, t: number, h: number, k: number, up: number): [number, number, number, number, number] => { const [a, b] = U(s, t); return [STEEL[0] + a, STEEL[1] + b, h, k, up]; };
const flues = [0, 1, 3].map(i => sp(-238 + i * 150, -50, 190, .5, 73)), towers = [at(-228, 330, 80, .32, 67), at(-162, 330, 74, .28, 67)], cool = [sp(440, 440, 150, .55, 87), sp(526, 440, 140, .5, 87)];
export const smoke: Fire[] = [
  ...[{ from: 1, to: T.siege }, { from: T.after, to: 1e9 }].flatMap((q): Fire[] => [{ at: flues, ...q, R: 1300 }, { at: towers, ...q, steam: true, R: 700 }, { at: cool, ...q, steam: true, R: 800 }]),
  { at: STEAM, from: 1, to: T.siege, steam: true, R: 900 },
  { at: [at(-400, 7300, 330, .9), at(1500, 6500, 260, .8), at(2700, 7900, 360, .95), at(-1500, 8300, 300, .85), at(500, 8900, 340, .9), at(3900, 7000, 240, .7), at(1900, 9300, 280, .8), at(-3400, 7700, 230, .7)], from: T.siege, to: 968, black: true, R: 5600 },
  { at: [at(SHIP.s - 10, SHIP.t, 300, 1), at(SHIP.s + 60, SHIP.t + 30, 220, .8), at(SHIP.s - 90, SHIP.t - 20, 200, .7)], from: T.flesh, to: 968, black: true, R: 900 },
];
void hypot;
