// 招牌：虚构的词，用笔画拼出来的灯管字。只有招牌本身发光，颜色取自共享色表（冷白、暖黄、警示红）和布格拉的点缀色。
import { CUSTOM } from '../city/mass.ts';
import type { Mesh } from '../city/mesh.ts';
import { enc, hexRGB, mx, C as MC } from '../city/pal.ts';
import type { RGB } from '../city/city.ts';
import type { Item } from '../city/kit.ts';
import { EMIT, LOOK, MAT, lin } from '../../shared/style.ts';

/** 会发彩色光的构件：每盏 [x, 离地高, z, 发光面积×亮度, 红, 绿, 蓝]（颜色是线性值） */
export type Neon = Item & { glow: number[]; /** 照亮的楼层面：[x, 离地高, z, 半径] 一组 */ floor?: number[] };
/** 建筑色是编码过的 sRGB，光要用线性值 */
export const lin3 = (c: readonly number[]): [number, number, number] => [c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2];
/** 笔画字：每个字母在 4×6 的格子里，一串数字两两一组是一个点（列行），空格分开的是另一笔 */
const G: Record<string, string> = { A: '00042640 2242'.replace('2640', '0626 2640'), B: '0006 0636 3634 3403 0333 3330 3000', C: '4606 0600 0040', D: '0006 0626 2644 4442 4220 2000', E: '4606 0600 0040 0333', F: '4606 0600 0333', G: '4606 0600 0040 4043 4323', H: '0006 4046 0343', I: '2026', K: '0006 0346 0340', L: '0600 0040', M: '0006 0623 2346 4640', N: '0006 0640 4046', O: '0006 0646 4640 4000', P: '0006 0646 4643 4303', R: '0006 0646 4643 4303 2340', S: '4606 0603 0343 4340 4000', T: '0646 2620', U: '0600 0040 4046', V: '0620 2046', X: '0046 0640', Y: '0623 4623 2320', Z: '0646 4600 0040', '7': '0646 4610', '9': '4006 0646 4640 0343'.replace('4006 ', '0306 '), '-': '1333' };
G.A = '0004 0426 2644 4440 0242';
export const WORDS = ['KORRA', 'NEVA-9', 'HUOSHI', 'BUGLA', 'ZETAN', 'MIRO', 'ORBEX', 'TAVU', 'SOLIN', 'YUKO', 'DRAXA', 'VANTI', 'PEKO', 'LUMAR', 'GRIDA', 'XENTO'];
/** 灯色：红蓝交错为主（549 章，转述），掺一点冷白、暖白和势力点缀色。蓝取自避难所蓝，提到灯管的亮度 */
const tube = (c: RGB): RGB => { const k = 1 / Math.max(...c); return [c[0] * k, c[1] * k, c[2] * k]; };
export const GLOW: RGB[] = [enc(EMIT.alarm), enc(tube(lin(MAT.vaultBlue))), enc(EMIT.alarm), enc(tube(lin(MAT.vaultBlue))), enc(EMIT.tech), enc(EMIT.life), mx(hexRGB(LOOK.bugela.trim), MC.ceramic, .1)];
/** 楼顶航空障碍灯 */
export const BEACON = enc(EMIT.alarm);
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

/** 沿街楼上的竖招牌：近处是灯箱加一个个字母 */
CUSTOM.neon = (m, b, y0, lod) => { const word = WORDS[b.seed % WORDS.length], w = Math.min(b.a * 1.7, (b.h - .5) / (word.length * 1.35 + .5)), H = word.length * w * 1.35 + w * .5; m.frame(b.x, y0, b.z, b.ux, b.uz); blade(m, 0, 3.6 + (b.h - H) * .5, 0, word, w, b.tint, b.lit * 2.2, b.seed, lod); };
/** 店招图标，边长 w，中心在 (s, y, t)，朝 +t：0 义肢，1 药片胶囊，2 梦境头罩（549 章提到的三种店，图案是虚构的） */
export function icon(m: Mesh, kind: number, s: number, y: number, t: number, w: number, col: RGB, lit: number, seed: number, lod: number) {
  m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .1), { seed, wear: .5 }); m.box(s, y - w * .6, t - .2, w * .6, y + w * .6, .16, { bottom: true }); m.mat('glow', 'concrete', col, { lit, green: 0, seed }); if (lod < 2) { m.box(s, y - w * .3, t, w * .3, y + w * .3, .04); return; }
  const k = w * .1, L = (...p: number[]) => { for (let i = 0; i + 3 < p.length; i += 2) m.bar([s + p[i] * k, y + p[i + 1] * k, t], [s + p[i + 2] * k, y + p[i + 3] * k, t], w * .035); }, ring = (x: number, v: number, r: number, a = 0, b = 6.2832) => { const q: number[] = []; for (let i = 0; i <= 12; i++) { const e = a + (b - a) * i / 12; q.push(x + Math.cos(e) * r, v + Math.sin(e) * r); } L(...q); };
  if (kind === 0) { L(-1.2, -5, -1.2, -1.6); L(1.2, -5, 1.2, -1.6); ring(0, -1, 1.3); L(-1.8, .6, 1.8, .6, 1.8, 2.2, -1.8, 2.2, -1.8, .6); for (const x of [-1.6, -.5, .6, 1.7]) L(x, 2.2, x * 1.1, 3.7, x * 1.1 + .25, 4.8); L(1.8, 1, 3, 2, 3.1, 3.1); }
  else if (kind === 1) { ring(-2.4, -1.4, 1.8, 2.3, 5.4); ring(2.4, 1.4, 1.8, -.8, 2.35); L(-3.6, -.1, 1.2, 2.7); L(-1.2, -2.75, 3.6, .1); L(-1, 1.5, 1, -1.5); } else { ring(0, .6, 4, .1, 3.04); L(-4, 1, -4, -1.6, 4, -1.6, 4, 1); ring(-1.8, -.3, .9); ring(1.8, -.3, .9); L(-2.6, -3, 2.6, -3); L(-1.6, -4.2, 1.6, -4.2); }
}
