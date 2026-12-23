// 招牌：虚构的词，用笔画拼出来的灯管字。只有招牌本身发光，颜色取自共享色表（冷白、暖黄、警示红）和布格拉的点缀色。
import type { Mesh } from '../city/mesh.ts';
import { enc, hexRGB, mx, C as MC } from '../city/pal.ts';
import type { RGB } from '../city/city.ts';
import { EMIT, LOOK } from '../../shared/style.ts';

/** 笔画字：每个字母在 4×6 的格子里，一串数字两两一组是一个点（列行），空格分开的是另一笔 */
const G: Record<string, string> = { A: '00042640 2242'.replace('2640', '0626 2640'), B: '0006 0636 3634 3403 0333 3330 3000', C: '4606 0600 0040', D: '0006 0626 2644 4442 4220 2000', E: '4606 0600 0040 0333', F: '4606 0600 0333', G: '4606 0600 0040 4043 4323', H: '0006 4046 0343', I: '2026', K: '0006 0346 0340', L: '0600 0040', M: '0006 0623 2346 4640', N: '0006 0640 4046', O: '0006 0646 4640 4000', P: '0006 0646 4643 4303', R: '0006 0646 4643 4303 2340', S: '4606 0603 0343 4340 4000', T: '0646 2620', U: '0600 0040 4046', V: '0620 2046', X: '0046 0640', Y: '0623 4623 2320', Z: '0646 4600 0040', '7': '0646 4610', '9': '4006 0646 4640 0343'.replace('4006 ', '0306 '), '-': '1333' };
G.A = '0004 0426 2644 4440 0242';
export const WORDS = ['KORRA', 'NEVA-9', 'HUOSHI', 'BUGLA', 'ZETAN', 'MIRO', 'ORBEX', 'TAVU', 'SOLIN', 'YUKO', 'DRAXA', 'VANTI', 'PEKO', 'LUMAR', 'GRIDA', 'XENTO'];
/** 四种灯色 */
export const GLOW: RGB[] = [enc(EMIT.tech), enc(EMIT.life), mx(hexRGB(LOOK.bugela.trim), MC.ceramic, .1), enc(EMIT.alarm)];
/** 竖排灯箱：底板加一个个字母，底边在 (s, y0, t)，朝 +t 一侧和 −t 一侧都有字。w 是字宽 */
export function blade(m: Mesh, s: number, y0: number, t: number, word: string, w: number, col: RGB, lit: number, seed: number, lod: number) {
  const h = w * 1.35, H = word.length * h + w * .5; m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .2), { seed, wear: .5 }); m.box(s, y0, t, w * .72, y0 + H, .28, { bottom: true }); if (lod < 2) { m.mat('glow', 'concrete', col, { lit: lit * .3, green: 0, seed }); for (const d of [-1, 1]) m.box(s, y0 + w * .3, t + d * .3, w * .42, y0 + H - w * .3, .04); return; }
  [...word].forEach((c, i) => letter(m, c, s, y0 + H - (i + 1) * h, t, w, col, lit, seed)); m.mat('plain', 'rust', MC.graphite, { wear: .6 }); for (const e of [.15, .85]) m.bar([s - w * .7, y0 + H * e, t], [s - w * .7 - 1.6, y0 + H * e, t], .12);
}
/** 横排招牌 */
export function row(m: Mesh, s: number, y0: number, t: number, word: string, w: number, col: RGB, lit: number, seed: number, lod: number) {
  const L = word.length * w * 1.05, x0 = s - L / 2; m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .15), { seed, wear: .5 }); m.box(s, y0, t, L / 2 + w * .2, y0 + w * 1.5, .22, { bottom: true }); if (lod < 2) { m.mat('glow', 'concrete', col, { lit: lit * .3, green: 0, seed }); m.box(s, y0 + w * .35, t + .24, L / 2 * .9, y0 + w * 1.15, .04); return; } [...word].forEach((c, i) => letter(m, c, x0 + (i + .5) * w * 1.05, y0 + w * .22, t, w, col, lit, seed, 1));
}
function letter(m: Mesh, c: string, s: number, y: number, t: number, w: number, col: RGB, lit: number, seed: number, side = 0) {
  const g = G[c]; if (!g) return; const k = w * .7 / 4, r = Math.max(.05, w * .045); m.mat('glow', 'concrete', col, { lit, green: 0, seed }); for (const d of side ? [1] : [1, -1]) for (const q of g.split(' ')) { const p = [...q].map(Number); m.bar([s + (p[0] - 2) * k * d, y + p[1] * k, t + d * .36], [s + (p[2] - 2) * k * d, y + p[3] * k, t + d * .36], r * 2); }
}
