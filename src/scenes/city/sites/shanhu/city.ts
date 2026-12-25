// 珊瑚城的手工场地：穹顶和管道、停泊站和潜艇工厂、珊瑚和海藻、城外的研究站和变种人的窝棚。各章段的样子见 plan.ts 的 T。
import { mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { At, lampBox, mx, MC, type Era, type P, type Pen } from '../haiya1/lib.ts';
import { beacon, barrel, berth, berthInside, works } from './halls.ts';
import { GATE, gate70, junk } from './gate70.ts';
import { cage, reef, weed } from './life.ts';
import { ALL, DOCK, DOCK_ON, DOMES, LINKS, T, YARD, YARD_ON, EDGE, along, bed, broken, dome, fair, lane, lit, litId, near, reach, type Dome } from './plan.ts';
import { C, HUES, duct, globe, pileUp, piles } from './shell.ts';

const box = (a: number, b: number, c: number, d: number): P[] => [[a, b], [c, b], [c, d], [a, d]], W = box(-1780, -1780, 1780, 1780);
/** 地面跟着海床走；东西都在水里。窗户和灯带不折算成照地面的灯：几万扇窗会在海床上印出一片片绿斑，照亮四周的是每座穹顶一盏的水下灯（src/scenes/shanhu/） */
class Sea extends At { override put(s: number, t: number, da: number, r: number, min: number, f: (p: Pen) => void, max?: number) { super.put(s, t, da, r, min, p => { p.m.close(); const n = p.m.lamps.length; f(p); p.m.close(); p.m.lamps.length = n; }, max); } }
const at = (e: Era): At => new Sea(e, [0, 0], 0, bed);
const here = (d: Dome, ch: number) => !d.from || ch >= d.from;
export const domes: Place = place('sh:domes', W, ALL, (ch, e) => { const S = at(e); for (const d of DOMES) if (here(d, ch)) { const on = lit(d, ch), gone = broken(d, ch); S.put(d.x, d.z, 0, d.R * 1.2, 0, p => globe(p, d, ch, on)); for (const q of piles(d)) { const b = q[0], e = q[q.length - 1]; S.put(d.x + b.x, d.z + b.z, 0, Math.max(10, (e.y + e.h - 24) / 3), 1, p => pileUp(p.at(-b.x, -b.z, 0, true), q, d, on, gone)); } } });

/** 离最近的管道多远（米）。先按十米一格算好一张表，海床逐点要查 */
let map: Float32Array | undefined; const MR = 1900, MC0 = 10, MN = MR * 2 / MC0 + 1;
export function duct2(x: number, z: number): number {
  if (!map) { map = new Float32Array(MN * MN).fill(400); for (const q of RUNS) { const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], L = dx * dx + dz * dz, c = (v: number) => Math.max(0, Math.min(MN - 1, Math.round((v + MR) / MC0))); for (let j = c(Math.min(q.a[1], q.b[1]) - 200); j <= c(Math.max(q.a[1], q.b[1]) + 200); j++) for (let i = c(Math.min(q.a[0], q.b[0]) - 200); i <= c(Math.max(q.a[0], q.b[0]) + 200); i++) { const X = i * MC0 - MR - q.a[0], Z = j * MC0 - MR - q.a[1], t = Math.max(0, Math.min(1, (X * dx + Z * dz) / L)), d = Math.hypot(X - dx * t, Z - dz * t), k = j * MN + i; if (d < map[k]) map[k] = d; } } }
  const u = (x + MR) / MC0, v = (z + MR) / MC0, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= MN - 1 || j >= MN - 1) return 400; const a = u - i, b = v - j, k = j * MN + i; return mix(mix(map[k], map[k + 1], a), mix(map[k + MN], map[k + MN + 1], a), b);
}
/** 管道在两头各伸进建筑多少：到底座的外沿为止 */
const end = (id: string, q: P): P => { if (id === 'dock' || id === 'yard') { const h = id === 'dock' ? DOCK : YARD; return Math.abs(q[1] - h.z) < h.r ? [h.x - h.a, q[1]] : [Math.max(h.x - h.a + 14, Math.min(h.x + h.a - 14, q[0])), h.z + Math.sign(q[1] - h.z) * h.r]; } const d = dome(id); return [d.x, d.z]; };
export function runs(): { a: P; b: P; r: number; from: string; to: string }[] {
  return LINKS.map(([i, j, r]) => { const hall = (id: string) => id === 'dock' || id === 'yard', ci: P = hall(i) ? end(i, end(j, [0, 0])) : end(i, [0, 0]), cj: P = hall(j) ? end(j, ci) : end(j, [0, 0]), L = Math.hypot(cj[0] - ci[0], cj[1] - ci[1]), ux = (cj[0] - ci[0]) / L, uz = (cj[1] - ci[1]) / L, ra = hall(i) ? -.5 : dome(i).R * .86, rb = hall(j) ? -.5 : dome(j).R * .86; return { a: [ci[0] + ux * ra, ci[1] + uz * ra] as P, b: [cj[0] - ux * rb, cj[1] - uz * rb] as P, r, from: i, to: j }; });
}
export const ducts: Place = place('sh:ducts', W, ALL, (ch, e) => {
  const S = at(e); runs().forEach((q, k) => { const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), a = Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]), n = Math.max(1, Math.round(L / 70)), on = litId(q.from, ch) && litId(q.to, ch); for (let i = 0; i < n; i++) { const t = (i + .5) / n; S.put(mix(q.a[0], q.b[0], t), mix(q.a[1], q.b[1], t), a, L / n / 2 + 4, 0, p => duct(p, L / n, q.r, q.r > 3 ? 5.4 : 4.6, on, k)); } });
  /* 海底电缆和淡水管：贴着海床往北、往东南、往西出城，废着的年份也在 */ const lines: P[][] = [[[60, -1060], [20, -1300], [90, -1700], [-20, -2200], [60, -2700]], [[1160, 670], [1400, 860], [1700, 960], [2200, 1400], [2700, 1800]], [[-1250, 100], [-1500, 150], [-1850, 60], [-2400, 190], [-2900, 120]]]; lines.forEach((l, k) => along(l, 46).forEach(([x, z, a], i, A) => { const n = A[i + 1]; if (!n || Math.hypot(n[0], n[1]) > EDGE) return; S.put(x, z, 0, 28, 1, p => { const m = p.f(), g = (X: number, Z: number) => p.h(X, Z) + .3; for (const [o, r] of [[0, .7], [2.2, .34], [-1.8, .26]]) { const c = Math.cos(a + 1.571) * o, s = Math.sin(a + 1.571) * o, K = p.lod > 1 ? 5 : 2; m.mat('metal', 'concrete', o ? C.dark : C.pipe, { wear: .6, green: .35 }); m.limb(Array.from({ length: K + 1 }, (_, j) => { const X = c + (n[0] - x) * j / K, Z = s + (n[1] - z) * j / K; return [X, g(X, Z), Z]; }), Array.from({ length: K + 1 }, () => r), p.lod > 1 ? 7 : 3); } }); void k; }));
});

export const docks: Place = place('sh:dock', W, ALL, (ch, e) => {
  const S = at(e), on = ch < T.off || ch >= DOCK_ON, yon = ch < T.off || ch >= YARD_ON, inside = ch < T.off || ch >= T.fix; const D = { a: DOCK.a, r: DOCK.r, y: DOCK.y, on, glass: .62, open: ch >= T.off && ch < T.fix, seed: 11 }, Y = { a: YARD.a, r: YARD.r, y: YARD.y, on: yon, glass: .5, seed: 23 };
  S.put(DOCK.x, DOCK.z, 0, 112, 0, p => { berthInside(p, D.a, D.r, D.y, on, inside, 11); barrel(p, D); }); S.put(YARD.x, YARD.z, 0, 128, 0, p => { works(p, Y.a, Y.r, Y.y, yon, yon && ch !== T.siege, 23); barrel(p, Y); });
  S.put(DOCK.x + 24, -86, 0, 102, 0, p => berth(p, on, 59)); S.put(DOCK.x + 34, 84, 0, 102, 0, p => berth(p, on, -57)); /* 泊位里的海豚号是会开走的，在 src/scenes/shanhu/ 里 */
  /* 进港航道的灯桩 */ for (let i = 0; i < 10; i++) { const x = 612 + i * 84, c = fair(x); for (const g of [-1, 1]) S.put(x, c + g * 40, 0, 3, 1, p => beacon(p, on && (i < 6 || ch >= T.half || ch < T.off), i)); }
  /* 养鱼的网箱，在养殖穹顶外面 */ for (let i = 0; i < 16; i++) S.put(-1010 + (i % 4) * 46 + (i * 7 % 5) * 3, -560 - Math.floor(i / 4) * 44, 0, 26, 1, p => cage(p, 13 + i % 3, ch < T.off || ch >= T.full || ch >= T.half && i < 4)); for (let i = 0; i < 12; i++) S.put(640 + (i % 6) * 46, 196 - (i % 2) * 40 + Math.floor(i / 6) * 90, 0, 26, 1, p => cage(p, 12 + i % 2 * 2, ch < T.off || ch >= T.half));
});

const RUNS = runs();
/** 穹顶脚边、灯照得到的一圈珊瑚圃。再往外的珊瑚、海藻林和礁石由引擎按海床自己长（见 index.ts 的 wildness） */
export const life: Place = place('sh:life', W, [T.off], (_ch, e) => {
  const S = at(e), r = rng(9071), clear = (x: number, z: number, m: number) => near(x, z) > m && lane(x, z) < .02 && Math.hypot(x - GATE.x, z - GATE.z) > 74 + m && !RUNS.some(q => { const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], t = Math.max(0, Math.min(1, ((x - q.a[0]) * dx + (z - q.a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - q.a[0] - dx * t, z - q.a[1] - dz * t) < 8 + m * .3; }), grow = (x: number, z: number, R: number, s: number) => S.put(x, z, 0, R + 3, 2, p => reef(p, s, R, 1)); let n = 0;
  /* 穹顶脚边的珊瑚圃：灯圈照着的一圈 */ for (const d of DOMES) { const k = Math.round(d.R / 3.2); for (let i = 0; i < k; i++) { const a = r() * 6.283, q = d.R * .92 + 11 + r() * r() * 22, x = d.x + Math.cos(a) * q, z = d.z + Math.sin(a) * q; if (clear(x, z, 3.5)) grow(x, z, 3 + r() * 3.4, n++); } }
});

/** 城东南边上的海藻林和珊瑚群（723、778）：弯弯的一片，中间是巨藻，外缘是珊瑚。周围的由引擎按海床长 */
export const GROVE = { x: 1010, z: 890 } as const;
export const grove: Place = place('sh:grove', W, [], (_ch, e) => {
  const S = at(e), r = rng(7231), { x: gx, z: gz } = GROVE; for (let i = 0; i < 210; i++) { const u = r() * 2 - 1, k = (r() + r() - 1), c = Math.abs(k), x = gx + u * 112 + 14 * Math.sin(u * 5), z = gz - u * 44 + 38 * Math.cos(u * 2.6) - 20 + k * (34 + 16 * Math.sin(u * 7 + 1)); if (near(x, z) < 12 || duct2(x, z) < 12) continue; const s = 4000 + i; if (c < .5 && r() < .72) { const h = 9 + 13 * r() * (1.2 - c); S.put(x, z, 0, h * .6, 1, p => weed(p, s, h)); } else { const R = 2.6 + r() * 4; S.put(x, z, 0, R + 3, 1, p => reef(p, s, R, 1)); } }
});

/** 城外：723 章前后水生变种人用残骸搭的窝棚；778 章起科考团的研究站（778） */
export const camp: Place = place('sh:camp', W, [T.off, T.siege, T.fix, T.half], (ch, e) => {
  const S = at(e); if (ch === T.siege) for (let i = 0; i < 16; i++) { const x = 330 + (i % 5) * 34 - (i >> 2) * 11, z = 640 + (i >> 2) * 30 + (i * 13 % 7) * 3; S.put(x, z, i * 1.3, 8, 1, p => { const m = p.f(), r = rng(i * 17 + 3); m.mat('metal', 'rust', C.rust, { wear: .9, seed: i }); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; m.limb([[Math.cos(a) * 4, -.3, Math.sin(a) * 4], [Math.cos(a) * 2.4, 3, Math.sin(a) * 2.4], [r() - .5, 4.4, r() - .5]], [.22, .18, .14], 5); if (k !== 2) { const b = (k + 1) / 6 * 6.283; for (const g of [1, -1]) { m.mat('metal', 'rust', k % 2 ? C.rust : mx(C.hull, C.rust, .4), { wear: .9, seed: i + k }); m.quad([[Math.cos(a) * 4, -.2, Math.sin(a) * 4], [Math.cos(b) * 4, -.2, Math.sin(b) * 4], [Math.cos(b) * 2.4, 3, Math.sin(b) * 2.4], [Math.cos(a) * 2.4, 3, Math.sin(a) * 2.4]], [Math.cos(a) * g, .4 * g, Math.sin(a) * g], [[0, 0], [3, 0], [3, 3], [0, 3]]); } } } if (i % 3 === 0) { m.mat('lamp', 'concrete', HUES[2], { lit: .6 }); m.tube(0, .1, 0, .5, .9, .3, 7); } }); }
  if (ch < T.half) return; const O: P = [-560, -240]; for (let i = 0; i < 4; i++) { const a = i * 1.571 + .4, x = O[0] + Math.cos(a) * 22, z = O[1] + Math.sin(a) * 22; S.put(x, z, a, 14, 1, p => { const m = p.f(), n = p.lod > 1 ? 18 : 8; m.mat('metal', 'concrete', i % 2 ? C.white : C.plate, { wear: .3, seed: i }); m.limb([[-9, 6, 0], [-7.6, 6, 0], [7.6, 6, 0], [9, 6, 0]], [1.4, 3, 3, 1.4], n, true); m.mat('metal', 'concrete', C.warn, { wear: .4 }); for (const s of [-6, 0, 6]) m.limb([[s - .2, 6, 0], [s + .2, 6, 0]], [3.14, 3.14], n, true); m.mat('metal', 'concrete', C.base); for (const s of [-5.5, 5.5]) for (const t of [-2, 2]) m.limb([[s, 4, t], [s * 1.15, p.h(s, t) - .6, t * 1.7]], [.24, .3], 6); if (p.lod > 0) for (const s of [-4, -1.4, 1.4, 4]) for (const g of [-1, 1]) { m.mat('lamp', 'concrete', HUES[1], { lit: .5 }); m.limb([[s, 6.5, g * 2.86], [s, 6.6, g * 3.1]], [.55, .5], 10, true); } }); }
  S.put(O[0], O[1], 0, 16, 1, p => { const m = p.f(); m.mat('metal', 'concrete', C.white, { wear: .3 }); m.tube(0, 3, 0, 4.4, 8.6, 4.4, p.lod > 1 ? 20 : 8); m.tube(0, 8.6, 0, 4.4, 10.4, 1.2, p.lod > 1 ? 20 : 8); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .4; m.limb([[Math.cos(a) * 4, 6, Math.sin(a) * 4], [Math.cos(a) * 13, 6, Math.sin(a) * 13]], [1.3, 1.3], 10); m.limb([[Math.cos(a) * 3.6, 3, Math.sin(a) * 3.6], [Math.cos(a) * 5.4, -1, Math.sin(a) * 5.4]], [.3, .36], 6); } m.mat('metal', 'concrete', C.base); m.limb([[0, 10.4, 0], [0, 34, 0]], [.3, .12], 6); lampBox(m, 0, 34, 0, .4, .5, 1); for (let i = 0; i < 6; i++) { const a = i * 1.047; m.bar([0, 24, 0], [Math.cos(a) * 3, 25.4, Math.sin(a) * 3], .1); } }); for (let i = 0; i < 8; i++) { const a = i * .785; S.put(O[0] + Math.cos(a) * 46, O[1] + Math.sin(a) * 46, 0, 3, 1, p => beacon(p, true, i)); }
});
/** 70 号避难所的主入口，和门外砸烂的设备 */
export const gate: Place = place('sh:gate', W, [725], (ch, e) => { const S = at(e), { x, z, a } = GATE; S.put(x, z, a, 62, 0, p => gate70(p, ch >= 725)); const r = rng(657); for (let i = 0; i < 12; i++) { const f = a + (r() - .5) * 2.6, q = 44 + r() * 34, X = x + Math.cos(f) * q, Z = z + Math.sin(f) * q; if (near(X, Z) > 10 && duct2(X, Z) > 14 && Math.abs(Math.sin(f - a) * q) > 17) S.put(X, Z, r() * 6.283, 8, 1, p => junk(p, i)); } });
export { MC, reach };
