// 失落谷：446 章核爆以后的坑。y 从 −PITCH − 4 量起。依据和推测见 s2.ts。
import { noise2, smooth } from '../../shared/noise.ts';
import { M, type Kit, type RGB } from '../kit.ts';
import { atan2, cos, hypot, max, min, PI, rng, sin, TAU } from './kit.ts';
import { apron, bowl, dim, laid, lift, mixc, SANDY, SCORCH, SCREE, sheet, strata, ticks, wreck, type P3 } from './pitkit.ts';
import { AFTER, BASE, CRATER, crater, lip, PITCH, WIDE } from './s2.ts';
const Y0 = PITCH + 4, MELT: RGB = [.024, .028, .025];
/** 坑沿附近的岩层往上翘，坑沿外面盖着翻过来的一层 */
const layer = (x: number, y: number, z: number): RGB => { const r = hypot(x, z), R = lip(atan2(z, x)), d = r - R; if (y > .4 + noise2(x / 9, z / 9, 111) && d > -26) return strata(x, 3 - y * 2.4 - 20, z); return strata(x, y - 34 * Math.exp(-max(0, d + 30) / 48) * smooth(-150, -10, y), z); };
/** 离坑面多深以内是碎的 */ const crush = (x: number, y: number): number => { const r = Math.abs(x); return min(hypot(x, y + 175) - 118, 200) + 16 * noise2(r / 21, y / 21, 112); };
export function p4(k: Kit): void {
  k.cell = 200; k.heap = 1.5; const dye = (x: number, y: number, z: number, r: number, a: number): number[] => { const q = r / lip(a), ray = noise2(cos(a) * 8, sin(a) * 8, 113), wall = layer(x, y, z), scree = dim(mixc(SCREE, SCORCH, .55 * smooth(.9, .3, q)), .85 + .3 * noise2(x / 9, z / 9, 114)); let c = mixc(scree, wall, smooth(.62, .86, q + .1 * noise2(x / 26, z / 26, 115)) * smooth(1.02, .97, q) * .9); if (q > .98) c = mixc(dim(mixc(SCREE, SCORCH, .4 + .3 * ray), .9 + .3 * noise2(x / 7, z / 7, 116)), dim(SANDY, .8), smooth(1.05, 1.35, q)); const m = smooth(.13, .25, q + .06 * ray + .04 * noise2(x / 6, z / 6, 117)); /* 第四个数压暗反光：熔过的黑玻璃 */ return [...mixc(MELT, c, m), .3 + .7 * m]; };
  k.at('room', 0, AFTER); k.m(M.Rock); bowl(k, [.1, ...ticks(3, 342, 3.7)], 380, (x, z) => crater(x, z), dye, -Y0); k.m(M.Dirt); apron(k, 342, WIDE, 160, crater, (x, z) => dye(x, 12, z, hypot(x, z), atan2(z, x)).slice(0, 3) as RGB, -Y0, 3);
  /* 坑底的黑玻璃：一整片，裂成大块，边上翘起来 */ k.m(M.Rock, MELT); bowl(k, ticks(.2, 44, 1.1), 150, (x, z, r) => { const u = x / 7.5, w = z / 7.5; let a = 9, b = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const X = Math.floor(u) + i, Z = Math.floor(w) + j, d = hypot(X + .5 + .45 * noise2(X * 3.1, Z * 5.7, 118) - u, Z + .5 + .45 * noise2(X * 7.3, Z * 2.9, 119) - w); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return crater(x, z) + .75 - 1.6 * smooth(33, 44, r + 5 * noise2(x / 8, z / 8, 120)) - .55 * smooth(.09, 0, b - a) + .3 * noise2(x / 12, z / 12, 121); }, (x, _y, z) => [...dim(MELT, .8 + .7 * noise2(x / 4, z / 4, 122) ** 2 * 2), .24], -Y0);
  // 崩落的巨石
  const g = rng(446); for (let i = 0; i < 520; i++) { const a = g() * TAU, q = .2 + g() ** .8 * 1.0, r = lip(a) * q, x = cos(a) * r, z = sin(a) * r; if (Math.abs(x) > WIDE - 9 || Math.abs(z) > WIDE - 9) continue; const s = .8 + g() ** 5 * (q < .7 ? 11 : 6); laid(k, x, crater(x, z) + Y0, z, s, i, g() * 6, a, q > 1 ? -.15 : .55 * smooth(.12, .3, q), i % 4 ? SCREE : SCORCH); }
  /* 坑沿以外被掀翻的车 */ for (const [x, z, r, p, w] of [[-62, -330, .4, .1, .3], [-40, -338, 2.1, 0, 1.5], [24, -334, -1, .2, 2.9], [58, -341, 1.7, .05, .2], [96, -327, .2, -.1, 1.7], [-118, -322, 2.8, .1, -.4], [136, -330, -.6, 0, 2.6]]) wreck(k, x, crater(x, z) + Y0 + (w > 1 ? 1.5 : -.2), z, [p, r, w]);
  /* 夜里没有灯，只留很弱的天光看清轮廓，悬在坑口的高度 */ k.at('room', 1, AFTER); for (const [r, y, i] of [[0, 150, 16000], [125, 150, 7000]] as const) for (let q = 0; q < (r ? 4 : 1); q++) k.shine(r * cos(q * PI / 2 + .78), y, r * sin(q * PI / 2 + .78), [.72, .82, 1], i, 440); k.at('room', 1);
  // 剖面和单看时的四边
  const col = (p: P3): RGB => { const y = p[1] - Y0, c = layer(p[0], y, p[2]), h = crush(p[0], y), v = noise2(p[0] / 3.2, y / 3.2, 123); return lift(mixc(mixc(MELT, dim(SCREE, .7 + .75 * v * v + .18 * noise2(p[0] / 1.3, y / 1.3, 124)), smooth(1.5, 5, crater(p[0], 0) - y + 40 * smooth(38, 52, Math.abs(p[0])))), c, smooth(-6, 16, h + 9 * v)), y); };
  k.at('room', 0, AFTER); k.shell(() => { k.m(M.Rock); sheet(k, ticks(-WIDE, WIDE, 3), ticks(-BASE - 14, 22, 2.4), (x, y) => [x, min(y, crater(x, 0)) + Y0, -.03], [], { side: true, crease: 80, dye: col }); });
  void CRATER;
}
